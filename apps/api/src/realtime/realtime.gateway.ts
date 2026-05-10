import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { ChatsService } from '../chats/chats.service';
import { MessagesService } from '../messages/messages.service';
import { JwtPayload } from '../auth/auth.service';
import { Message } from '../entities';

interface AuthedSocket extends Socket {
  userId?: string;
  username?: string;
}

interface SendMessagePayload {
  chat_id: string;
  content: string;
  message_type?: string;
  is_encrypted?: boolean;
  reply_to_id?: string;
  /** Client-side ID echoed back so the sender can reconcile optimistic UI */
  client_id?: string;
}

interface JoinChatPayload {
  chat_id: string;
}

interface TypingPayload {
  chat_id: string;
  is_typing: boolean;
}

@WebSocketGateway({
  cors: { origin: true, credentials: true },
  namespace: '/realtime',
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  // userId -> set of socket IDs (for multi-device support)
  private userSockets = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly chatsService: ChatsService,
    private readonly messagesService: MessagesService,
  ) {}

  async handleConnection(client: AuthedSocket) {
    try {
      const token = this.extractToken(client);
      if (!token) {
        this.logger.warn(`Connection rejected (no token): ${client.id}`);
        client.disconnect(true);
        return;
      }

      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.get<string>(
          'JWT_SECRET',
          'dev-access-secret',
        ),
      });

      if (payload.type !== 'access') {
        this.logger.warn(`Connection rejected (wrong token type): ${client.id}`);
        client.disconnect(true);
        return;
      }

      client.userId = payload.sub;
      client.username = payload.username;

      // Track socket
      let sockets = this.userSockets.get(payload.sub);
      if (!sockets) {
        sockets = new Set();
        this.userSockets.set(payload.sub, sockets);
      }
      sockets.add(client.id);

      // Join personal room (for direct user-to-user events)
      client.join(`user:${payload.sub}`);

      // Auto-join all chat rooms the user is a member of
      const chats = await this.chatsService.findUserChats(payload.sub);
      for (const chat of chats) {
        client.join(`chat:${chat.id}`);
      }

      this.logger.log(
        `Connected: ${client.id} (user=${payload.username}, chats=${chats.length})`,
      );

      // Broadcast presence:online to friends (anyone sharing a chat)
      this.broadcastPresence(payload.sub, true);

      client.emit('connected', {
        user_id: payload.sub,
        username: payload.username,
        chats: chats.map((c) => c.id),
      });
    } catch (err) {
      this.logger.warn(
        `Connection rejected (auth failed): ${client.id} — ${(err as Error).message}`,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthedSocket) {
    if (!client.userId) return;
    const sockets = this.userSockets.get(client.userId);
    if (sockets) {
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.userSockets.delete(client.userId);
        // Last device disconnected → user is offline
        this.broadcastPresence(client.userId, false);
      }
    }
    this.logger.log(`Disconnected: ${client.id} (user=${client.username})`);
  }

  @SubscribeMessage('chat:join')
  async handleJoinChat(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: JoinChatPayload,
  ) {
    if (!client.userId) return { ok: false, error: 'Not authenticated' };
    try {
      await this.chatsService.assertMembership(data.chat_id, client.userId);
      client.join(`chat:${data.chat_id}`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  @SubscribeMessage('chat:leave')
  handleLeaveChat(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: JoinChatPayload,
  ) {
    client.leave(`chat:${data.chat_id}`);
    return { ok: true };
  }

  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: SendMessagePayload,
  ) {
    if (!client.userId) return { ok: false, error: 'Not authenticated' };
    try {
      const message = await this.messagesService.send(
        data.chat_id,
        client.userId,
        {
          content: data.content,
          is_encrypted: data.is_encrypted,
          reply_to_id: data.reply_to_id,
        },
      );

      // Broadcast to the chat room — including the sender's other devices
      this.server.to(`chat:${data.chat_id}`).emit('message:new', {
        ...message,
        client_id: data.client_id,
      });

      return { ok: true, message };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: TypingPayload,
  ) {
    if (!client.userId) return;
    // Broadcast to the chat room except the sender
    client.to(`chat:${data.chat_id}`).emit('typing', {
      chat_id: data.chat_id,
      user_id: client.userId,
      username: client.username,
      is_typing: data.is_typing,
    });
  }

  @SubscribeMessage('message:read')
  async handleReadReceipt(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { chat_id: string; message_id: string },
  ) {
    if (!client.userId) return { ok: false, error: 'Not authenticated' };
    try {
      await this.messagesService.markRead(
        data.chat_id,
        client.userId,
        data.message_id,
      );
      this.server.to(`chat:${data.chat_id}`).emit('message:read', {
        chat_id: data.chat_id,
        message_id: data.message_id,
        reader_id: client.userId,
        read_at: new Date().toISOString(),
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  @SubscribeMessage('reaction:add')
  async handleAddReaction(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { message_id: string; emoji: string },
  ) {
    if (!client.userId) return { ok: false, error: 'Not authenticated' };
    try {
      const reaction = await this.messagesService.react(
        data.message_id,
        client.userId,
        data.emoji,
      );
      const message = await this.messagesService.findById(
        data.message_id,
        client.userId,
      );
      this.server.to(`chat:${message.chat_id}`).emit('reaction:added', {
        chat_id: message.chat_id,
        message_id: data.message_id,
        user_id: client.userId,
        emoji: data.emoji,
        reaction,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  @SubscribeMessage('reaction:remove')
  async handleRemoveReaction(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { message_id: string; emoji: string },
  ) {
    if (!client.userId) return { ok: false, error: 'Not authenticated' };
    try {
      const message = await this.messagesService.findById(
        data.message_id,
        client.userId,
      );
      await this.messagesService.unreact(
        data.message_id,
        client.userId,
        data.emoji,
      );
      this.server.to(`chat:${message.chat_id}`).emit('reaction:removed', {
        chat_id: message.chat_id,
        message_id: data.message_id,
        user_id: client.userId,
        emoji: data.emoji,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  // Used by other services to broadcast events for messages they save outside
  // the gateway (e.g. via REST controller). Not currently wired but available.
  broadcastNewMessage(chatId: string, message: Message) {
    this.server.to(`chat:${chatId}`).emit('message:new', message);
  }

  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId);
  }

  private async broadcastPresence(userId: string, online: boolean) {
    // Tell every chat room the user belongs to that their state changed
    try {
      const chats = await this.chatsService.findUserChats(userId);
      for (const chat of chats) {
        this.server.to(`chat:${chat.id}`).emit('presence', {
          user_id: userId,
          online,
          last_seen_at: online ? null : new Date().toISOString(),
        });
      }
    } catch (err) {
      this.logger.warn(
        `Failed to broadcast presence for ${userId}: ${(err as Error).message}`,
      );
    }
  }

  private extractToken(client: Socket): string | null {
    // Accept token from Socket.IO auth handshake or Authorization header
    const auth = client.handshake.auth as { token?: string } | undefined;
    if (auth?.token) return auth.token;

    const header = client.handshake.headers.authorization;
    if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length);

    const queryToken = client.handshake.query?.token;
    if (typeof queryToken === 'string') return queryToken;

    return null;
  }
}
