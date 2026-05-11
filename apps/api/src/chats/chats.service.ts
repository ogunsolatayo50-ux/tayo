import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  Chat,
  ChatType,
  ChatMember,
  ChatMemberRole,
  User,
} from '../entities';
import { CreateChatDto } from './dto/create-chat.dto';

@Injectable()
export class ChatsService {
  constructor(
    @InjectRepository(Chat)
    private readonly chatsRepository: Repository<Chat>,
    @InjectRepository(ChatMember)
    private readonly chatMembersRepository: Repository<ChatMember>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async create(creatorId: string, dto: CreateChatDto): Promise<Chat> {
    // Validate member_ids exist
    const memberIds = Array.from(new Set([creatorId, ...dto.member_ids]));
    const users = await this.usersRepository.find({
      where: { id: In(memberIds) },
    });
    if (users.length !== memberIds.length) {
      throw new BadRequestException('One or more member_ids do not exist');
    }

    if (dto.chat_type === ChatType.DIRECT) {
      const otherIds = dto.member_ids.filter((id) => id !== creatorId);
      if (otherIds.length !== 1) {
        throw new BadRequestException(
          'DIRECT chat requires exactly one other member_id',
        );
      }
      const existing = await this.findExistingDirectChat(
        creatorId,
        otherIds[0],
      );
      if (existing) return existing;
    }

    if (
      (dto.chat_type === ChatType.GROUP ||
        dto.chat_type === ChatType.CHANNEL) &&
      !dto.name
    ) {
      throw new BadRequestException(
        `${dto.chat_type.toUpperCase()} chat requires a name`,
      );
    }

    const chat = this.chatsRepository.create({
      chat_type: dto.chat_type,
      name: dto.name,
      description: dto.description,
      avatar_url: dto.avatar_url,
      is_encrypted: dto.is_encrypted ?? false,
      created_by_id: creatorId,
    });
    const savedChat = await this.chatsRepository.save(chat);

    // Add members. Creator is OWNER for groups/channels; MEMBER for DM.
    const members: Partial<ChatMember>[] = memberIds.map((userId) => ({
      chat_id: savedChat.id,
      user_id: userId,
      role:
        dto.chat_type === ChatType.DIRECT
          ? ChatMemberRole.MEMBER
          : userId === creatorId
            ? ChatMemberRole.OWNER
            : ChatMemberRole.MEMBER,
    }));
    await this.chatMembersRepository.save(members);

    return this.findById(savedChat.id, creatorId);
  }

  async markChatRead(
    chatId: string,
    userId: string,
    messageId?: string,
  ): Promise<void> {
    const member = await this.assertMembership(chatId, userId);
    const update: Partial<ChatMember> = { last_read_at: new Date() };
    if (messageId) update.last_read_message_id = messageId;
    await this.chatMembersRepository.update(member.id, update);
  }

  async findUserChats(userId: string): Promise<Chat[]> {
    const memberships = await this.chatMembersRepository.find({
      where: { user_id: userId },
    });
    if (memberships.length === 0) return [];

    const chatIds = memberships.map((m) => m.chat_id);
    const lastReadByChat = new Map(
      memberships.map((m) => [m.chat_id, m.last_read_at]),
    );

    const chats = await this.chatsRepository.find({
      where: { id: In(chatIds) },
      order: { last_message_at: 'DESC', updated_at: 'DESC' },
    });

    // Compute unread for each chat. Returns Chat with extra `unread_count` field.
    // For now we approximate as 0 vs 1+ based on timestamp comparison; an exact
    // count would need a query against messages — defer that until needed.
    const enriched = await Promise.all(
      chats.map(async (chat) => {
        const lastReadAt = lastReadByChat.get(chat.id);
        let unread_count = 0;
        if (chat.last_message_at) {
          if (!lastReadAt || lastReadAt < chat.last_message_at) {
            // Count messages in chat newer than lastReadAt and not from self
            const cutoff = lastReadAt ?? new Date(0);
            unread_count = await this.chatsRepository.manager
              .createQueryBuilder()
              .from('messages', 'm')
              .where('m.chat_id = :chatId', { chatId: chat.id })
              .andWhere('m.created_at > :cutoff', { cutoff })
              .andWhere('m.sender_id != :userId', { userId })
              .getCount();
          }
        }
        return { ...chat, unread_count };
      }),
    );

    return enriched as Chat[];
  }

  async findById(chatId: string, userId: string): Promise<Chat> {
    await this.assertMembership(chatId, userId);
    const chat = await this.chatsRepository.findOne({
      where: { id: chatId },
    });
    if (!chat) throw new NotFoundException('Chat not found');
    return chat;
  }

  async listMembers(chatId: string, userId: string): Promise<ChatMember[]> {
    await this.assertMembership(chatId, userId);
    return this.chatMembersRepository.find({
      where: { chat_id: chatId },
      relations: ['user'],
    });
  }

  async addMember(
    chatId: string,
    actingUserId: string,
    newUserId: string,
    role: ChatMemberRole = ChatMemberRole.MEMBER,
  ): Promise<ChatMember> {
    const chat = await this.chatsRepository.findOne({
      where: { id: chatId },
    });
    if (!chat) throw new NotFoundException('Chat not found');
    if (chat.chat_type === ChatType.DIRECT) {
      throw new BadRequestException(
        'Cannot add members to DIRECT chats',
      );
    }

    const acting = await this.chatMembersRepository.findOne({
      where: { chat_id: chatId, user_id: actingUserId },
    });
    if (!acting) throw new ForbiddenException('Not a member of this chat');
    if (
      acting.role !== ChatMemberRole.OWNER &&
      acting.role !== ChatMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only owners or admins can add members',
      );
    }

    const newUser = await this.usersRepository.findOne({
      where: { id: newUserId },
    });
    if (!newUser) throw new NotFoundException('User to add not found');

    const existing = await this.chatMembersRepository.findOne({
      where: { chat_id: chatId, user_id: newUserId },
    });
    if (existing) return existing;

    const member = this.chatMembersRepository.create({
      chat_id: chatId,
      user_id: newUserId,
      role,
    });
    return this.chatMembersRepository.save(member);
  }

