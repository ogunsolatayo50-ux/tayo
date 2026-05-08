import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { verify } from 'jsonwebtoken';
import type { JwtPayload as JsonWebTokenPayload } from 'jsonwebtoken';
import webPush from 'web-push';
import { getAllowedOrigins } from '../../../config/cors.config';
import { PrismaService } from '../../../prisma/prisma.service';
import { getJwtSecret } from '../../auth/jwt.config';
import {
  CallsService,
  type CallSignalEventName,
} from '../../calls/calls.service';
import { ChatsService } from '../../chats/chats.service';

type TypingPayload = {
  chatId: string;
  userName: string;
};

type PresencePayload = {
  userId: string;
  userName: string;
  isOnline: boolean;
};

type LastSeenPrivacy = 'everyone' | 'contacts' | 'nobody';

type CallSignalPayload = {
  chatId: string;
  callId?: string;
  callType?: 'voice' | 'video';
  fromUserId?: string;
  fromUserName?: string;
  toUserId?: string;
  signal?: unknown;
  reason?: string;
};

type StoredPushSubscription = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

type PushSendError = Error & {
  statusCode?: number;
};

type SocketJwtPayload = JsonWebTokenPayload & {
  sub?: string;
  fullName?: string;
  phoneNumber?: string;
};

type SocketUser = {
  userId: string;
  fullName: string;
  phoneNumber: string;
};

type PresenceViewerUser = {
  id: string;
  fullName: string;
  settings?: {
    lastSeenPrivacy?: string | null;
  } | null;
};

type CallSessionForSignal = {
  callId: string;
  chatId: string;
  callerId: string;
  receiverId: string;
  callType: string;
  status: string;
};

