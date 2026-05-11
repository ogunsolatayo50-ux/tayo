import { ForbiddenException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CallMediaMode, CallState } from "@prisma/client";
import { TaredEnv } from "../src/config/env.validation";
import { AuthService } from "../src/modules/auth/auth.service";
import { AuthenticatedPrincipal } from "../src/modules/auth/auth.types";
import { CallsService } from "../src/modules/calls/calls.service";
import { ConversationsService } from "../src/modules/conversations/conversations.service";
import { RealtimeGateway } from "../src/modules/realtime/realtime.gateway";
import { RealtimeService } from "../src/modules/realtime/realtime.service";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Day 4 Calls/WebRTC signaling backend", () => {
  it("creates a valid 1:1 call session with STUN config", async () => {
    const call = callRecord();
    const prisma = {
      callSession: {
        create: jest.fn().mockImplementation(({ data }) => ({
          id: "call_1",
          ...data,
          createdAt: new Date("2026-05-11T00:00:00.000Z"),
          acceptedAt: null,
          rejectedAt: null,
          endedAt: null,
          endedReason: null
        }))
      }
    };
    const conversations = {
      assertParticipant: jest.fn().mockResolvedValue(undefined),
      getParticipantUserIds: jest.fn().mockResolvedValue([call.callerUserId, call.calleeUserId])
    };
    const service = new CallsService(
      prisma as unknown as PrismaService,
      conversations as unknown as ConversationsService,
      configService()
    );

    const response = await service.createCall(call.callerUserId, {
      conversationId: call.conversationId,
      targetUserId: call.calleeUserId,
      mediaMode: CallMediaMode.video
    });

    expect(conversations.assertParticipant).toHaveBeenCalledWith(call.conversationId, call.callerUserId);
    expect(response.call.state).toBe(CallState.ringing);
    expect(response.call.calleeUserId).toBe(call.calleeUserId);
    expect(response.iceServers[0]).toEqual({ urls: ["stun:stun.l.google.com:19302"] });
  });

  it("rejects non-member call creation", async () => {
    const conversations = {
      assertParticipant: jest.fn().mockRejectedValue(new ForbiddenException("not a member")),
      getParticipantUserIds: jest.fn()
    };
    const service = new CallsService(
      { callSession: { create: jest.fn() } } as unknown as PrismaService,
      conversations as unknown as ConversationsService,
      configService()
    );

    await expect(
      service.createCall("usr_intruder", {
        conversationId: "con_1",
        targetUserId: "usr_2",
        mediaMode: CallMediaMode.audio
      })
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows the receiver to accept or reject only while ringing", async () => {
    const call = callRecord();
    const prisma = {
      callSession: {
        findUnique: jest.fn().mockResolvedValue(call),
        update: jest.fn().mockImplementation(({ data }) => ({ ...call, ...data }))
      }
    };
    const service = new CallsService(
      prisma as unknown as PrismaService,
      {} as unknown as ConversationsService,
      configService()
    );

    const accepted = await service.acceptCall(call.id, call.calleeUserId);
    const rejected = await service.rejectCall(call.id, call.calleeUserId, { reason: "declined" });

    expect(accepted.call.state).toBe(CallState.accepted);
    expect(rejected.call.state).toBe(CallState.rejected);
    await expect(service.acceptCall(call.id, call.callerUserId)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows either participant to end active calls and rejects stale replay", async () => {
    const accepted = { ...callRecord(), state: CallState.accepted, acceptedAt: new Date() };
    const ended = { ...accepted, state: CallState.ended, endedAt: new Date(), endedReason: "ended" };
    const prisma = {
      callSession: {
        findUnique: jest.fn().mockResolvedValueOnce(accepted).mockResolvedValueOnce(ended),
        update: jest.fn().mockImplementation(({ data }) => ({ ...accepted, ...data }))
      }
    };
    const service = new CallsService(
      prisma as unknown as PrismaService,
      {} as unknown as ConversationsService,
      configService()
    );

    const result = await service.endCall(accepted.id, accepted.calleeUserId, { reason: "ended" });

    expect(result.call.state).toBe(CallState.ended);
    await expect(service.validateAcceptedSignalForUser(ended.id, ended.callerUserId)).rejects.toBeInstanceOf(
      ForbiddenException
    );
  });

  it("expires ringing calls and rejects old callId signaling", async () => {
    const expired = { ...callRecord(), expiresAt: new Date(Date.now() - 1_000) };
    const prisma = {
      callSession: {
        findUnique: jest.fn().mockResolvedValue(expired),
        update: jest.fn().mockImplementation(({ data }) => ({ ...expired, ...data }))
      }
    };
    const service = new CallsService(
      prisma as unknown as PrismaService,
      {} as unknown as ConversationsService,
      configService()
    );

    await expect(service.validateRingingForUser(expired.id, expired.callerUserId)).rejects.toBeInstanceOf(
      ForbiddenException
    );
    expect(prisma.callSession.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: expired.id },
        data: expect.objectContaining({ state: CallState.expired })
      })
    );
  });

  it("ignores forged sender fields and routes valid offer/answer/ICE only to the other participant", async () => {
    const call = { ...callRecord(), state: CallState.accepted, acceptedAt: new Date() };
    const calls = {
      validateAcceptedSignalForUser: jest.fn().mockResolvedValue({
        call: {
          id: call.id,
          conversationId: call.conversationId,
          callerUserId: call.callerUserId,
          calleeUserId: call.calleeUserId,
          state: call.state,
          mediaMode: call.mediaMode,
          createdAt: call.createdAt.toISOString(),
          acceptedAt: call.acceptedAt.toISOString(),
          rejectedAt: null,
          endedAt: null,
          expiresAt: call.expiresAt.toISOString(),
          endedReason: null
        },
        targetUserId: call.calleeUserId
      })
    };
    const realtime = {
      emitCallSignal: jest.fn()
    };
    const gateway = new RealtimeGateway(
      {} as unknown as AuthService,
      {} as unknown as ConversationsService,
      calls as unknown as CallsService,
      realtime as unknown as RealtimeService
    );
    const socket = makeSocket(call.callerUserId);

    await gateway.handleCallOffer(socket as never, {
      callId: call.id,
      targetUserId: call.calleeUserId,
      type: "offer",
      sdp: "v=0...",
      fromUserId: "usr_forged"
    } as never);
    await gateway.handleCallAnswer(socket as never, {
      callId: call.id,
      targetUserId: call.calleeUserId,
      type: "answer",
      sdp: "v=0..."
    });
    await gateway.handleCallIceCandidate(socket as never, {
      callId: call.id,
      targetUserId: call.calleeUserId,
      candidate: { candidate: "candidate:1", sdpMid: "0", sdpMLineIndex: 0 }
    });

    expect(calls.validateAcceptedSignalForUser).toHaveBeenCalledWith(
      call.id,
      call.callerUserId,
      expect.objectContaining({ targetUserId: call.calleeUserId })
    );
    expect(realtime.emitCallSignal).toHaveBeenCalledTimes(3);
    expect(realtime.emitCallSignal).toHaveBeenNthCalledWith(
      1,
      call.calleeUserId,
      "server:call.offer",
      expect.objectContaining({ fromUserId: call.callerUserId })
    );
  });
});

function callRecord() {
  return {
    id: "call_1",
    conversationId: "con_1",
    callerUserId: "usr_1",
    calleeUserId: "usr_2",
    state: CallState.ringing,
    mediaMode: CallMediaMode.video,
    nonce: "nonce_1",
    createdAt: new Date("2026-05-11T00:00:00.000Z"),
    acceptedAt: null,
    rejectedAt: null,
    endedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    endedReason: null
  };
}

function configService(): ConfigService<TaredEnv, true> {
  return {
    get: (key: keyof TaredEnv) => {
      if (key === "WEBRTC_STUN_URLS") {
        return undefined;
      }

      return undefined;
    }
  } as unknown as ConfigService<TaredEnv, true>;
}

function makeSocket(userId: string) {
  return {
    data: {
      principal: {
        userId,
        sessionId: "ses_1",
        deviceId: "dev_1",
        token: "token"
      } satisfies AuthenticatedPrincipal
    },
    emit: jest.fn()
  };
}
