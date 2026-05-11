import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CallMediaMode, CallState } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { TaredEnv } from "../../config/env.validation";
import { PrismaService } from "../../prisma/prisma.service";
import { ConversationsService } from "../conversations/conversations.service";

const RING_TIMEOUT_MS = 60_000;
const TERMINAL_STATES = new Set<CallState>([CallState.rejected, CallState.ended, CallState.expired]);

export interface CreateCallDto {
  conversationId: string;
  targetUserId?: string;
  mediaMode: CallMediaMode;
}

export interface RejectCallDto {
  reason?: string;
}

export interface EndCallDto {
  reason?: string;
}

export interface SignalTargetDto {
  targetUserId?: string;
}

type CallRecord = {
  id: string;
  conversationId: string;
  callerUserId: string;
  calleeUserId: string;
  state: CallState;
  mediaMode: CallMediaMode;
  nonce: string;
  createdAt: Date;
  acceptedAt: Date | null;
  rejectedAt: Date | null;
  endedAt: Date | null;
  expiresAt: Date;
  endedReason: string | null;
};

@Injectable()
export class CallsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: ConversationsService,
    private readonly configService: ConfigService<TaredEnv, true>
  ) {}

  async createCall(userId: string, dto: CreateCallDto) {
    const conversationId = assertId(dto.conversationId, "conversationId");
    const mediaMode = normalizeMediaMode(dto.mediaMode);
    await this.conversationsService.assertParticipant(conversationId, userId);
    const participantUserIds = await this.conversationsService.getParticipantUserIds(conversationId);
    const calleeUserId = normalizeTargetUserId(userId, participantUserIds, dto.targetUserId);
    const call = await this.prisma.callSession.create({
      data: {
        conversationId,
        callerUserId: userId,
        calleeUserId,
        state: CallState.ringing,
        mediaMode,
        nonce: randomId("call_nonce"),
        expiresAt: new Date(Date.now() + RING_TIMEOUT_MS)
      }
    });

    return {
      call: toCallSummary(call),
      iceServers: this.getIceServers()
    };
  }

  async getCallForUser(callId: string, userId: string) {
    const call = await this.findCallForParticipant(callId, userId);
    return {
      call: toCallSummary(await this.expireIfNeeded(call)),
      iceServers: this.getIceServers()
    };
  }

  async acceptCall(callId: string, userId: string) {
    const call = await this.requireRingingCall(callId, userId);

    if (call.calleeUserId !== userId) {
      throw new ForbiddenException("Only the callee can accept this call");
    }

    const accepted = await this.prisma.callSession.update({
      where: { id: call.id },
      data: {
        state: CallState.accepted,
        acceptedAt: new Date()
      }
    });

    return { call: toCallSummary(accepted) };
  }

  async rejectCall(callId: string, userId: string, dto: RejectCallDto = {}) {
    const call = await this.requireRingingCall(callId, userId);

    if (call.calleeUserId !== userId) {
      throw new ForbiddenException("Only the callee can reject this call");
    }

    const rejected = await this.prisma.callSession.update({
      where: { id: call.id },
      data: {
        state: CallState.rejected,
        rejectedAt: new Date(),
        endedReason: normalizeReason(dto.reason, "declined")
      }
    });

    return { call: toCallSummary(rejected) };
  }

  async endCall(callId: string, userId: string, dto: EndCallDto = {}) {
    const call = await this.findCallForParticipant(callId, userId);
    const active = await this.expireIfNeeded(call);

    if (TERMINAL_STATES.has(active.state)) {
      throw new ForbiddenException("Call is already terminal");
    }

    const ended = await this.prisma.callSession.update({
      where: { id: active.id },
      data: {
        state: CallState.ended,
        endedAt: new Date(),
        endedReason: normalizeReason(dto.reason, "ended")
      }
    });

    return { call: toCallSummary(ended) };
  }

  async validateRingingForUser(callId: string, userId: string): Promise<CallRouting> {
    const call = await this.requireRingingCall(callId, userId);
    return toCallRouting(call, userId);
  }

  async validateAcceptedSignalForUser(callId: string, userId: string, dto: SignalTargetDto = {}): Promise<CallRouting> {
    const call = await this.findCallForParticipant(callId, userId);
    const active = await this.expireIfNeeded(call);

    if (active.state !== CallState.accepted) {
      throw new ForbiddenException("Call is not active for signaling");
    }

    const routing = toCallRouting(active, userId);
    if (dto.targetUserId !== undefined && dto.targetUserId !== routing.targetUserId) {
      throw new ForbiddenException("Signal target is not the call participant");
    }

    return routing;
  }

  isCallParticipant(call: Pick<CallRecord, "callerUserId" | "calleeUserId">, userId: string): boolean {
    return call.callerUserId === userId || call.calleeUserId === userId;
  }

  getIceServers() {
    const stunUrls = parseUrls(this.configService.get("WEBRTC_STUN_URLS", { infer: true })) ?? [
      "stun:stun.l.google.com:19302"
    ];
    const turnUrls = parseUrls(this.configService.get("WEBRTC_TURN_URLS", { infer: true }));
    const servers: Array<Record<string, unknown>> = [{ urls: stunUrls }];

    if (turnUrls !== undefined) {
      servers.push({
        urls: turnUrls,
        username: this.configService.get("WEBRTC_TURN_USERNAME", { infer: true }) ?? "",
        credential: this.configService.get("WEBRTC_TURN_CREDENTIAL", { infer: true }) ?? ""
      });
    }

    return servers;
  }

  private async requireRingingCall(callId: string, userId: string): Promise<CallRecord> {
    const call = await this.findCallForParticipant(callId, userId);
    const active = await this.expireIfNeeded(call);

    if (active.state !== CallState.ringing) {
      throw new ForbiddenException("Call is not ringing");
    }

    return active;
  }

  private async findCallForParticipant(callId: string, userId: string): Promise<CallRecord> {
    const call = await this.prisma.callSession.findUnique({ where: { id: assertId(callId, "callId") } });

    if (call === null) {
      throw new NotFoundException("Call not found");
    }

    if (!this.isCallParticipant(call, userId)) {
      throw new ForbiddenException("Call access denied");
    }

    return call;
  }

  private async expireIfNeeded(call: CallRecord): Promise<CallRecord> {
    if (call.state !== CallState.ringing || call.expiresAt.getTime() > Date.now()) {
      return call;
    }

    return this.prisma.callSession.update({
      where: { id: call.id },
      data: {
        state: CallState.expired,
        endedAt: new Date(),
        endedReason: "expired"
      }
    });
  }
}

