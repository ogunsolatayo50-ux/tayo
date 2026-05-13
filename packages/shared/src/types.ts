// User types (legacy — superseded by user.schema.ts)
export interface LegacyUser {
  id: string;
  phoneNumber: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
  status: 'online' | 'away' | 'dnd' | 'offline';
  createdAt: Date;
  updatedAt: Date;
}

// Chat types (legacy — superseded by chat.schema.ts)
export interface LegacyChat {
  id: string;
  type: 'direct' | 'group';
  name?: string;
  description?: string;
  members: LegacyUser[];
  createdBy?: LegacyUser;
  lastMessage?: LegacyMessage;
  createdAt: Date;
  updatedAt: Date;
}

// Message types (legacy — superseded by message.schema.ts)
export interface LegacyMessage {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  encryptedContent?: string;
  messageType: 'text' | 'voice' | 'image' | 'file';
  reactions: LegacyReaction[];
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Reaction type (legacy — superseded by message.schema.ts)
export interface LegacyReaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: Date;
}

// Auth types (legacy — superseded by auth.schema.ts)
export interface LegacyAuthResponse {
  accessToken: string;
  refreshToken: string;
  user: LegacyUser;
  isNewUser: boolean;
}

// Presence types
export type UserStatus = 'online' | 'away' | 'dnd' | 'in_meeting' | 'deep_work' | 'offline';

export interface PresenceData {
  status: UserStatus;
  customMessage?: string;
  lastUpdated: Date;
  autoResetAt?: Date;
}

// Search types
export interface SearchResult {
  id: string;
  chatId: string;
  senderId: string;
  type: string;
  highlight?: Record<string, string[]>;
  createdAt: Date;
}
