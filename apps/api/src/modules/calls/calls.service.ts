import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

type CallType = 'voice' | 'video';
type ActiveCallStatus = 'ringing' | 'accepted';

type CreateCallSessionInput = {
  callId?: string;
  chatId?: string;
  receiverId?: string;
  callerId: string;
  callType?: CallType;
};

type CallSessionRecord = {
  id: string;
  callId: string;
  chatId: string;
  callerId: string;
  receiverId: string;
  callType: string;
  status: string;
  startedAt: Date | null;
  endedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

type CallSessionDelegate = {
  upsert(args: unknown): Promise<CallSessionRecord>;
  findUnique(args: unknown): Promise<CallSessionRecord | null>;
  update(args: unknown): Promise<CallSessionRecord>;
};

type PrismaWithCallSession = PrismaService & {
  callSession: CallSessionDelegate;
};

const ACTIVE_CALL_STATUSES: ActiveCallStatus[] = ['ringing', 'accepted'];

@Injectable()
export class CallsService {
  constructor(private readonly prisma: PrismaService) {}

  private get callSessions() {
    return (this.prisma as PrismaWithCallSession).callSession;
  }

  private getExpiresAt() {
    return new Date(Date.now() + 60 * 1000);
  }

  private async getChatMembers(chatId: string) {
    return this.prisma.chatMember.findMany({
      where: {
        chatId,
      },
      select: {
        userId: true,
      },
    });
  }

  private async resolveReceiverId(input: {
    chatId: string;
    callerId: string;
    requestedReceiverId?: string;
  }) {
    const requestedReceiverId = input.requestedReceiverId?.trim();
    const members = await this.getChatMembers(input.chatId);
    const memberIds = members.map((member) => member.userId);

    if (!memberIds.includes(input.callerId)) {
      throw new ForbiddenException('You are not a member of this chat.');
    }

    const otherMemberIds = memberIds.filter(
      (userId) => userId !== input.callerId,
    );

    if (requestedReceiverId && requestedReceiverId !== input.callerId) {
      if (!memberIds.includes(requestedReceiverId)) {
        throw new ForbiddenException('Receiver is not a member of this chat.');
      }

      return requestedReceiverId;
    }

    if (otherMemberIds.length === 1) {
      return otherMemberIds[0];
    }

    if (otherMemberIds.length > 1) {
      throw new BadRequestException(
        'Receiver ID is required for chats with more than two members.',
      );
    }

    throw new BadRequestException('Cannot call yourself.');
  }

  async createSession(input: CreateCallSessionInput) {
    const callId = input.callId?.trim();
    const chatId = input.chatId?.trim();

    if (!callId) {
      throw new BadRequestException('Call ID is required.');
    }

    if (!chatId) {
      throw new BadRequestException('Chat ID is required.');
    }

    if (input.callType !== 'voice' && input.callType !== 'video') {
      throw new BadRequestException('Call type must be voice or video.');
    }

    const receiverId = await this.resolveReceiverId({
      chatId,
      callerId: input.callerId,
      requestedReceiverId: input.receiverId,
    });

    const expiresAt = this.getExpiresAt();

    return this.callSessions.upsert({
      where: {
        callId,
      },
      update: {
        chatId,
        callerId: input.callerId,
        receiverId,
        callType: input.callType,
        status: 'ringing',
        expiresAt,
        endedAt: null,
        startedAt: null,
      },
      create: {
        callId,
        chatId,
        callerId: input.callerId,
        receiverId,
        callType: input.callType,
        status: 'ringing',
        expiresAt,
      },
    });
  }

  async findSessionForUser(callId: string, currentUserId: string) {
    const session = await this.callSessions.findUnique({
      where: {
        callId,
      },
    });

    if (!session) {
      throw new NotFoundException('Call session not found.');
    }

    if (
      session.callerId !== currentUserId &&
      session.receiverId !== currentUserId
    ) {
      throw new ForbiddenException('You are not a participant in this call.');
    }

    if (session.status === 'ringing' && session.expiresAt < new Date()) {
      return this.callSessions.update({
        where: {
          callId,
        },
        data: {
          status: 'expired',
          endedAt: new Date(),
        },
      });
    }

    return session;
  }

  async acceptSession(callId: string, currentUserId: string) {
    const session = await this.findSessionForUser(callId, currentUserId);

    if (session.receiverId !== currentUserId) {
      throw new ForbiddenException('Only the receiver can accept this call.');
    }

    if (session.status !== 'ringing') {
      throw new BadRequestException('Call is no longer ringing.');
    }

    return this.callSessions.update({
      where: {
        callId,
      },
      data: {
        status: 'accepted',
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
  }

  async rejectSession(callId: string, currentUserId: string) {
    const session = await this.findSessionForUser(callId, currentUserId);

    if (!ACTIVE_CALL_STATUSES.includes(session.status as ActiveCallStatus)) {
      return session;
    }

    return this.callSessions.update({
      where: {
        callId,
      },
      data: {
        status: 'rejected',
        endedAt: new Date(),
      },
    });
  }

  async endSession(callId: string, currentUserId: string) {
    const session = await this.findSessionForUser(callId, currentUserId);

    if (!ACTIVE_CALL_STATUSES.includes(session.status as ActiveCallStatus)) {
      return session;
    }

    const nextStatus = session.status === 'ringing' ? 'cancelled' : 'ended';

    return this.callSessions.update({
      where: {
        callId,
      },
      data: {
        status: nextStatus,
        endedAt: new Date(),
      },
    });
  }
}