@WebSocketGateway({
  cors: {
    origin: getAllowedOrigins(),
    credentials: true,
  },
})
export class MessagesGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private onlineUserSocketCounts = new Map<string, number>();
  private onlineSocketIds = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
    private readonly callsService: CallsService,
  ) {}

  private configureWebPush() {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT || 'mailto:support@babble.local';

    if (!publicKey || !privateKey) {
      return false;
    }

    webPush.setVapidDetails(subject, publicKey, privateKey);
    return true;
  }

  private async sendIncomingCallPush(payload: CallSignalPayload) {
    if (!payload.toUserId || !payload.chatId || !payload.callId) {
      return;
    }

    if (!this.configureWebPush()) {
      return;
    }

    const subscriptions: StoredPushSubscription[] =
      await this.prisma.pushSubscription.findMany({
        where: {
          userId: payload.toUserId,
        },
        select: {
          endpoint: true,
          p256dh: true,
          auth: true,
        },
      });

    if (subscriptions.length === 0) {
      return;
    }

    const notificationPayload = JSON.stringify({
      title: `Incoming ${payload.callType === 'video' ? 'video' : 'voice'} call`,
      body: `${payload.fromUserName || 'Babble user'} is calling you`,
      url: `/chats/${payload.chatId}`,
      chatId: payload.chatId,
      callId: payload.callId,
      callType: payload.callType,
      fromUserId: payload.fromUserId,
      fromUserName: payload.fromUserName,
    });

    await Promise.allSettled(
      subscriptions.map(async (subscription) => {
        try {
          await webPush.sendNotification(
            {
              endpoint: subscription.endpoint,
              keys: {
                p256dh: subscription.p256dh,
                auth: subscription.auth,
              },
            },
            notificationPayload,
          );
        } catch (error: unknown) {
          const pushError = error as PushSendError;
          const statusCode = pushError.statusCode;

          if (statusCode === 404 || statusCode === 410) {
            await this.prisma.pushSubscription.delete({
              where: {
                endpoint: subscription.endpoint,
              },
            });
            return;
          }

          console.error('Could not send call push notification:', error);
        }
      }),
    );
  }

  private getAuthToken(client: Socket) {
    const handshakeAuth = client.handshake.auth as
      | Record<string, unknown>
      | undefined;
    const authToken = handshakeAuth?.token;

    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim();
    }

    const header = client.handshake.headers.authorization;
    const authorization =
      typeof header === 'string'
        ? header
        : Array.isArray(header)
          ? header[0]
          : '';

    if (authorization?.startsWith('Bearer ')) {
      return authorization.slice('Bearer '.length).trim();
    }

    const queryToken = client.handshake.query.token;

    if (typeof queryToken === 'string' && queryToken.trim()) {
      return queryToken.trim();
    }

    return null;
  }

  private authenticateSocket(client: Socket) {
    const token = this.getAuthToken(client);

    if (!token) {
      throw new Error('Missing socket authentication token.');
    }

    const payload = verify(token, getJwtSecret()) as SocketJwtPayload | string;

    if (
      typeof payload !== 'object' ||
      typeof payload.sub !== 'string' ||
      typeof payload.fullName !== 'string' ||
      typeof payload.phoneNumber !== 'string'
    ) {
      throw new Error('Invalid socket authentication token.');
    }

    const data = client.data as Partial<SocketUser>;
    data.userId = payload.sub;
    data.fullName = payload.fullName;
    data.phoneNumber = payload.phoneNumber;
  }

  private getSocketUser(client: Socket): SocketUser {
    const { userId, fullName, phoneNumber } =
      client.data as Partial<SocketUser>;

    if (
      typeof userId !== 'string' ||
      typeof fullName !== 'string' ||
      typeof phoneNumber !== 'string'
    ) {
      throw new WsException('Unauthenticated socket.');
    }

    return {
      userId,
      fullName,
      phoneNumber,
    };
  }

  private getSocketUserOrNull(client: Socket): SocketUser | null {
    try {
      return this.getSocketUser(client);
    } catch {
      return null;
    }
  }

  private getUserRoom(userId: string) {
    return `user:${userId}`;
  }

  private normalizeLastSeenPrivacy(value: string | null | undefined) {
    if (value === 'everyone' || value === 'nobody') {
      return value;
    }

    return 'contacts';
  }

  private buildPresencePayload(
    user: Pick<SocketUser, 'userId' | 'fullName'>,
    isOnline: boolean,
  ): PresencePayload {
    return {
      userId: user.userId,
      userName: user.fullName,
      isOnline,
    };
  }

  private async getLastSeenPrivacy(userId: string): Promise<LastSeenPrivacy> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        settings: {
          select: {
            lastSeenPrivacy: true,
          },
        },
      },
    });

    return this.normalizeLastSeenPrivacy(user?.settings?.lastSeenPrivacy);
  }

  private async getSharedChatUserIds(userId: string) {
    const memberships = await this.prisma.chatMember.findMany({
      where: {
        userId,
      },
      select: {
        chat: {
          select: {
            members: {
              select: {
                userId: true,
              },
            },
          },
        },
      },
    });

    const sharedUserIds = new Set<string>();

    memberships.forEach((membership) => {
      membership.chat.members.forEach((member) => {
        if (member.userId !== userId) {
          sharedUserIds.add(member.userId);
        }
      });
    });

    return Array.from(sharedUserIds);
  }

  private canViewerSeePresence(
    viewerUserId: string,
    user: PresenceViewerUser,
    sharesChat: boolean,
  ) {
    if (viewerUserId === user.id) {
      return true;
    }

    const privacy = this.normalizeLastSeenPrivacy(
      user.settings?.lastSeenPrivacy,
    );

    if (privacy === 'everyone') {
      return true;
    }

    if (privacy === 'contacts') {
      return sharesChat;
    }

    return false;
  }

  private async emitPresenceUpdate(user: SocketUser, isOnline: boolean) {
    const payload = this.buildPresencePayload(user, isOnline);
    const privacy = await this.getLastSeenPrivacy(user.userId);

    if (privacy === 'nobody') {
      return;
    }

    if (privacy === 'everyone') {
      this.server.emit('presenceUpdate', payload);
      return;
    }

    const sharedUserIds = await this.getSharedChatUserIds(user.userId);

    sharedUserIds.forEach((sharedUserId) => {
      this.server
        .to(this.getUserRoom(sharedUserId))
        .emit('presenceUpdate', payload);
    });
  }

  private async emitVisibleChatPresenceSnapshot(
    client: Socket,
    chatId: string,
    viewerUserId: string,
  ) {
    const members = await this.prisma.chatMember.findMany({
      where: {
        chatId,
        userId: {
          not: viewerUserId,
        },
      },
      select: {
        user: {
          select: {
            id: true,
            fullName: true,
            settings: {
              select: {
                lastSeenPrivacy: true,
              },
            },
          },
        },
      },
    });

    members.forEach((member) => {
      if (!this.canViewerSeePresence(viewerUserId, member.user, true)) {
        return;
      }

      client.emit('presenceUpdate', {
        userId: member.user.id,
        userName: member.user.fullName,
        isOnline: (this.onlineUserSocketCounts.get(member.user.id) ?? 0) > 0,
      } satisfies PresencePayload);
    });
  }

  private async markSocketOnline(client: Socket, user: SocketUser) {
    if (this.onlineSocketIds.has(client.id)) {
      return;
    }

    this.onlineSocketIds.add(client.id);

    const currentCount = this.onlineUserSocketCounts.get(user.userId) ?? 0;
    this.onlineUserSocketCounts.set(user.userId, currentCount + 1);

    if (currentCount === 0) {
      await this.emitPresenceUpdate(user, true);
    }
  }

  private async markSocketOffline(client: Socket, user: SocketUser) {
    if (!this.onlineSocketIds.has(client.id)) {
      return;
    }

    this.onlineSocketIds.delete(client.id);

    const currentCount = this.onlineUserSocketCounts.get(user.userId) ?? 0;
    const nextCount = Math.max(currentCount - 1, 0);

    if (nextCount > 0) {
      this.onlineUserSocketCounts.set(user.userId, nextCount);
      return;
    }

    this.onlineUserSocketCounts.delete(user.userId);

    if (currentCount > 0) {
      await this.emitPresenceUpdate(user, false);
    }
  }

  private async assertChatMember(chatId: string, userId: string) {
    const normalizedChatId = chatId?.trim();

    if (!normalizedChatId) {
      throw new WsException('Chat ID is required.');
    }

    try {
      await this.chatsService.assertUserIsChatMember(normalizedChatId, userId);
    } catch (error) {
      throw new WsException(
        error instanceof Error
          ? error.message
          : 'You are not a member of this chat.',
      );
    }

    return normalizedChatId;
  }

  private async buildCallSignalPayload(
    client: Socket,
    eventName: CallSignalEventName,
    payload: CallSignalPayload,
  ): Promise<CallSignalPayload> {
    const user = this.getSocketUser(client);
    const chatId = await this.assertChatMember(payload?.chatId, user.userId);
    const callId = payload?.callId?.trim();

    if (!callId) {
      throw new WsException('Call ID is required.');
    }

    let session: CallSessionForSignal;

    try {
      session = (await this.callsService.getSignalableSessionForUser(
        callId,
        user.userId,
        eventName,
      )) as CallSessionForSignal;
    } catch (error) {
      throw new WsException(
        error instanceof Error ? error.message : 'Call signal is not allowed.',
      );
    }

    if (session.chatId !== chatId) {
      throw new WsException('Call does not belong to this chat.');
    }

    if (payload.callType && payload.callType !== session.callType) {
      throw new WsException('Call type does not match this call.');
    }

    if (
      session.callerId !== user.userId &&
      session.receiverId !== user.userId
    ) {
      throw new WsException('You are not a participant in this call.');
    }

    const otherParticipantId =
      session.callerId === user.userId ? session.receiverId : session.callerId;
    const requestedTargetId = payload.toUserId?.trim();
    const targetUserId = requestedTargetId || otherParticipantId;

    if (
      targetUserId !== session.callerId &&
      targetUserId !== session.receiverId
    ) {
      throw new WsException('Call signal target is not a call participant.');
    }

    if (targetUserId === user.userId) {
      throw new WsException(
        'Call signal target must be the other participant.',
      );
    }

    return {
      chatId,
      callId: session.callId,
      callType: session.callType === 'video' ? 'video' : 'voice',
      fromUserId: user.userId,
      fromUserName: user.fullName,
      toUserId: targetUserId,
      signal: payload.signal,
      reason: payload.reason,
    };
  }

  private async persistTerminalCallSignal(
    eventName: 'call:reject' | 'call:end',
    payload: CallSignalPayload,
  ) {
    if (!payload.callId || !payload.fromUserId) {
      throw new WsException('Call ID and sender are required.');
    }

    try {
      if (eventName === 'call:reject') {
        await this.callsService.rejectSession(
          payload.callId,
          payload.fromUserId,
        );
        return;
      }

      await this.callsService.endSession(payload.callId, payload.fromUserId);
    } catch (error) {
      throw new WsException(
        error instanceof Error
          ? error.message
          : 'Could not update call session.',
      );
    }
  }

  private emitCallSignal(
    eventName: CallSignalEventName,
    payload: CallSignalPayload,
  ) {
    if (!payload.toUserId) {
      return;
    }

    this.server.to(this.getUserRoom(payload.toUserId)).emit(eventName, payload);
  }

  async afterInit(server: Server) {
    server.use((client, next) => {
      try {
        this.authenticateSocket(client);
        next();
      } catch (error) {
        next(
          new Error(
            error instanceof Error
              ? error.message
              : 'Unauthorized socket connection.',
          ),
        );
      }
    });

    try {
      const pubClient = createClient({
        url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
      });

      const subClient = pubClient.duplicate();

      await pubClient.connect();
      await subClient.connect();

      this.server.adapter(createAdapter(pubClient, subClient));

      console.log('Redis adapter connected');
    } catch (error) {
      console.error('Redis connection failed:', error);
    }
  }

  async handleConnection(client: Socket) {
    const user = this.getSocketUser(client);

    client.join(this.getUserRoom(user.userId));
    await this.markSocketOnline(client, user);

    console.log(`Client connected: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    const user = this.getSocketUserOrNull(client);

    if (user) {
      await this.markSocketOffline(client, user);
    }

    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinChat')
  async handleJoinChat(client: Socket, chatId: string) {
    const user = this.getSocketUser(client);
    const joinedChatId = await this.assertChatMember(chatId, user.userId);

    client.join(joinedChatId);
    await this.emitVisibleChatPresenceSnapshot(
      client,
      joinedChatId,
      user.userId,
    );
  }

  @SubscribeMessage('registerUser')
  handleRegisterUser(client: Socket) {
    const user = this.getSocketUser(client);
    client.join(this.getUserRoom(user.userId));
  }

  @SubscribeMessage('userOnline')
  async handleUserOnline(client: Socket) {
    const user = this.getSocketUser(client);
    await this.markSocketOnline(client, user);
  }

  @SubscribeMessage('userOffline')
  async handleUserOffline(client: Socket) {
    const user = this.getSocketUser(client);
    await this.markSocketOffline(client, user);
  }

  @SubscribeMessage('typingStart')
  async handleTypingStart(client: Socket, payload: TypingPayload) {
    const user = this.getSocketUser(client);
    const chatId = await this.assertChatMember(payload.chatId, user.userId);

    client.to(chatId).emit('typingStart', {
      chatId,
      userName: user.fullName,
    } satisfies TypingPayload);
  }

  @SubscribeMessage('typingStop')
  async handleTypingStop(client: Socket, payload: TypingPayload) {
    const user = this.getSocketUser(client);
    const chatId = await this.assertChatMember(payload.chatId, user.userId);

    client.to(chatId).emit('typingStop', {
      chatId,
      userName: user.fullName,
    } satisfies TypingPayload);
  }

  @SubscribeMessage('call:ring')
  async handleCallRing(client: Socket, payload: CallSignalPayload) {
    const safePayload = await this.buildCallSignalPayload(
      client,
      'call:ring',
      payload,
    );

    this.emitCallSignal('call:ring', safePayload);
    await this.sendIncomingCallPush(safePayload);
  }

  @SubscribeMessage('call:offer')
  async handleCallOffer(client: Socket, payload: CallSignalPayload) {
    const safePayload = await this.buildCallSignalPayload(
      client,
      'call:offer',
      payload,
    );

    this.emitCallSignal('call:offer', safePayload);
  }

  @SubscribeMessage('call:answer')
  async handleCallAnswer(client: Socket, payload: CallSignalPayload) {
    const safePayload = await this.buildCallSignalPayload(
      client,
      'call:answer',
      payload,
    );

    this.emitCallSignal('call:answer', safePayload);
  }

  @SubscribeMessage('call:ice-candidate')
  async handleCallIceCandidate(client: Socket, payload: CallSignalPayload) {
    const safePayload = await this.buildCallSignalPayload(
      client,
      'call:ice-candidate',
      payload,
    );

    this.emitCallSignal('call:ice-candidate', safePayload);
  }

  @SubscribeMessage('call:accept')
  async handleCallAccept(client: Socket, payload: CallSignalPayload) {
    const safePayload = await this.buildCallSignalPayload(
      client,
      'call:accept',
      payload,
    );

    this.emitCallSignal('call:accept', safePayload);
  }

  @SubscribeMessage('call:reject')
  async handleCallReject(client: Socket, payload: CallSignalPayload) {
    const safePayload = await this.buildCallSignalPayload(
      client,
      'call:reject',
      payload,
    );

    await this.persistTerminalCallSignal('call:reject', safePayload);
    this.emitCallSignal('call:reject', safePayload);
  }

  @SubscribeMessage('call:end')
  async handleCallEnd(client: Socket, payload: CallSignalPayload) {
    const safePayload = await this.buildCallSignalPayload(
      client,
      'call:end',
      payload,
    );

    await this.persistTerminalCallSignal('call:end', safePayload);
    this.emitCallSignal('call:end', safePayload);
  }

  emitNewMessage(chatId: string, message: unknown) {
    this.server.to(chatId).emit('newMessage', message);
  }

  emitMessagesSeen(chatId: string, messages: unknown[]) {
    this.server.to(chatId).emit('messagesSeen', messages);
  }

  emitMessagesSeenToUser(userId: string, messages: unknown[]) {
    this.server.to(this.getUserRoom(userId)).emit('messagesSeen', messages);
  }

  emitMessageReactionsUpdated(chatId: string, message: unknown) {
    this.server.to(chatId).emit('messageReactionsUpdated', message);
  }

  emitMessageReactionsUpdatedToUser(userId: string, message: unknown) {
    this.server
      .to(this.getUserRoom(userId))
      .emit('messageReactionsUpdated', message);
  }

  emitMessageUpdated(chatId: string, message: unknown) {
    this.server.to(chatId).emit('messageUpdated', message);
  }

  emitMessageUpdatedToUser(userId: string, message: unknown) {
    this.server.to(this.getUserRoom(userId)).emit('messageUpdated', message);
  }

  emitMessageReceiptsUpdated(chatId: string, receipts: unknown[]) {
    this.server.to(chatId).emit('messageReceiptsUpdated', receipts);
  }
}
