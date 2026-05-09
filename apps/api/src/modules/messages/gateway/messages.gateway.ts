import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { getJwtSecret } from '../../auth/jwt.config';
import { CallsService, CallSignalEventName } from '../../calls/calls.service';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  fullName?: string;
}

// Per-user event rate limiter: sliding window, in-memory
const WS_RATE_LIMIT = 60; // max events
const WS_RATE_WINDOW = 10_000; // per 10 seconds
const WS_MAX_PAYLOAD_BYTES = 64 * 1024; // 64 KB per event

@WebSocketGateway({
  cors: {
    origin:
      process.env.NODE_ENV === 'production'
        ? ['https://babble.app', 'https://app.babble.app']
        : ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  },
  transports: ['websocket'],
  maxHttpBufferSize: WS_MAX_PAYLOAD_BYTES,
})
export class MessagesGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(MessagesGateway.name);
  private connectedUsers = new Map<string, string>(); // socketId → userId
  // userId → timestamps of recent events (sliding window)
  private readonly userEventLog = new Map<string, number[]>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly callsService: CallsService,
  ) {}

  // ─── Per-user rate limiting ─────────────────────────────────────────────
  private isRateLimited(userId: string): boolean {
    const now = Date.now();
    const windowStart = now - WS_RATE_WINDOW;
    const events = (this.userEventLog.get(userId) ?? []).filter(
      (t) => t > windowStart,
    );
    if (events.length >= WS_RATE_LIMIT) return true;
    events.push(now);
    this.userEventLog.set(userId, events);
    return false;
  }

  // ─── JWT Validation on Connect ──────────────────────────────────────────
  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        this.logger.warn(`WS rejected: no token from ${client.id}`);
        client.emit('error', { message: 'Authentication required' });
        client.disconnect(true);
        return;
      }

      const payload = await this.jwtService.verifyAsync(token, {
        secret: getJwtSecret(),
      });

      client.userId = payload.sub;
      client.fullName = payload.fullName;
      this.connectedUsers.set(client.id, payload.sub);

      client.join(`user:${payload.sub}`);
      this.logger.log(`WS connected: user=${payload.sub} socket=${client.id}`);
    } catch (err) {
      this.logger.warn(`WS auth failed: ${err}`);
      client.emit('error', { message: 'Invalid or expired token' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    const userId = this.connectedUsers.get(client.id);
    if (userId) {
      this.connectedUsers.delete(client.id);
      this.userEventLog.delete(userId);
      this.logger.log(`WS disconnected: user=${userId}`);
    }
  }

  // ─── Join Chat Room ─────────────────────────────────────────────────────
  @SubscribeMessage('joinChat')
  async handleJoinChat(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { chatId: string },
  ) {
    const userId = client.userId;
    if (!userId) throw new WsException('Not authenticated');
    if (this.isRateLimited(userId)) throw new WsException('Too many requests');
    if (!data?.chatId || typeof data.chatId !== 'string')
      throw new WsException('Invalid chatId');

    const member = await this.prisma.chatMember.findUnique({
      where: { chatId_userId: { chatId: data.chatId, userId } },
    });

    if (!member) throw new WsException('Not a member of this chat');

    client.join(`chat:${data.chatId}`);
    return { joined: data.chatId };
  }

  // ─── Leave Chat ──────────────────────────────────────────────────────────
  @SubscribeMessage('leaveChat')
  handleLeaveChat(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { chatId: string },
  ) {
    if (!client.userId) return;
    if (typeof data?.chatId === 'string') {
      client.leave(`chat:${data.chatId}`);
    }
    return { left: data?.chatId };
  }

  // ─── Typing Indicator ────────────────────────────────────────────────────
  @SubscribeMessage('typing')
  handleTyping(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { chatId: string; isTyping: boolean },
  ) {
    if (!client.userId) return;
    if (this.isRateLimited(client.userId)) return;
    if (!data?.chatId || typeof data.chatId !== 'string') return;

    client.to(`chat:${data.chatId}`).emit('userTyping', {
      userId: client.userId,
      fullName: client.fullName,
      isTyping: !!data.isTyping,
    });
  }

  // ─── Emit new message to all chat members ────────────────────────────────
  emitNewMessage(chatId: string, message: unknown) {
    this.server.to(`chat:${chatId}`).emit('newMessage', message);
  }

  // ─── Emit message update (to chat room) ──────────────────────────────────
  emitMessageUpdate(chatId: string, message: unknown) {
    this.server.to(`chat:${chatId}`).emit('messageUpdated', message);
  }

  // ─── Emit per-viewer message update (privacy-filtered) ───────────────────
  emitMessageUpdatedToUser(userId: string, message: unknown) {
    this.server.to(`user:${userId}`).emit('messageUpdated', message);
  }

  // ─── Emit seen receipts to a specific viewer ──────────────────────────────
  emitMessagesSeenToUser(userId: string, messages: unknown) {
    this.server.to(`user:${userId}`).emit('messagesSeen', messages);
  }

  // ─── Emit reaction update to a specific viewer ────────────────────────────
  emitMessageReactionsUpdatedToUser(userId: string, message: unknown) {
    this.server.to(`user:${userId}`).emit('messageReactionsUpdated', message);
  }

  // ─── Emit receipt update to a whole chat room ────────────────────────────
  emitMessageReceiptsUpdated(chatId: string, receipts: unknown) {
    this.server.to(`chat:${chatId}`).emit('messageReceiptsUpdated', receipts);
  }

  // ─── Emit to specific user ────────────────────────────────────────────────
  emitToUser(userId: string, event: string, data: unknown) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  getConnectedUserCount(): number {
    return this.connectedUsers.size;
  }

  // ─── Call Signal Forwarding ───────────────────────────────────────────────
  private async handleCallSignal(
    client: AuthenticatedSocket,
    eventName: CallSignalEventName,
    data: {
      callId?: string;
      toUserId?: string;
      signal?: unknown;
      chatId?: string;
      callType?: string;
      fromUserId?: string;
      fromUserName?: string;
    },
  ) {
    const userId = client.userId;
    if (!userId) return;
    if (this.isRateLimited(userId)) return;

    const callId = typeof data?.callId === 'string' ? data.callId : null;
    const toUserId = typeof data?.toUserId === 'string' ? data.toUserId : null;
    if (!callId || !toUserId) return;

    try {
      await this.callsService.getSignalableSessionForUser(callId, userId, eventName);
    } catch {
      client.emit('call:error', { message: 'Call session invalid or expired.' });
      return;
    }

    this.server.to(`user:${toUserId}`).emit(eventName, {
      ...data,
      fromUserId: userId,
      fromUserName: client.fullName,
    });
  }

  @SubscribeMessage('call:ring')
  handleCallRing(@ConnectedSocket() c: AuthenticatedSocket, @MessageBody() d: unknown) {
    return this.handleCallSignal(c, 'call:ring', d as never);
  }

  @SubscribeMessage('call:offer')
  handleCallOffer(@ConnectedSocket() c: AuthenticatedSocket, @MessageBody() d: unknown) {
    return this.handleCallSignal(c, 'call:offer', d as never);
  }

  @SubscribeMessage('call:answer')
  handleCallAnswer(@ConnectedSocket() c: AuthenticatedSocket, @MessageBody() d: unknown) {
    return this.handleCallSignal(c, 'call:answer', d as never);
  }

  @SubscribeMessage('call:ice-candidate')
  handleCallIce(@ConnectedSocket() c: AuthenticatedSocket, @MessageBody() d: unknown) {
    return this.handleCallSignal(c, 'call:ice-candidate', d as never);
  }

  @SubscribeMessage('call:accept')
  handleCallAccept(@ConnectedSocket() c: AuthenticatedSocket, @MessageBody() d: unknown) {
    return this.handleCallSignal(c, 'call:accept', d as never);
  }

  @SubscribeMessage('call:reject')
  handleCallReject(@ConnectedSocket() c: AuthenticatedSocket, @MessageBody() d: unknown) {
    return this.handleCallSignal(c, 'call:reject', d as never);
  }

  @SubscribeMessage('call:end')
  handleCallEnd(@ConnectedSocket() c: AuthenticatedSocket, @MessageBody() d: unknown) {
    return this.handleCallSignal(c, 'call:end', d as never);
  }
}
