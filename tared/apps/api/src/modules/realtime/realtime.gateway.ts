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
import { CallsService, EndCallDto, RejectCallDto, SignalTargetDto } from "../calls/calls.service";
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

interface CallIdPayload extends SignalTargetDto {
  callId: string;
}

interface CallDescriptionPayload extends CallIdPayload {
  type: "offer" | "answer";
  sdp: string;
}

interface IceCandidatePayload extends CallIdPayload {
  candidate: {
    candidate: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
  };
}

interface MediaStatePayload extends CallIdPayload {
  audioMuted: boolean;
  cameraEnabled: boolean;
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
    private readonly callsService: CallsService,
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

  @SubscribeMessage("client:call.ring")
  async handleCallRing(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: CallIdPayload): Promise<void> {
    await this.emitCallRing(client, payload);
  }

  @SubscribeMessage("call:ring")
  async handleCallRingAlias(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: CallIdPayload): Promise<void> {
    await this.emitCallRing(client, payload);
  }

  @SubscribeMessage("client:call.accept")
  async handleCallAccept(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: CallIdPayload): Promise<void> {
    const principal = requirePrincipal(client);

    try {
      const result = await this.callsService.acceptCall(payload.callId, principal.userId);
      const targetUserId = result.call.callerUserId === principal.userId ? result.call.calleeUserId : result.call.callerUserId;
      this.realtimeService.emitCallAccepted(targetUserId, result.call.id, principal.userId);
    } catch (error) {
      emitCallError(client, error);
    }
  }

  @SubscribeMessage("client:call.reject")
  async handleCallReject(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: CallIdPayload & RejectCallDto): Promise<void> {
    const principal = requirePrincipal(client);

    try {
      const result = await this.callsService.rejectCall(payload.callId, principal.userId, payload);
      const targetUserId = result.call.callerUserId === principal.userId ? result.call.calleeUserId : result.call.callerUserId;
      this.realtimeService.emitCallRejected(targetUserId, result.call.id, principal.userId, result.call.endedReason ?? "declined");
    } catch (error) {
      emitCallError(client, error);
    }
  }

  @SubscribeMessage("client:call.end")
  async handleCallEnd(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: CallIdPayload & EndCallDto): Promise<void> {
    const principal = requirePrincipal(client);

    try {
      const result = await this.callsService.endCall(payload.callId, principal.userId, payload);
      const targetUserId = result.call.callerUserId === principal.userId ? result.call.calleeUserId : result.call.callerUserId;
      this.realtimeService.emitCallEnded(targetUserId, result.call.id, principal.userId, result.call.endedReason ?? "ended");
    } catch (error) {
      emitCallError(client, error);
    }
  }

  @SubscribeMessage("client:call.offer")
  async handleCallOffer(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: CallDescriptionPayload): Promise<void> {
    await this.forwardAcceptedSignal(client, "server:call.offer", payload);
  }

  @SubscribeMessage("client:call.answer")
  async handleCallAnswer(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: CallDescriptionPayload): Promise<void> {
    await this.forwardAcceptedSignal(client, "server:call.answer", payload);
  }

  @SubscribeMessage("client:call.ice_candidate")
  async handleCallIceCandidate(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: IceCandidatePayload): Promise<void> {
    await this.forwardAcceptedSignal(client, "server:call.ice_candidate", payload);
  }

  @SubscribeMessage("client:call.media_state")
  async handleCallMediaState(@ConnectedSocket() client: TaredSocket, @MessageBody() payload: MediaStatePayload): Promise<void> {
    await this.forwardAcceptedSignal(client, "server:call.media_state", payload);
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

  private async emitCallRing(client: TaredSocket, payload: CallIdPayload): Promise<void> {
    const principal = requirePrincipal(client);

    try {
      const routing = await this.callsService.validateRingingForUser(payload.callId, principal.userId);
      this.realtimeService.emitCallRinging(routing.targetUserId, routing.call);
    } catch (error) {
      emitCallError(client, error);
    }
  }

  private async forwardAcceptedSignal(
    client: TaredSocket,
    eventName: string,
    payload: CallDescriptionPayload | IceCandidatePayload | MediaStatePayload
  ): Promise<void> {
    const principal = requirePrincipal(client);

    try {
      const routing = await this.callsService.validateAcceptedSignalForUser(payload.callId, principal.userId, payload);
      this.realtimeService.emitCallSignal(routing.targetUserId, eventName, {
        ...payload,
        fromUserId: principal.userId,
        call: routing.call
      });
    } catch (error) {
      emitCallError(client, error);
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

function emitCallError(client: TaredSocket, error: unknown): void {
  client.emit("server:call.error", {
    code: "CALL_FORBIDDEN",
    message: error instanceof Error ? error.message : "Call signaling rejected",
    requestId: requestId()
  });
}
