import { Injectable } from "@nestjs/common";
import { Server } from "socket.io";

@Injectable()
export class RealtimeService {
  private server: Server | null = null;

  bindServer(server: Server): void {
    this.server = server;
  }

  emitMessageCreated(conversationId: string, message: unknown): void {
    this.server?.to(conversationRoom(conversationId)).emit("server:message.created", {
      conversationId,
      message
    });
  }

  emitTypingUpdated(conversationId: string, userId: string, isTyping: boolean): void {
    this.server?.to(conversationRoom(conversationId)).emit("server:typing.updated", {
      conversationId,
      userId,
      isTyping
    });
  }

  emitReactionAdded(conversationId: string, messageId: string, reaction: unknown): void {
    this.server?.to(conversationRoom(conversationId)).emit("server:message.reaction_added", {
      conversationId,
      messageId,
      reaction
    });
  }

  emitReactionRemoved(conversationId: string, messageId: string, reactionId: string, userId: string): void {
    this.server?.to(conversationRoom(conversationId)).emit("server:message.reaction_removed", {
      conversationId,
      messageId,
      reactionId,
      userId
    });
  }

  emitStoryCreated(story: unknown): void {
    this.server?.emit("server:story.created", { story });
  }

  emitStoryDeleted(storyId: string, userId: string): void {
    this.server?.emit("server:story.deleted", { storyId, userId });
  }

  emitCallRinging(targetUserId: string, call: unknown): void {
    this.server?.to(userRoom(targetUserId)).emit("server:call.ringing", { call });
  }

  emitCallAccepted(targetUserId: string, callId: string, acceptedByUserId: string): void {
    this.server?.to(userRoom(targetUserId)).emit("server:call.accepted", {
      callId,
      acceptedByUserId,
      state: "accepted"
    });
  }

  emitCallRejected(targetUserId: string, callId: string, rejectedByUserId: string, reason: string): void {
    this.server?.to(userRoom(targetUserId)).emit("server:call.rejected", {
      callId,
      rejectedByUserId,
      reason
    });
  }

  emitCallEnded(targetUserId: string, callId: string, endedByUserId: string, reason: string): void {
    this.server?.to(userRoom(targetUserId)).emit("server:call.ended", {
      callId,
      endedByUserId,
      reason
    });
  }

  emitCallSignal(targetUserId: string, eventName: string, payload: unknown): void {
    this.server?.to(userRoom(targetUserId)).emit(eventName, payload);
  }
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}

export function conversationRoom(conversationId: string): string {
  return `conversation:${conversationId}`;
}