  async removeMember(
    chatId: string,
    actingUserId: string,
    targetUserId: string,
  ): Promise<void> {
    const chat = await this.chatsRepository.findOne({
      where: { id: chatId },
    });
    if (!chat) throw new NotFoundException('Chat not found');

    const acting = await this.chatMembersRepository.findOne({
      where: { chat_id: chatId, user_id: actingUserId },
    });
    if (!acting) throw new ForbiddenException('Not a member of this chat');

    const isSelfRemoval = actingUserId === targetUserId;
    if (
      !isSelfRemoval &&
      acting.role !== ChatMemberRole.OWNER &&
      acting.role !== ChatMemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only owners or admins can remove other members',
      );
    }

    const result = await this.chatMembersRepository.delete({
      chat_id: chatId,
      user_id: targetUserId,
    });
    if ((result.affected ?? 0) === 0) {
      throw new NotFoundException('Member not found in chat');
    }
  }

  async assertMembership(chatId: string, userId: string): Promise<ChatMember> {
    const m = await this.chatMembersRepository.findOne({
      where: { chat_id: chatId, user_id: userId },
    });
    if (!m) throw new ForbiddenException('Not a member of this chat');
    return m;
  }

  private async findExistingDirectChat(
    userA: string,
    userB: string,
  ): Promise<Chat | null> {
    // Find chats where BOTH users are members and chat_type is DIRECT
    const result = await this.chatsRepository
      .createQueryBuilder('chat')
      .innerJoin(
        'chat_members',
        'm1',
        'm1.chat_id = chat.id AND m1.user_id = :userA',
        { userA },
      )
      .innerJoin(
        'chat_members',
        'm2',
        'm2.chat_id = chat.id AND m2.user_id = :userB',
        { userB },
      )
      .where('chat.chat_type = :type', { type: ChatType.DIRECT })
      .getOne();
    return result;
  }
}
