import { ForbiddenException, Injectable } from "@nestjs/common";
import { EncryptionMode, MediaKind, MessageKind, Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { ConversationsService } from "../conversations/conversations.service";
import { MediaService } from "../media/media.service";
import { RealtimeService } from "../realtime/realtime.service";

export interface SendMessageDto {
  clientMessageId: string;
  kind: MessageKind;
  body?: Record<string, unknown>;
  attachmentId?: string;
  encryption: {
    mode: EncryptionMode;
    version: number;
  };
}

interface MessageRecord {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderDeviceId: string | null;
  clientMessageId: string;
  kind: MessageKind;
  encryptionMode: EncryptionMode;
  encryptionVersion: number;
  plaintextBodyAlpha: Prisma.JsonValue | null;
  attachmentId: string | null;
  createdAt: Date;
  reactions: Array<{
    id: string;
    emojiKey: string;
    userId: string;
    createdAt: Date;
  }>;
}

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: ConversationsService,
    private readonly mediaService: MediaService,
    private readonly realtimeService: RealtimeService
  ) {}

  async sendMessage(conversationId: string, userId: string, deviceId: string, dto: SendMessageDto) {
    await this.conversationsService.assertParticipant(conversationId, userId);
    const normalized = normalizeMessage(dto);
    await this.assertAttachment(conversationId, userId, normalized);

    const existing = await this.prisma.message.findUnique({
      where: {
        senderUserId_clientMessageId: {
          senderUserId: userId,
          clientMessageId: normalized.clientMessageId
        }
      },
      include: { reactions: true }
    });

    if (existing !== null) {
      return { message: toMessageEnvelope(existing) };
    }

    const participantUserIds = await this.conversationsService.getParticipantUserIds(conversationId);
    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId,
          senderUserId: userId,
          senderDeviceId: deviceId,
          clientMessageId: normalized.clientMessageId,
          kind: normalized.kind,
          encryptionMode: normalized.encryption.mode,
          encryptionVersion: normalized.encryption.version,
          plaintextBodyAlpha: normalized.body as Prisma.InputJsonValue,
          attachmentId: normalized.attachmentId ?? null
        },
        include: { reactions: true }
      });

      await tx.messageRecipientState.createMany({
        data: participantUserIds.map((participantUserId) => ({
          messageId: created.id,
          userId: participantUserId,
          deliveredAt: participantUserId === userId ? new Date() : null
        })),
        skipDuplicates: true
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { lastMessageId: created.id }
      });

      return created;
    });

    const envelope = toMessageEnvelope(message);
    this.realtimeService.emitMessageCreated(conversationId, envelope);

    return { message: envelope };
  }

  async listMessages(conversationId: string, userId: string, before?: string, limit?: string) {
    await this.conversationsService.assertParticipant(conversationId, userId);
    const pageSize = clampLimit(limit);
    const beforeDate = parseBefore(before);
    const messages = await this.prisma.message.findMany({
      where: {
        conversationId,
        deletedAt: null,
        ...(beforeDate === null ? {} : { createdAt: { lt: beforeDate } })
      },
      include: { reactions: true },
      orderBy: { createdAt: "desc" },
      take: pageSize
    });

    return {
      messages: messages.map(toMessageEnvelope).reverse(),
      page: {
        limit: pageSize,
        hasMore: messages.length === pageSize
      }
    };
  }

  async addReaction(messageId: string, userId: string, dto: AddReactionDto) {
    const message = await this.findMessageForReaction(messageId);
    await this.conversationsService.assertParticipant(message.conversationId, userId);
    const emojiKey = normalizeEmoji(dto.emoji);
    const reaction = await this.prisma.reaction.upsert({
      where: {
        messageId_userId_emojiKey: {
          messageId,
          userId,
          emojiKey
        }
      },
      update: {},
      create: {
        messageId,
        userId,
        emojiKey
      }
    });
    const payload = toReactionSummary(reaction);
    this.realtimeService.emitReactionAdded(message.conversationId, messageId, payload);

    return { reaction: payload };
  }

  async removeReaction(messageId: string, reactionId: string, userId: string) {
    const reaction = await this.prisma.reaction.findUnique({
      where: { id: reactionId },
      include: { message: true }
    });

    if (reaction === null || reaction.messageId !== messageId || reaction.userId !== userId) {
      throw new ForbiddenException("Reaction access denied");
    }

    await this.conversationsService.assertParticipant(reaction.message.conversationId, userId);
    await this.prisma.reaction.delete({ where: { id: reactionId } });
    this.realtimeService.emitReactionRemoved(reaction.message.conversationId, messageId, reactionId, userId);

    return { ok: true };
  }

  private async assertAttachment(
    conversationId: string,
    userId: string,
    normalized: Required<Omit<SendMessageDto, "attachmentId" | "body">> & { attachmentId?: string; body?: Record<string, unknown> }
  ): Promise<void> {
    if (normalized.kind === MessageKind.text) {
      return;
    }

    if (normalized.attachmentId === undefined) {
      throw new ForbiddenException("Attachment id is required");
    }

    const mediaKind = normalized.kind === MessageKind.voice ? MediaKind.voice : MediaKind.gif;
    await this.mediaService.assertMessageAttachmentUsable(userId, conversationId, normalized.attachmentId, mediaKind);
  }

  private async findMessageForReaction(messageId: string) {
    const message = await this.prisma.message.findUnique({ where: { id: messageId } });

    if (message === null || message.deletedAt !== null) {
      throw new ForbiddenException("Message not found");
    }

    return message;
  }
}

