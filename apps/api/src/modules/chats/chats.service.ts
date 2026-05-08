import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ProfilePhotoPrivacyService,
  ProfilePhotoPrivacyUser,
} from '../users/profile-photo-privacy.service';
import { CreateChatDto } from './dto/create-chat.dto';

type ChatWithMemberUsers = {
  members: Array<{
    user: ProfilePhotoPrivacyUser;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
};

@Injectable()
export class ChatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profilePhotoPrivacy: ProfilePhotoPrivacyService,
  ) {}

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
              createdAt: true,
              settings: {
                select: {
                  profilePhotoPrivacy: true,
                },
              },
            },
          },
        },
      },
    };
  }

  private async filterChatAvatarsForViewer<T extends ChatWithMemberUsers>(
    chat: T,
    viewerUserId: string,
  ): Promise<T> {
    const users = chat.members.map((member) => member.user);
    const filteredUsers = await this.profilePhotoPrivacy.filterUsersForViewer(
      viewerUserId,
      users,
    );
    const usersById = new Map(filteredUsers.map((user) => [user.id, user]));

    return {
      ...chat,
      members: chat.members.map((member) => ({
        ...member,
        user: usersById.get(member.user.id) ?? member.user,
      })),
    } as T;
  }

  private async filterChatsAvatarsForViewer<T extends ChatWithMemberUsers>(
    chats: T[],
    viewerUserId: string,
  ): Promise<T[]> {
    const usersById = new Map<string, ProfilePhotoPrivacyUser>();

    for (const chat of chats) {
      for (const member of chat.members) {
        usersById.set(member.user.id, member.user);
      }
    }

    const filteredUsers = await this.profilePhotoPrivacy.filterUsersForViewer(
      viewerUserId,
      [...usersById.values()],
    );
    const filteredUsersById = new Map(
      filteredUsers.map((user) => [user.id, user]),
    );

    return chats.map(
      (chat) =>
        ({
          ...chat,
          members: chat.members.map((member) => ({
            ...member,
            user: filteredUsersById.get(member.user.id) ?? member.user,
          })),
        }) as T,
    );
  }

  async create(dto: CreateChatDto, currentUserId: string) {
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
      },
    });

    if (users.length !== memberIds.length) {
      throw new BadRequestException(
        'One or more selected users were not found.',
      );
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
        return this.filterChatAvatarsForViewer(
          existingDirectChat,
          currentUserId,
        );
      }
    }

    const chat = await this.prisma.chat.create({
      data: {
        name: dto.name.trim(),
        isGroup: dto.isGroup ?? false,
        members: {
          create: memberIds.map((userId) => ({
            userId,
          })),
        },
      },
      include: this.chatInclude(),
    });

    return this.filterChatAvatarsForViewer(chat, currentUserId);
  }

  async findAllForUser(currentUserId: string) {
    const chats = await this.prisma.chat.findMany({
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

    return this.filterChatsAvatarsForViewer(chats, currentUserId);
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

    return this.filterChatAvatarsForViewer(chat, currentUserId);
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
}
