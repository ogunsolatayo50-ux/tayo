import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum ChatType {
  DIRECT = 'direct',
  GROUP = 'group',
  CHANNEL = 'channel',
}

@Entity('chats')
@Index(['created_at'])
@Index(['updated_at'])
@Index(['chat_type'])
export class Chat {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50 })
  chat_type: ChatType;

  @Column({ type: 'varchar', length: 255, nullable: true })
  name: string; // For group chats and channels

  @Column({ type: 'text', nullable: true })
  description: string; // For group chats and channels

  @Column({ type: 'varchar', length: 255, nullable: true })
  avatar_url: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  created_by: User;

  @Column({ type: 'uuid', nullable: true })
  created_by_id: string;

  @Column({ type: 'boolean', default: false })
  is_encrypted: boolean; // Whether E2EE is enabled

  @Column({ type: 'text', nullable: true })
  encryption_key: string; // Shared encryption key metadata

  @Column({ type: 'int', default: 0 })
  message_count: number;

  @Column({ type: 'timestamp', nullable: true })
  last_message_at: Date;

  @Column({ type: 'text', nullable: true })
  last_message_preview: string;

  @Column({ type: 'boolean', default: false })
  is_archived: boolean;

  @Column({ type: 'boolean', default: false })
  is_muted: boolean;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