export interface AddReactionDto {
  emoji: string;
}

export function toMessageEnvelope(message: MessageRecord) {
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderUserId: message.senderUserId,
    senderDeviceId: message.senderDeviceId,
    clientMessageId: message.clientMessageId,
    kind: message.kind,
    body: message.plaintextBodyAlpha,
    attachment: message.attachmentId === null ? null : { id: message.attachmentId },
    encryption: {
      mode: message.encryptionMode,
      version: message.encryptionVersion
    },
    createdAt: message.createdAt.toISOString(),
    reactions: message.reactions.map((reaction) => ({
      id: reaction.id,
      emoji: reaction.emojiKey,
      userId: reaction.userId,
      createdAt: reaction.createdAt.toISOString()
    }))
  };
}

function normalizeMessage(dto: SendMessageDto): Required<Omit<SendMessageDto, "attachmentId">> & { attachmentId?: string } {
  if (typeof dto.clientMessageId !== "string" || dto.clientMessageId.trim().length === 0) {
    throw new ForbiddenException("clientMessageId is required");
  }

  if (dto.encryption?.mode !== "alpha_plaintext" || dto.encryption.version !== 0) {
    throw new ForbiddenException("Alpha messages require alpha_plaintext envelope metadata");
  }

  if (dto.kind === MessageKind.text && (typeof dto.body?.text !== "string" || dto.body.text.trim().length === 0)) {
    throw new ForbiddenException("Text body is required");
  }

  if (dto.kind !== MessageKind.text && dto.kind !== MessageKind.voice && dto.kind !== MessageKind.gif) {
    throw new ForbiddenException("Unsupported Day-3 message kind");
  }

  return {
    clientMessageId: dto.clientMessageId.trim(),
    kind: dto.kind,
    body: dto.kind === MessageKind.text ? { text: String(dto.body?.text).trim() } : {},
    encryption: {
      mode: EncryptionMode.alpha_plaintext,
      version: 0
    },
    ...(dto.attachmentId === undefined ? {} : { attachmentId: dto.attachmentId })
  };
}

function normalizeEmoji(emoji: string): string {
  const allowed = new Set(["heart", "laugh", "wow", "sad", "fire", "thumbs_up"]);

  if (!allowed.has(emoji)) {
    throw new ForbiddenException("Unsupported reaction emoji");
  }

  return emoji;
}

function toReactionSummary(reaction: { id: string; emojiKey: string; userId: string; createdAt: Date }) {
  return {
    id: reaction.id,
    emoji: reaction.emojiKey,
    userId: reaction.userId,
    createdAt: reaction.createdAt.toISOString()
  };
}

function clampLimit(limit?: string): number {
  const parsed = Number(limit ?? 50);

  if (!Number.isInteger(parsed)) {
    return 50;
  }

  return Math.min(Math.max(parsed, 1), 100);
}

function parseBefore(before?: string): Date | null {
  if (before === undefined || before.length === 0) {
    return null;
  }

  const parsed = new Date(before);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}
