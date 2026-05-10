import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { User } from './user.entity';
import { Chat } from './chat.entity';

export enum ChatMemberRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MODERATOR = 'moderator',
  MEMBER = 'member',
}

@Entity('chat_members')
@Unique(['chat_id', 'user_id'])
@Index(['chat_id'])
@Index(['user_id'])
@Index(['role'])
export class ChatMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Chat, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chat_id' })
  chat: Chat;

  @Column({ type: 'uuid' })
  chat_id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'varchar', length: 50, default: ChatMemberRole.MEMBER })
  role: ChatMemberRole;

  @Column({ type: 'varchar', length: 255, nullable: true })
  custom_nickname: string; // Custom name in this chat

  @Column({ type: 'varchar', length: 255, nullable: true })
  custom_avatar_url: string; // Custom avatar in this chat

  @Column({ type: 'timestamp', nullable: true })
  last_read_at: Date; // Last message read timestamp

  @Column({ type: 'uuid', nullable: true })
  last_read_message_id: string;

  @Column({ type: 'boolean', default: false })
  is_muted: boolean;

  @Column({ type: 'boolean', default: false })
  is_blocked: boolean;

  @CreateDateColumn()
  joined_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
