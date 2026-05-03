import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateChatDto } from './dto/create-chat.dto';

type EncryptedMemberKey = {
  userId: string;
  encryptedChatKey: string;
};

type CreateChatPayload = CreateChatDto & {
  encryptedMemberKeys?: EncryptedMemberKey[];
};

@Injectable()
export class ChatsService {
  constructor(private readonly prisma: PrismaService) {}

  private chatInclude() {
    return {
      members: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              phoneNumber: true,
              avatarUrl: true,
              publicIdentityKey: true,
              createdAt: true,
            },
          },
        },
      },
    };
  }

  async create(dto: CreateChatPayload, currentUserId: string) {
    if (!dto.name?.trim()) {
      throw new BadRequestException('Chat name is required.');
    }

    const memberIds = Array.from(
      new Set([...(dto.members ?? []), currentUserId]),
    );

    if (memberIds.length < 2) {
      throw new BadRequestException('At least two chat members are required.');
    }

    if (!dto.isGroup && memberIds.length !== 2) {
      throw new BadRequestException(
        'Direct chats must have exactly 2 members.',
      );
    }

    const users = await this.prisma.user.findMany({
      where: {
        id: {
          in: memberIds,
        },
      },
      select: {
        id: true,
        publicIdentityKey: true,
      },
    });

    if (users.length !== memberIds.length) {
      throw new BadRequestException(
        'One or more selected users were not found.',
      );
    }

    for (const selectedUser of users) {
      if (!selectedUser.publicIdentityKey) {
        throw new BadRequestException(
          'Every selected user must have an encryption identity key.',
        );
      }
    }

    const encryptedKeyMap = new Map<string, string>();

    for (const item of dto.encryptedMemberKeys ?? []) {
      encryptedKeyMap.set(item.userId, item.encryptedChatKey);
    }

    for (const memberId of memberIds) {
      if (!encryptedKeyMap.get(memberId)) {
        throw new BadRequestException(
          'Encrypted chat key is required for every member.',
        );
      }
    }

    if (!dto.isGroup) {
      const directChats = await this.prisma.chat.findMany({
        where: {
          isGroup: false,
          members: {
            some: {
              userId: currentUserId,
            },
          },
        },
        include: this.chatInclude(),
      });

      const existingDirectChat = directChats.find((chat) => {
        const existingMemberIds = chat.members
          .map((member) => member.userId)
          .sort();

        const nextMemberIds = [...memberIds].sort();

        return (
          existingMemberIds.length === nextMemberIds.length &&
          existingMemberIds.every(
            (memberId, index) => memberId === nextMemberIds[index],
          )
        );
      });

      if (existingDirectChat) {
        return existingDirectChat;
      }
    }

    return this.prisma.chat.create({
      data: {
        name: dto.name.trim(),
        isGroup: dto.isGroup ?? false,
        members: {
          create: memberIds.map((userId) => ({
            userId,
            encryptedChatKey: encryptedKeyMap.get(userId) ?? null,
          })),
        },
      },
      include: this.chatInclude(),
    });
  }

  async findAllForUser(currentUserId: string) {
    return this.prisma.chat.findMany({
      where: {
        members: {
          some: {
            userId: currentUserId,
          },
        },
      },
      orderBy: {
        lastMessageAt: 'desc',
      },
      include: this.chatInclude(),
    });
  }

  async findOneForUser(chatId: string, currentUserId: string) {
    const chat = await this.prisma.chat.findFirst({
      where: {
        id: chatId,
        members: {
          some: {
            userId: currentUserId,
          },
        },
      },
      include: this.chatInclude(),
    });

    if (!chat) {
      throw new NotFoundException('Chat not found.');
    }

    return chat;
  }

  async assertUserIsChatMember(chatId: string, userId: string) {
    const membership = await this.prisma.chatMember.findUnique({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this chat.');
    }

    return membership;
  }

  async updateLastMessage(chatId: string, lastMessage: string) {
    return this.prisma.chat.update({
      where: {
        id: chatId,
      },
      data: {
        lastMessage,
        lastMessageAt: new Date(),
      },
    });
  }

  async updateMemberEncryptedChatKey(
    chatId: string,
    userId: string,
    encryptedChatKey: string,
  ) {
    return this.prisma.chatMember.update({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
      data: {
        encryptedChatKey,
      },
    });
  }
}
