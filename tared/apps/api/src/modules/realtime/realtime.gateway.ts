import { Logger, UnauthorizedException } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { AuthService } from "../auth/auth.service";
import { AuthenticatedPrincipal } from "../auth/auth.types";
import { ConversationsService } from "../conversations/conversations.service";
import { conversationRoom, RealtimeService, userRoom } from "./realtime.service";

interface TaredSocketData {
  principal?: AuthenticatedPrincipal;
}

type TaredSocket = Socket & { data: TaredSocketData };

interface ConversationRoomPayload {
  conversationId: string;
}

interface HelloPayload {
  deviceId?: string;
  clientVersion?: string;
}

@WebSocketGateway({
  namespace: "/v2/realtime",
  cors: {
    origin: true,
    credentials: true
  }
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  private server!: Server;

  constructor(
    private readonly authService: AuthService,
    private readonly conversationsService: ConversationsService,
    private readonly realtimeService: RealtimeService
  ) {}

  afterInit(server: Server): void {
    this.realtimeService.bindServer(server);
  }

  async handleConnection(client: TaredSocket): Promise<void> {
    const token = readSocketToken(client);

    if (token === null) {
      client.emit("server:error", {
        code: "UNAUTHORIZED",
        message: "Authentication required",
        requestId: requestId()
      });
      client.disconnect(true);
      return;
    }

    try {
      const principal = await this.authService.validateAccessToken(token);
      client.data.principal = principal;
      await client.join(userRoom(principal.userId));
    } catch (error) {
      this.logger.warn(`Rejected realtime connection: ${error instanceof Error ? error.message : "unknown"}`);
      client.emit("server:error", {
        code: "UNAUTHORIZED",
        message: "Invalid or expired session",
        requestId: requestId()
      });
      client.disconnect(true);
    }
  }

  @SubscribeMessage("client:hello")
  handleHello(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: HelloPayload): void {
    const principal = requirePrincipal(client);

    if (payload.deviceId !== undefined && payload.deviceId !== principal.deviceId) {
      client.emit("server:error", {
        code: "DEVICE_MISMATCH",
        message: "Socket device does not match authenticated session",
        requestId: requestId()
      });
      return;
    }

    client.emit("server:ready", {
      userId: principal.userId,
      deviceId: principal.deviceId,
      connectedAt: new Date().toISOString()
    });
  }

  @SubscribeMessage("client:conversation.join")
  async handleConversationJoin(
    @ConnectedSocket() client: TaredSocket,
    @MessageBody() payload: ConversationRoomPayload
  ): Promise<void> {
    const principal = requirePrincipal(client);

    try {
      await this.conversationsService.assertParticipant(payload.conversationId, principal.userId);
      await client.join(conversationRoom(payload.conversationId));
    } catch {
      client.emit("server:error", {
        code: "ROOM_FORBIDDEN",
        message: "Not a conversation participant",
        requestId: requestId()
      });
    }
  }

  @SubscribeMessage("client:conversation.leave")
  async handleConversationLeave(
    @ConnectedSocket() client: TaredSocket,
    @MessageBody() payload: ConversationRoomPayload
  ): Promise<void> {
    await client.leave(conversationRoom(payload.conversationId));
  }

  @SubscribeMessage("client:typing.start")
  async handleTypingStart(
    @ConnectedSocket() client: TaredSocket,
    @MessageBody() payload: ConversationRoomPayload
  ): Promise<void> {
    await this.emitTyping(client, payload, true);
  }

  @SubscribeMessage("client:typing.stop")
  async handleTypingStop(
    @ConnectedSocket() client: TaredSocket,
    @MessageBody() payload: ConversationRoomPayload
  ): Promise<void> {
    await this.emitTyping(client, payload, false);
  }

  private async emitTyping(client: TaredSocket, payload: ConversationRoomPayload, isTyping: boolean): Promise<void> {
    const principal = requirePrincipal(client);

    try {
      await this.conversationsService.assertParticipant(payload.conversationId, principal.userId);
      this.realtimeService.emitTypingUpdated(payload.conversationId, principal.userId, isTyping);
    } catch {
      client.emit("server:error", {
        code: "ROOM_FORBIDDEN",
        message: "Not a conversation participant",
        requestId: requestId()
      });
    }
  }
}

function readSocketToken(client: Socket): string | null {
  const authToken = client.handshake.auth.token;

  if (typeof authToken === "string" && authToken.length > 0) {
    return authToken;
  }

  const authHeader = client.handshake.headers.authorization;

  if (typeof authHeader !== "string") {
    return null;
  }

  const [scheme, token] = authHeader.split(" ");

  return scheme === "Bearer" && typeof token === "string" && token.length > 0 ? token : null;
}

function requirePrincipal(client: TaredSocket): AuthenticatedPrincipal {
  if (client.data.principal === undefined) {
    throw new UnauthorizedException("Socket is not authenticated");
  }

  return client.data.principal;
}

function requestId(): string {
  return `rt_${Date.now().toString(36)}`;
}
