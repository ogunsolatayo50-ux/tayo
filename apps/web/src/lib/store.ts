'use client';

import { create } from 'zustand';
import { ApiUser, Chat, Message, tokenStorage } from './api';

interface AuthState {
  user: ApiUser | null;
  isHydrated: boolean;
  setUser: (user: ApiUser | null) => void;
  hydrate: () => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isHydrated: false,
  setUser: (user) => set({ user }),
  hydrate: () => {
    const u = tokenStorage.getUser();
    set({ user: u, isHydrated: true });
  },
  logout: () => {
    tokenStorage.clear();
    set({ user: null });
  },
}));

interface ChatState {
  chats: Chat[];
  activeChatId: string | null;
  messagesByChat: Record<string, Message[]>;
  typingByChat: Record<string, Record<string, { username?: string; until: number }>>;
  presence: Record<string, { online: boolean; last_seen_at: string | null }>;

  setChats: (chats: Chat[]) => void;
  addOrUpdateChat: (chat: Chat) => void;
  setActiveChat: (id: string | null) => void;

  setMessages: (chatId: string, messages: Message[]) => void;
  prependMessages: (chatId: string, messages: Message[]) => void;
  appendMessage: (chatId: string, message: Message) => void;

  setTyping: (chatId: string, userId: string, username: string | undefined, isTyping: boolean) => void;
  setPresence: (userId: string, online: boolean, lastSeenAt: string | null) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  chats: [],
  activeChatId: null,
  messagesByChat: {},
  typingByChat: {},
  presence: {},

  setChats: (chats) => set({ chats }),
  addOrUpdateChat: (chat) =>
    set((state) => {
      const idx = state.chats.findIndex((c) => c.id === chat.id);
      if (idx === -1) return { chats: [chat, ...state.chats] };
      const next = [...state.chats];
      next[idx] = chat;
      return { chats: next };
    }),
  setActiveChat: (id) => set({ activeChatId: id }),

  setMessages: (chatId, messages) =>
    set((state) => ({
      messagesByChat: { ...state.messagesByChat, [chatId]: messages },
    })),
  prependMessages: (chatId, messages) =>
    set((state) => {
      const existing = state.messagesByChat[chatId] ?? [];
      const seen = new Set(existing.map((m) => m.id));
      const newOnes = messages.filter((m) => !seen.has(m.id));
      return {
        messagesByChat: {
          ...state.messagesByChat,
          [chatId]: [...newOnes, ...existing],
        },
      };
    }),
  appendMessage: (chatId, message) =>
    set((state) => {
      const existing = state.messagesByChat[chatId] ?? [];
      if (existing.some((m) => m.id === message.id)) {
        return state;
      }
      // Bump chat in chats list and increment unread (unless this chat is open
      // and the message is from someone else)
      const chatIdx = state.chats.findIndex((c) => c.id === chatId);
      let nextChats = state.chats;
      if (chatIdx !== -1) {
        const isActive = state.activeChatId === chatId;
        const incrementUnread = !isActive && !message.id.startsWith('tmp-');
        const updated: Chat = {
          ...state.chats[chatIdx],
          last_message_at: message.created_at,
          last_message_preview: message.content,
          message_count: state.chats[chatIdx].message_count + 1,
          unread_count: incrementUnread
            ? (state.chats[chatIdx].unread_count ?? 0) + 1
            : state.chats[chatIdx].unread_count,
        };
        nextChats = [
          updated,
          ...state.chats.filter((c) => c.id !== chatId),
        ];
      }
      return {
        messagesByChat: {
          ...state.messagesByChat,
          [chatId]: [...existing, message],
        },
        chats: nextChats,
      };
    }),
  clearUnread: (chatId) =>
    set((state) => ({
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, unread_count: 0 } : c,
      ),
    })),

  setTyping: (chatId, userId, username, isTyping) =>
    set((state) => {
      const chatTyping = { ...(state.typingByChat[chatId] ?? {}) };
      if (isTyping) {
        chatTyping[userId] = {
          username,
          until: Date.now() + 5000,
        };
      } else {
        delete chatTyping[userId];
      }
      return {
        typingByChat: { ...state.typingByChat, [chatId]: chatTyping },
      };
    }),
  setPresence: (userId, online, lastSeenAt) =>
    set((state) => ({
      presence: {
        ...state.presence,
        [userId]: { online, last_seen_at: lastSeenAt },
      },
    })),
}));
