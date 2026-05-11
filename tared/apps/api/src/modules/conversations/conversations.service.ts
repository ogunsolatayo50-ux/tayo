import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ConversationType } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

export interface CreateDirectConversationDto {
  participantUserId: string;
}

interface ParticipantRecord {
  userId: string;
  leftAt: Date | null;
  user: {
    displayName: string;
  };
}

interface ConversationRecord {
  id: string;
  type: ConversationType;
  createdAt: Date;
  updatedAt: Date;
  participants: ParticipantRecord[];
  messages?: Array<{
    id: string;
    conversationId: string;
    senderUserId: string;
    senderDeviceId: string | null;
    clientMessageId: string;
    kind: string;
    encryptionMode: string;
    encryptionVersion: number;
    plaintextBodyAlpha: unknown;
    attachmentId: string | null;
    createdAt: Date;
  }>;
}

@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrGetDirectConversation(userId: string, dto: CreateDirectConversationDto) {
    const participantUserId = assertUserId(dto.participantUserId);

    if (participantUserId === userId) {
      throw new ForbiddenException("Direct conversations require another participant");
    }

    const otherUser = await this.prisma.user.findUnique({ where: { id: participantUserId } });

    if (otherUser === null) {
      throw new NotFoundException("Participant not found");
    }

    const directPairKey = makeDirectPairKey(userId, participantUserId);
    const existing = await this.prisma.conversation.findUnique({
      where: { directPairKey },
      include: conversationInclude()
    });

    if (existing !== null) {
      return { conversation: toConversationSummary(existing) };
    }

    const conversation = await this.prisma.conversation.create({
      data: {
        type: ConversationType.direct,
        directPairKey,
        participants: {
          create: [
            { userId },
            { userId: participantUserId }
          ]
        }
      },
      include: conversationInclude()
    });

    return { conversation: toConversationSummary(conversation) };
  }

  async listUserConversations(userId: string) {
    const memberships = await this.prisma.conversationParticipant.findMany({
      where: { userId, leftAt: null },
      include: {
        conversation: {
          include: {
            participants: {
              where: { leftAt: null },
              include: { user: { select: { displayName: true } } }
            },
            messages: {
              where: { deletedAt: null },
              orderBy: { createdAt: "desc" },
              take: 1
            }
          }
        }
      },
      orderBy: { joinedAt: "desc" }
    });

    return {
      conversations: memberships.map((membership) => toConversationSummary(membership.conversation))
    };
  }

  async getConversationForUser(conversationId: string, userId: string) {
    await this.assertParticipant(conversationId, userId);
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: conversationInclude()
    });

    if (conversation === null) {
      throw new NotFoundException("Conversation not found");
    }

    return { conversation: toConversationSummary(conversation) };
  }

  async assertParticipant(conversationId: string, userId: string): Promise<void> {
    const membership = await this.prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId
        }
      }
    });

    if (membership === null || membership.leftAt !== null) {
      throw new ForbiddenException("Not a conversation participant");
    }
  }

  async getParticipantUserIds(conversationId: string): Promise<string[]> {
    const participants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId, leftAt: null },
      select: { userId: true }
    });

    return participants.map((participant) => participant.userId);
  }
}

export function makeDirectPairKey(leftUserId: string, rightUserId: string): string {
  return [leftUserId, rightUserId].sort().join(":");
}

function conversationInclude() {
  return {
    participants: {
      where: { leftAt: null },
      include: {
        user: {
          select: {
            displayName: true
          }
        }
      }
    }
  } as const;
}

function toConversationSummary(conversation: ConversationRecord) {
  const lastMessage = conversation.messages?.[0];

  return {
    id: conversation.id,
    type: conversation.type,
    participants: conversation.participants.map((participant) => ({
      userId: participant.userId,
      displayName: participant.user.displayName
    })),
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
    lastMessage: lastMessage
      ? {
          id: lastMessage.id,
          conversationId: lastMessage.conversationId,
          senderUserId: lastMessage.senderUserId,
          senderDeviceId: lastMessage.senderDeviceId,
          clientMessageId: lastMessage.clientMessageId,
          kind: lastMessage.kind,
          body: lastMessage.plaintextBodyAlpha,
          attachment: lastMessage.attachmentId === null ? null : { id: lastMessage.attachmentId },
          encryption: {
            mode: lastMessage.encryptionMode,
            version: lastMessage.encryptionVersion
          },
          createdAt: lastMessage.createdAt.toISOString(),
          reactions: []
        }
      : null
  };
}

function assertUserId(userId: string): string {
  if (typeof userId !== "string" || userId.trim().length === 0) {
    throw new ForbiddenException("participantUserId is required");
  }

  return userId.trim();
}