export interface CallRouting {
  call: ReturnType<typeof toCallSummary>;
  targetUserId: string;
}

export function toCallSummary(call: CallRecord) {
  return {
    id: call.id,
    conversationId: call.conversationId,
    callerUserId: call.callerUserId,
    calleeUserId: call.calleeUserId,
    state: call.state,
    mediaMode: call.mediaMode,
    createdAt: call.createdAt.toISOString(),
    acceptedAt: call.acceptedAt?.toISOString() ?? null,
    rejectedAt: call.rejectedAt?.toISOString() ?? null,
    endedAt: call.endedAt?.toISOString() ?? null,
    expiresAt: call.expiresAt.toISOString(),
    endedReason: call.endedReason
  };
}

function toCallRouting(call: CallRecord, userId: string): CallRouting {
  return {
    call: toCallSummary(call),
    targetUserId: call.callerUserId === userId ? call.calleeUserId : call.callerUserId
  };
}

function normalizeTargetUserId(callerUserId: string, participantUserIds: string[], targetUserId?: string): string {
  if (participantUserIds.length !== 2) {
    throw new ForbiddenException("Alpha calls require a 1:1 direct conversation");
  }

  const target = targetUserId === undefined ? participantUserIds.find((userId) => userId !== callerUserId) : assertId(targetUserId, "targetUserId");

  if (target === undefined || target === callerUserId || !participantUserIds.includes(target)) {
    throw new ForbiddenException("Call target must be the other conversation participant");
  }

  return target;
}

function normalizeMediaMode(mediaMode: CallMediaMode): CallMediaMode {
  if (mediaMode !== CallMediaMode.audio && mediaMode !== CallMediaMode.video) {
    throw new ForbiddenException("mediaMode must be audio or video");
  }

  return mediaMode;
}

function normalizeReason(reason: string | undefined, fallback: string): string {
  if (typeof reason !== "string" || reason.trim().length === 0) {
    return fallback;
  }

  return reason.trim().slice(0, 64);
}

function assertId(value: string, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ForbiddenException(`${fieldName} is required`);
  }

  return value.trim();
}

function parseUrls(value: string | undefined): string[] | undefined {
  const urls = value
    ?.split(",")
    .map((url) => url.trim())
    .filter(Boolean);

  return urls === undefined || urls.length === 0 ? undefined : urls;
}

function randomId(prefix: string): string {
  return `${prefix}_${randomBytes(16).toString("hex")}`;
}
