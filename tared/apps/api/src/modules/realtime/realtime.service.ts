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
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}

export function conversationRoom(conversationId: string): string {
  return `conversation:${conversationId}`;
}
