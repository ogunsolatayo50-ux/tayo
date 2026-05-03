import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import webPush from 'web-push';
import { PrismaService } from '../../../prisma/prisma.service';

type TypingPayload = {
  chatId: string;
  userName: string;
};

type PresencePayload = {
  userName: string;
  isOnline: boolean;
};

type RegisterUserPayload =
  | string
  | {
      userId: string;
    };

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

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class MessagesGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private onlineUsers = new Set<string>();

  constructor(private readonly prisma: PrismaService) {}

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

  async afterInit() {
    try {
      const pubClient = createClient({
        url: `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
      });

      const subClient = pubClient.duplicate();

      await pubClient.connect();
      await subClient.connect();

      this.server.adapter(createAdapter(pubClient, subClient));

      console.log('✅ Redis adapter connected');
    } catch (error) {
      console.error('❌ Redis connection failed:', error);
    }
  }

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('joinChat')
  handleJoinChat(client: Socket, chatId: string) {
    client.join(chatId);
  }

  @SubscribeMessage('registerUser')
  handleRegisterUser(client: Socket, payload: RegisterUserPayload) {
    const userId = typeof payload === 'string' ? payload : payload?.userId;

    if (!userId) {
      return;
    }

    client.join(`user:${userId}`);
  }

  @SubscribeMessage('userOnline')
  handleUserOnline(client: Socket, userName: string) {
    this.onlineUsers.add(userName);

    this.server.emit('presenceUpdate', {
      userName,
      isOnline: true,
    } satisfies PresencePayload);
  }

  @SubscribeMessage('userOffline')
  handleUserOffline(client: Socket, userName: string) {
    this.onlineUsers.delete(userName);

    this.server.emit('presenceUpdate', {
      userName,
      isOnline: false,
    } satisfies PresencePayload);
  }

  @SubscribeMessage('typingStart')
  handleTypingStart(client: Socket, payload: TypingPayload) {
    client.to(payload.chatId).emit('typingStart', payload);
  }

  @SubscribeMessage('typingStop')
  handleTypingStop(client: Socket, payload: TypingPayload) {
    client.to(payload.chatId).emit('typingStop', payload);
  }

  private emitCallSignal(
    client: Socket,
    eventName: string,
    payload: CallSignalPayload,
  ) {
    if (!payload?.chatId) {
      return;
    }

    if (payload.toUserId) {
      this.server.to(`user:${payload.toUserId}`).emit(eventName, payload);
      return;
    }

    client.to(payload.chatId).emit(eventName, payload);
  }

  @SubscribeMessage('call:ring')
  async handleCallRing(client: Socket, payload: CallSignalPayload) {
    this.emitCallSignal(client, 'call:ring', payload);
    await this.sendIncomingCallPush(payload);
  }

  @SubscribeMessage('call:offer')
  handleCallOffer(client: Socket, payload: CallSignalPayload) {
    this.emitCallSignal(client, 'call:offer', payload);
  }

  @SubscribeMessage('call:answer')
  handleCallAnswer(client: Socket, payload: CallSignalPayload) {
    this.emitCallSignal(client, 'call:answer', payload);
  }

  @SubscribeMessage('call:ice-candidate')
  handleCallIceCandidate(client: Socket, payload: CallSignalPayload) {
    this.emitCallSignal(client, 'call:ice-candidate', payload);
  }

  @SubscribeMessage('call:accept')
  handleCallAccept(client: Socket, payload: CallSignalPayload) {
    this.emitCallSignal(client, 'call:accept', payload);
  }

  @SubscribeMessage('call:reject')
  handleCallReject(client: Socket, payload: CallSignalPayload) {
    this.emitCallSignal(client, 'call:reject', payload);
  }

  @SubscribeMessage('call:end')
  handleCallEnd(client: Socket, payload: CallSignalPayload) {
    this.emitCallSignal(client, 'call:end', payload);
  }

  emitNewMessage(chatId: string, message: unknown) {
    this.server.to(chatId).emit('newMessage', message);
  }

  emitMessagesSeen(chatId: string, messages: unknown[]) {
    this.server.to(chatId).emit('messagesSeen', messages);
  }

  emitMessageReactionsUpdated(chatId: string, message: unknown) {
    this.server.to(chatId).emit('messageReactionsUpdated', message);
  }

  emitMessageUpdated(chatId: string, message: unknown) {
    this.server.to(chatId).emit('messageUpdated', message);
  }

  emitMessageReceiptsUpdated(chatId: string, receipts: unknown[]) {
    this.server.to(chatId).emit('messageReceiptsUpdated', receipts);
  }
}
