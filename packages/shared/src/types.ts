// User types
export interface User {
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

// Chat types
export interface Chat {
  id: string;
  type: 'direct' | 'group';
  name?: string;
  description?: string;
  members: User[];
  createdBy?: User;
  lastMessage?: Message;
  createdAt: Date;
  updatedAt: Date;
}

// Message types
export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  encryptedContent?: string;
  messageType: 'text' | 'voice' | 'image' | 'file';
  reactions: Reaction[];
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Reaction type
export interface Reaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: Date;
}

// Auth types
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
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
