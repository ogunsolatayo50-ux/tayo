import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ChatsService } from '../chats/chats.service';
import {
  MediaStorageService,
  UploadedMediaFile,
} from '../media/media-storage.service';
import {
  ProfilePhotoPrivacyService,
  ProfilePhotoPrivacyUser,
} from '../users/profile-photo-privacy.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesGateway } from './gateway/messages.gateway';

type CreateMessagePayload = CreateMessageDto & {
  sender: string;
  senderId: string;
};

type MessageWithReactionUsers = {
  reactions?: Array<{
    user?: ProfilePhotoPrivacyUser | null;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
};

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chatsService: ChatsService,
    private readonly messagesGateway: MessagesGateway,
    private readonly mediaStorageService: MediaStorageService,
    private readonly profilePhotoPrivacy: ProfilePhotoPrivacyService,
  ) {}

  private messageInclude() {
    return {
      reactions: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
              settings: {
                select: {
                  profilePhotoPrivacy: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'asc' as const,
        },
      },
      receipts: {
        select: {
          id: true,
          userId: true,
          deliveredAt: true,
          readAt: true,
        },
      },
      savedBy: {
        select: {
          userId: true,
          createdAt: true,
        },
      },
    };
  }

  private getLastMessageLabelForStoredFile(data: {
    messageType: string;
    fileName: string;
  }) {
    if (data.messageType === 'image') {
      return '📷 Image';
    }

    if (data.messageType === 'video') {
      return '🎥 Video';
    }

    if (data.messageType === 'audio') {
      return '🎤 Voice message';
    }

    return `📎 ${data.fileName}`;
  }

  private async createMessageReceipts(data: {
    chatId: string;
    messageId: string;
    senderId: string;
  }) {
    const now = new Date();

    const chatMembers = await this.prisma.chatMember.findMany({
      where: {
        chatId: data.chatId,
      },
      select: {
        userId: true,
      },
    });

    if (chatMembers.length === 0) {
      return;
    }

    await this.prisma.messageReceipt.createMany({
      data: chatMembers.map((member) => ({
        messageId: data.messageId,
        userId: member.userId,
        deliveredAt: member.userId === data.senderId ? now : null,
        readAt: member.userId === data.senderId ? now : null,
      })),
      skipDuplicates: true,
    });
  }

  private async getMessageWithRelations(messageId: string) {
    return this.prisma.message.findUnique({
      where: {
        id: messageId,
      },
      include: this.messageInclude(),
    });
  }

  private async filterMessageReactionAvatarsForViewer<
    T extends MessageWithReactionUsers | null,
  >(viewerUserId: string, message: T): Promise<T> {
    if (!message?.reactions?.length) {
      return message;
    }

    const reactionUsers = message.reactions
      .map((reaction) => reaction.user)
      .filter((user): user is ProfilePhotoPrivacyUser => Boolean(user));

    const filteredUsers = await this.profilePhotoPrivacy.filterUsersForViewer(
      viewerUserId,
      reactionUsers,
    );
    const usersById = new Map(filteredUsers.map((user) => [user.id, user]));

    return {
      ...message,
      reactions: message.reactions.map((reaction) => ({
        ...reaction,
        user: reaction.user
          ? (usersById.get(reaction.user.id) ?? reaction.user)
          : reaction.user,
      })),
    } as T;
  }

  private async filterMessagesReactionAvatarsForViewer<
    T extends MessageWithReactionUsers,
  >(viewerUserId: string, messages: T[]): Promise<T[]> {
    const reactionUsersById = new Map<string, ProfilePhotoPrivacyUser>();

    for (const message of messages) {
      for (const reaction of message.reactions ?? []) {
        if (reaction.user) {
          reactionUsersById.set(reaction.user.id, reaction.user);
        }
      }
    }

    const filteredUsers = await this.profilePhotoPrivacy.filterUsersForViewer(
      viewerUserId,
      [...reactionUsersById.values()],
    );
    const filteredUsersById = new Map(
      filteredUsers.map((user) => [user.id, user]),
    );

    return messages.map(
      (message) =>
        ({
          ...message,
          reactions: message.reactions?.map((reaction) => ({
            ...reaction,
            user: reaction.user
              ? (filteredUsersById.get(reaction.user.id) ?? reaction.user)
              : reaction.user,
          })),
        }) as T,
    );
  }

  private stripReactionAvatarsForBroadcast<T extends MessageWithReactionUsers>(
    message: T | null,
  ) {
    if (!message?.reactions?.length) {
      return message;
    }

    return {
      ...message,
      reactions: message.reactions.map((reaction) => ({
        ...reaction,
        user: reaction.user
          ? {
              id: reaction.user.id,
              fullName: reaction.user.fullName,
              avatarUrl: null,
            }
          : reaction.user,
      })),
    };
  }

  private async getChatMemberUserIds(chatId: string) {
    const members = await this.prisma.chatMember.findMany({
      where: {
        chatId,
      },
      select: {
        userId: true,
      },
    });

    return members.map((member) => member.userId);
  }

  private async emitMessagesSeenForViewers(
    chatId: string,
    messages: MessageWithReactionUsers[],
  ) {
    const memberUserIds = await this.getChatMemberUserIds(chatId);

    await Promise.all(
      memberUserIds.map(async (userId) => {
        const safeMessages = await this.filterMessagesReactionAvatarsForViewer(
          userId,
          messages,
        );

        this.messagesGateway.emitMessagesSeenToUser(userId, safeMessages);
      }),
    );
  }

  private async emitMessageUpdatedForViewers(
    chatId: string,
    message: MessageWithReactionUsers | null,
  ) {
    if (!message) {
      return;
    }

    const memberUserIds = await this.getChatMemberUserIds(chatId);

    await Promise.all(
      memberUserIds.map(async (userId) => {
        const safeMessage = await this.filterMessageReactionAvatarsForViewer(
          userId,
          message,
        );

        this.messagesGateway.emitMessageUpdatedToUser(userId, safeMessage);
      }),
    );
  }

  private async emitMessageReactionsUpdatedForViewers(
    chatId: string,
    message: MessageWithReactionUsers | null,
  ) {
    if (!message) {
      return;
    }

    const memberUserIds = await this.getChatMemberUserIds(chatId);

    await Promise.all(
      memberUserIds.map(async (userId) => {
        const safeMessage = await this.filterMessageReactionAvatarsForViewer(
          userId,
          message,
        );

        this.messagesGateway.emitMessageReactionsUpdatedToUser(
          userId,
          safeMessage,
        );
      }),
    );
  }

  async create(dto: CreateMessagePayload) {
    if (!dto.chatId) {
      throw new BadRequestException('Chat ID is required.');
    }

    if (!dto.sender?.trim()) {
      throw new BadRequestException('Sender is required.');
    }

    if (!dto.senderId?.trim()) {
      throw new BadRequestException('Sender ID is required.');
    }

    if (!dto.content?.trim()) {
      throw new BadRequestException('Message content is required.');
    }

    const messageType = dto.type === 'call' ? 'call' : 'text';

    await this.chatsService.assertUserIsChatMember(dto.chatId, dto.senderId);

    const createdMessage = await this.prisma.message.create({
      data: {
        chatId: dto.chatId,
        senderId: dto.senderId,
        sender: dto.sender,
        content: dto.content.trim(),
        type: messageType,
      },
    });

    await this.createMessageReceipts({
      chatId: dto.chatId,
      messageId: createdMessage.id,
      senderId: dto.senderId,
    });

    const message = await this.getMessageWithRelations(createdMessage.id);
    const safeMessageForSender =
      await this.filterMessageReactionAvatarsForViewer(dto.senderId, message);

    await this.chatsService.updateLastMessage(
      dto.chatId,
      messageType === 'call' ? dto.content.trim() : 'New message',
    );
    this.messagesGateway.emitNewMessage(
      dto.chatId,
      this.stripReactionAvatarsForBroadcast(message),
    );

    return safeMessageForSender;
  }

  async createFileMessage(data: {
    chatId: string;
    sender: string;
    senderId: string;
    file: UploadedMediaFile;
  }) {
    if (!data.chatId) {
      throw new BadRequestException('Chat ID is required.');
    }

    if (!data.sender?.trim()) {
      throw new BadRequestException('Sender is required.');
    }

    if (!data.senderId?.trim()) {
      throw new BadRequestException('Sender ID is required.');
    }

    if (!data.file) {
      throw new BadRequestException('File is required.');
    }

    await this.chatsService.assertUserIsChatMember(data.chatId, data.senderId);

    const storedFile = await this.mediaStorageService.storeMessageFile(
      data.file,
    );

    let createdMessage;

    try {
      createdMessage = await this.prisma.message.create({
        data: {
          chatId: data.chatId,
          senderId: data.senderId,
          sender: data.sender,
          content: storedFile.url,
          fileName: storedFile.fileName,
          type: storedFile.messageType,
          mediaStorageKey: storedFile.storageKey,
          mediaMimeType: storedFile.mimeType,
          mediaSize: storedFile.size,
        },
      });
    } catch (error) {
      try {
        await this.mediaStorageService.deleteMessageFileBestEffort(
          storedFile.storageKey,
        );
      } catch (cleanupError) {
        console.error(
          'Could not clean up orphaned message media:',
          cleanupError,
        );
      }

      throw error;
    }

    await this.createMessageReceipts({
      chatId: data.chatId,
      messageId: createdMessage.id,
      senderId: data.senderId,
    });

    const message = await this.getMessageWithRelations(createdMessage.id);
    const safeMessageForSender =
      await this.filterMessageReactionAvatarsForViewer(data.senderId, message);

    await this.chatsService.updateLastMessage(
      data.chatId,
      this.getLastMessageLabelForStoredFile({
        messageType: storedFile.messageType,
        fileName: storedFile.fileName,
      }),
    );

    this.messagesGateway.emitNewMessage(
      data.chatId,
      this.stripReactionAvatarsForBroadcast(message),
    );

    return safeMessageForSender;
  }

  async findByChatPaginated(data: {
    chatId: string;
    currentUserId: string;
    cursor?: string;
    limit?: number;
  }) {
    await this.chatsService.assertUserIsChatMember(
      data.chatId,
      data.currentUserId,
    );

    const safeLimit = Number.isFinite(data.limit) ? data.limit : 30;
    const take = Math.min(Math.max(safeLimit ?? 30, 1), 50);

    const messages = await this.prisma.message.findMany({
      where: {
        chatId: data.chatId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: take + 1,
      ...(data.cursor
        ? {
            cursor: {
              id: data.cursor,
            },
            skip: 1,
          }
        : {}),
      include: this.messageInclude(),
    });

    const hasMore = messages.length > take;
    const pageItems = hasMore ? messages.slice(0, take) : messages;
    const orderedMessages = await this.filterMessagesReactionAvatarsForViewer(
      data.currentUserId,
      pageItems.reverse(),
    );

    return {
      messages: orderedMessages,
      nextCursor: hasMore ? pageItems[pageItems.length - 1]?.id : null,
      hasMore,
    };
  }

  async markChatMessagesAsSeen(
    chatId: string,
    currentUserId: string,
    currentUserFullName: string,
  ) {
    await this.chatsService.assertUserIsChatMember(chatId, currentUserId);

    const now = new Date();

    await this.prisma.message.updateMany({
      where: {
        chatId,
        sender: {
          not: currentUserFullName,
        },
        isSeen: false,
      },
      data: {
        isSeen: true,
      },
    });

    await this.prisma.messageReceipt.updateMany({
      where: {
        userId: currentUserId,
        readAt: null,
        message: {
          chatId,
          senderId: {
            not: currentUserId,
          },
        },
      },
      data: {
        readAt: now,
        deliveredAt: now,
      },
    });

    const updatedMessages = await this.prisma.message.findMany({
      where: {
        chatId,
      },
      orderBy: {
        createdAt: 'asc',
      },
      include: this.messageInclude(),
    });

    const receipts = await this.prisma.messageReceipt.findMany({
      where: {
        userId: currentUserId,
        message: {
          chatId,
        },
      },
      select: {
        id: true,
        messageId: true,
        userId: true,
        deliveredAt: true,
        readAt: true,
      },
    });

    const safeUpdatedMessages =
      await this.filterMessagesReactionAvatarsForViewer(
        currentUserId,
        updatedMessages,
      );

    await this.emitMessagesSeenForViewers(chatId, updatedMessages);
    this.messagesGateway.emitMessageReceiptsUpdated(chatId, receipts);

    return safeUpdatedMessages;
  }

  async findSavedMessages(currentUserId: string) {
    const savedMessages = await this.prisma.savedMessage.findMany({
      where: {
        userId: currentUserId,
        message: {
          isDeleted: false,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 200,
      include: {
        message: {
          include: {
            chat: {
              select: {
                id: true,
                name: true,
              },
            },
            ...this.messageInclude(),
          },
        },
      },
    });

    const messages = await this.filterMessagesReactionAvatarsForViewer(
      currentUserId,
      savedMessages.map((savedMessage) => ({
        ...savedMessage.message,
        chatName: savedMessage.message.chat.name,
        savedAt: savedMessage.createdAt,
      })),
    );

    return {
      messages,
    };
  }

  async saveMessage(data: { messageId: string; currentUserId: string }) {
    if (!data.messageId?.trim()) {
      throw new BadRequestException('Message ID is required.');
    }

    const message = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      select: {
        id: true,
        chatId: true,
        isDeleted: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    if (message.isDeleted) {
      throw new BadRequestException('Deleted messages cannot be saved.');
    }

    await this.chatsService.assertUserIsChatMember(
      message.chatId,
      data.currentUserId,
    );

    await this.prisma.savedMessage.upsert({
      where: {
        messageId_userId: {
          messageId: data.messageId,
          userId: data.currentUserId,
        },
      },
      update: {},
      create: {
        messageId: data.messageId,
        userId: data.currentUserId,
      },
    });

    return this.filterMessageReactionAvatarsForViewer(
      data.currentUserId,
      await this.getMessageWithRelations(data.messageId),
    );
  }

  async unsaveMessage(data: { messageId: string; currentUserId: string }) {
    if (!data.messageId?.trim()) {
      throw new BadRequestException('Message ID is required.');
    }

    const message = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      select: {
        id: true,
        chatId: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    await this.chatsService.assertUserIsChatMember(
      message.chatId,
      data.currentUserId,
    );

    await this.prisma.savedMessage.deleteMany({
      where: {
        messageId: data.messageId,
        userId: data.currentUserId,
      },
    });

    return this.filterMessageReactionAvatarsForViewer(
      data.currentUserId,
      await this.getMessageWithRelations(data.messageId),
    );
  }

  async editMessage(data: {
    messageId: string;
    content: string;
    currentUserId: string;
  }) {
    if (!data.messageId?.trim()) {
      throw new BadRequestException('Message ID is required.');
    }

    if (!data.content?.trim()) {
      throw new BadRequestException('Message content is required.');
    }

    const message = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      select: {
        id: true,
        chatId: true,
        senderId: true,
        type: true,
        isDeleted: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    await this.chatsService.assertUserIsChatMember(
      message.chatId,
      data.currentUserId,
    );

    if (message.senderId !== data.currentUserId) {
      throw new ForbiddenException('You can only edit your own messages.');
    }

    if (message.isDeleted) {
      throw new BadRequestException('Deleted messages cannot be edited.');
    }

    if (message.type !== 'text') {
      throw new BadRequestException('Only text messages can be edited.');
    }

    const updatedMessage = await this.prisma.message.update({
      where: {
        id: data.messageId,
      },
      data: {
        content: data.content,
        editedAt: new Date(),
      },
      include: this.messageInclude(),
    });

    const safeUpdatedMessage = await this.filterMessageReactionAvatarsForViewer(
      data.currentUserId,
      updatedMessage,
    );

    await this.emitMessageUpdatedForViewers(message.chatId, updatedMessage);

    return safeUpdatedMessage;
  }

  async deleteMessage(data: { messageId: string; currentUserId: string }) {
    if (!data.messageId?.trim()) {
      throw new BadRequestException('Message ID is required.');
    }

    const message = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      select: {
        id: true,
        chatId: true,
        senderId: true,
        isDeleted: true,
        mediaStorageKey: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    await this.chatsService.assertUserIsChatMember(
      message.chatId,
      data.currentUserId,
    );

    if (message.senderId !== data.currentUserId) {
      throw new ForbiddenException('You can only delete your own messages.');
    }

    if (message.isDeleted) {
      const alreadyDeletedMessage = await this.prisma.message.findUnique({
        where: {
          id: data.messageId,
        },
        include: this.messageInclude(),
      });

      return this.filterMessageReactionAvatarsForViewer(
        data.currentUserId,
        alreadyDeletedMessage,
      );
    }

    const deletedMessage = await this.prisma.message.update({
      where: {
        id: data.messageId,
      },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedById: data.currentUserId,
        content: '',
        fileName: null,
        mediaStorageKey: null,
        mediaMimeType: null,
        mediaSize: null,
      },
      include: this.messageInclude(),
    });

    if (message.mediaStorageKey) {
      try {
        await this.mediaStorageService.deleteMessageFileBestEffort(
          message.mediaStorageKey,
        );
      } catch (cleanupError) {
        console.error(
          'Could not clean up deleted message media:',
          cleanupError,
        );
      }
    }

    const safeDeletedMessage = await this.filterMessageReactionAvatarsForViewer(
      data.currentUserId,
      deletedMessage,
    );

    await this.emitMessageUpdatedForViewers(message.chatId, deletedMessage);

    return safeDeletedMessage;
  }

  async addReaction(data: {
    messageId: string;
    emoji: string;
    currentUserId: string;
  }) {
    if (!data.messageId?.trim()) {
      throw new BadRequestException('Message ID is required.');
    }

    if (!data.emoji?.trim()) {
      throw new BadRequestException('Emoji is required.');
    }

    const message = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      select: {
        id: true,
        chatId: true,
        isDeleted: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    if (message.isDeleted) {
      throw new BadRequestException('Cannot react to a deleted message.');
    }

    await this.chatsService.assertUserIsChatMember(
      message.chatId,
      data.currentUserId,
    );

    await this.prisma.messageReaction.upsert({
      where: {
        messageId_userId_emoji: {
          messageId: data.messageId,
          userId: data.currentUserId,
          emoji: data.emoji,
        },
      },
      update: {},
      create: {
        messageId: data.messageId,
        userId: data.currentUserId,
        emoji: data.emoji,
      },
    });

    const updatedMessage = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      include: this.messageInclude(),
    });

    const safeUpdatedMessage = await this.filterMessageReactionAvatarsForViewer(
      data.currentUserId,
      updatedMessage,
    );

    await this.emitMessageReactionsUpdatedForViewers(
      message.chatId,
      updatedMessage,
    );

    return safeUpdatedMessage;
  }

  async removeReaction(data: {
    messageId: string;
    emoji: string;
    currentUserId: string;
  }) {
    if (!data.messageId?.trim()) {
      throw new BadRequestException('Message ID is required.');
    }

    if (!data.emoji?.trim()) {
      throw new BadRequestException('Emoji is required.');
    }

    const message = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      select: {
        id: true,
        chatId: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    await this.chatsService.assertUserIsChatMember(
      message.chatId,
      data.currentUserId,
    );

    await this.prisma.messageReaction.deleteMany({
      where: {
        messageId: data.messageId,
        userId: data.currentUserId,
        emoji: data.emoji,
      },
    });

    const updatedMessage = await this.prisma.message.findUnique({
      where: {
        id: data.messageId,
      },
      include: this.messageInclude(),
    });

    const safeUpdatedMessage = await this.filterMessageReactionAvatarsForViewer(
      data.currentUserId,
      updatedMessage,
    );

    await this.emitMessageReactionsUpdatedForViewers(
      message.chatId,
      updatedMessage,
    );

    return safeUpdatedMessage;
  }
}
