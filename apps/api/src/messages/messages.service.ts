import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import {
  Message,
  MessageType,
  MessageStatus,
  Reaction,
  Chat,
} from '../entities';
import { ChatsService } from '../chats/chats.service';
import { SendMessageDto } from './dto/send-message.dto';

export interface ListMessagesOptions {
  limit?: number;
  /** Returns messages strictly older than this ISO date (cursor pagination) */
  before?: string;
}

@Injectable()
export class MessagesService {
  constructor(
    @InjectRepository(Message)
    private readonly messagesRepository: Repository<Message>,
    @InjectRepository(Reaction)
    private readonly reactionsRepository: Repository<Reaction>,
    @InjectRepository(Chat)
    private readonly chatsRepository: Repository<Chat>,
    private readonly chatsService: ChatsService,
  ) {}

  async send(
    chatId: string,
    senderId: string,
    dto: SendMessageDto,
  ): Promise<Message> {
    await this.chatsService.assertMembership(chatId, senderId);

    const message = this.messagesRepository.create({
      chat_id: chatId,
      sender_id: senderId,
      message_type: dto.message_type ?? MessageType.TEXT,
      content: dto.content,
      is_encrypted: dto.is_encrypted ?? false,
      media_url: dto.media_url,
      media_type: dto.media_type,
      reply_to_id: dto.reply_to_id,
      status: MessageStatus.SENT,
    });

    const saved = await this.messagesRepository.save(message);

    // Update chat metadata
    await this.chatsRepository.update(chatId, {
      last_message_at: saved.created_at,
      last_message_preview: this.buildPreview(saved),
      message_count: () => 'message_count + 1',
    });

    return saved;
  }

  async list(
    chatId: string,
    userId: string,
    options: ListMessagesOptions = {},
  ): Promise<Message[]> {
    await this.chatsService.assertMembership(chatId, userId);

    const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
    const where: Record<string, unknown> = { chat_id: chatId };
    if (options.before) {
      where.created_at = LessThan(new Date(options.before));
    }

    return this.messagesRepository.find({
      where,
      order: { created_at: 'DESC' },
      take: limit,
    });
  }

  async findById(messageId: string, userId: string): Promise<Message> {
    const msg = await this.messagesRepository.findOne({
      where: { id: messageId },
    });
    if (!msg) throw new NotFoundException('Message not found');
    await this.chatsService.assertMembership(msg.chat_id, userId);
    return msg;
  }

  async react(
    messageId: string,
    userId: string,
    emoji: string,
  ): Promise<Reaction> {
    const message = await this.findById(messageId, userId);

    const existing = await this.reactionsRepository.findOne({
      where: { message_id: messageId, user_id: userId, emoji },
    });
    if (existing) return existing;

    const reaction = this.reactionsRepository.create({
      message_id: messageId,
      user_id: userId,
      emoji,
    });
    const saved = await this.reactionsRepository.save(reaction);

    await this.messagesRepository.update(message.id, {
      reaction_count: () => 'reaction_count + 1',
    });
    return saved;
  }

  async unreact(
    messageId: string,
    userId: string,
    emoji: string,
  ): Promise<void> {
    const message = await this.findById(messageId, userId);
    const result = await this.reactionsRepository.delete({
      message_id: messageId,
      user_id: userId,
      emoji,
    });
    if ((result.affected ?? 0) > 0) {
      await this.messagesRepository.update(message.id, {
        reaction_count: () => 'GREATEST(reaction_count - 1, 0)',
      });
    }
  }

  async listReactions(
    messageId: string,
    userId: string,
  ): Promise<Reaction[]> {
    await this.findById(messageId, userId);
    return this.reactionsRepository.find({
      where: { message_id: messageId },
      relations: ['user'],
    });
  }

  async markRead(
    chatId: string,
    userId: string,
    messageId: string,
  ): Promise<void> {
    const message = await this.findById(messageId, userId);
    if (message.chat_id !== chatId) {
      throw new NotFoundException('Message not in this chat');
    }
    await this.messagesRepository.update(messageId, {
      read_at: new Date(),
      status: MessageStatus.READ,
    });
  }

  private buildPreview(message: Message): string {
    if (message.message_type === MessageType.TEXT) {
      const text = (message.content ?? '').replace(/\s+/g, ' ').trim();
      return text.length > 200 ? `${text.slice(0, 200)}…` : text;
    }
    if (message.message_type === MessageType.IMAGE) return '📷 Photo';
    if (message.message_type === MessageType.VIDEO) return '🎥 Video';
    if (message.message_type === MessageType.AUDIO) return '🎵 Audio';
    if (message.message_type === MessageType.VOICE_MESSAGE)
      return '🎙️ Voice message';
    if (message.message_type === MessageType.FILE) return '📎 File';
    if (message.message_type === MessageType.LOCATION) return '📍 Location';
    return message.message_type;
  }
}
