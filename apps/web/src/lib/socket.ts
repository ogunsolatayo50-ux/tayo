'use client';

import { io, Socket } from 'socket.io-client';
import { API_BASE, tokenStorage, Message } from './api';
import { useChatStore } from './store';

let socket: Socket | null = null;

export interface ConnectedPayload {
  user_id: string;
  username: string;
  chats: string[];
}

export function getSocket(): Socket | null {
  return socket;
}

export function connectSocket(): Socket | null {
  if (typeof window === 'undefined') return null;
  const token = tokenStorage.getAccess();
  if (!token) return null;

  if (socket?.connected) return socket;
  if (socket) {
    socket.disconnect();
  }

  socket = io(`${API_BASE}/realtime`, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: Infinity,
  });

  socket.on('connect', () => {
    // eslint-disable-next-line no-console
    console.log('[realtime] connected', socket?.id);
  });

  socket.on('disconnect', (reason) => {
    // eslint-disable-next-line no-console
    console.log('[realtime] disconnected:', reason);
  });

  socket.on('connect_error', (err) => {
    // eslint-disable-next-line no-console
    console.warn('[realtime] connect_error:', err.message);
  });

  socket.on('connected', (payload: ConnectedPayload) => {
    // eslint-disable-next-line no-console
    console.log('[realtime] welcomed:', payload);
  });

  socket.on('message:new', (message: Message & { client_id?: string }) => {
    useChatStore.getState().appendMessage(message.chat_id, message);
  });

  socket.on(
    'typing',
    (payload: {
      chat_id: string;
      user_id: string;
      username?: string;
      is_typing: boolean;
    }) => {
      useChatStore
        .getState()
        .setTyping(
          payload.chat_id,
          payload.user_id,
          payload.username,
          payload.is_typing,
        );
    },
  );

  socket.on(
    'presence',
    (payload: {
      user_id: string;
      online: boolean;
      last_seen_at: string | null;
    }) => {
      useChatStore
        .getState()
        .setPresence(payload.user_id, payload.online, payload.last_seen_at);
    },
  );

  socket.on('reaction:added', (payload: ReactionEvent) => {
    window.dispatchEvent(
      new CustomEvent('babble:reaction', {
        detail: { ...payload, kind: 'added' },
      }),
    );
  });

  socket.on('reaction:removed', (payload: ReactionEvent) => {
    window.dispatchEvent(
      new CustomEvent('babble:reaction', {
        detail: { ...payload, kind: 'removed' },
      }),
    );
  });

  return socket;
}

export interface ReactionEvent {
  chat_id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  reaction?: { id: string; created_at: string };
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function emitSendMessage(
  chatId: string,
  content: string,
  clientId: string,
) {
  if (!socket) return;
  socket.emit('message:send', {
    chat_id: chatId,
    content,
    client_id: clientId,
  });
}

export function emitTyping(chatId: string, isTyping: boolean) {
  if (!socket) return;
  socket.emit('typing', { chat_id: chatId, is_typing: isTyping });
}

export function emitJoinChat(chatId: string) {
  if (!socket) return;
  socket.emit('chat:join', { chat_id: chatId });
}
