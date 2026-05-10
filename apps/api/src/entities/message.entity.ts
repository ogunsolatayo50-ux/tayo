import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Chat } from './chat.entity';

export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio',
  FILE = 'file',
  VOICE_MESSAGE = 'voice_message',
  LOCATION = 'location',
  REACTION = 'reaction',
  SYSTEM = 'system',
}

export enum MessageStatus {
  SENDING = 'sending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed',
}

@Entity('messages')
@Index(['chat_id', 'created_at'])
@Index(['sender_id'])
@Index(['created_at'])
@Index(['message_type'])
@Index(['status'])
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Chat, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chat_id' })
  chat: Chat;

  @Column({ type: 'uuid' })
  chat_id: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'sender_id' })
  sender: User;

  @Column({ type: 'uuid' })
  sender_id: string;

  @Column({ type: 'varchar', length: 50 })
  message_type: MessageType;

  @Column({ type: 'text', nullable: true })
  content: string; // Message text or encrypted content

  @Column({ type: 'boolean', default: false })
  is_encrypted: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  media_url: string; // S3/MinIO URL for attachments

  @Column({ type: 'varchar', length: 50, nullable: true })
  media_type: string; // MIME type

  @Column({ type: 'bigint', nullable: true })
  media_size: number; // Size in bytes

  @Column({ type: 'text', nullable: true })
  transcription: string; // For voice messages after transcription

  @Column({ type: 'varchar', length: 50, default: MessageStatus.SENT })
  status: MessageStatus;

  @Column({ type: 'timestamp', nullable: true })
  read_at: Date;

  @Column({ type: 'timestamp', nullable: true })
  edited_at: Date;

  @Column({ type: 'uuid', nullable: true })
  reply_to_id: string; // Reference to original message for thread replies

  @Column({ type: 'int', default: 0 })
  reaction_count: number;

  @Column({ type: 'int', default: 0 })
  reply_count: number;

  @Column({ type: 'simple-json', nullable: true })
  metadata: Record<string, any>; // Flexible metadata for future features

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
