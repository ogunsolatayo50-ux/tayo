'use client';

import { useEffect, useMemo, useRef, useState, FormEvent } from 'react';
import { useParams } from 'next/navigation';
import ChatSidebar from '../../../components/ChatSidebar';
import MessageReactions from '../../../components/MessageReactions';
import {
  chats as chatsApi,
  messages as messagesApi,
  Chat,
  Message,
  ApiUser,
} from '../../../lib/api';
import { useAuthStore, useChatStore } from '../../../lib/store';
import {
  emitJoinChat,
  emitSendMessage,
  emitTyping,
  getSocket,
} from '../../../lib/socket';

function timeShort(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (isSameDay(d, today)) return 'Today';
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (isSameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}

export default function ChatViewPage() {
  const params = useParams<{ chatId: string }>();
  const chatId = params?.chatId;
  const user = useAuthStore((s) => s.user);
  const messagesByChat = useChatStore((s) => s.messagesByChat);
  const setMessages = useChatStore((s) => s.setMessages);
  const appendMessage = useChatStore((s) => s.appendMessage);
  const typingByChat = useChatStore((s) => s.typingByChat);
  const presence = useChatStore((s) => s.presence);

  const [chat, setChat] = useState<Chat | null>(null);
  const [members, setMembers] = useState<
    Array<{ id: string; user_id: string; role: string; user: ApiUser }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [typingTimer, setTypingTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const messageList = useMemo(
    () => (chatId ? messagesByChat[chatId] ?? [] : []),
    [messagesByChat, chatId],
  );

  // Load chat + history when chatId changes
  useEffect(() => {
    if (!chatId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const [chatData, msgs, mems] = await Promise.all([
          chatsApi.get(chatId),
          messagesApi.list(chatId, { limit: 100 }),
          chatsApi.members(chatId),
        ]);
        if (cancelled) return;
        setChat(chatData);
        // API returns DESC; reverse to chronological
        setMessages(chatId, [...msgs].reverse());
        setMembers(mems);

        // Mark chat as read (latest message id, if any)
        const latestId = msgs[0]?.id;
        chatsApi.markRead(chatId, latestId).catch(() => {
          // Non-critical
        });
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'Failed to load chat');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    // Tell gateway to join this room (in case the auto-join missed it)
    if (getSocket()?.connected) emitJoinChat(chatId);

    return () => {
      cancelled = true;
    };
  }, [chatId, setMessages]);

  // Auto-scroll on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messageList.length]);

  function senderLabel(m: Message): string {
    if (m.sender_id === user?.id) return 'You';
    const member = members.find((mb) => mb.user_id === m.sender_id);
    return (
      member?.user?.first_name ||
      member?.user?.username ||
      'Unknown'
    );
  }

  function chatTitle(): string {
    if (!chat) return '…';
    if (chat.chat_type !== 'direct') {
      return chat.name || 'Group chat';
    }
    const other = members.find((m) => m.user_id !== user?.id)?.user;
    return other?.first_name || other?.username || 'Direct chat';
  }

  function chatSubtitle(): string {
    if (!chat) return '';
    if (chat.chat_type !== 'direct') {
      return `${members.length} member${members.length === 1 ? '' : 's'}`;
    }
    const other = members.find((m) => m.user_id !== user?.id)?.user;
    if (!other) return '';
    const p = presence[other.id];
    if (p?.online) return 'online';
    if (p?.last_seen_at) {
      return `last seen ${new Date(p.last_seen_at).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    }
    return `@${other.username}`;
  }

  function isOtherOnline(): boolean {
    if (!chat || chat.chat_type !== 'direct') return false;
    const other = members.find((m) => m.user_id !== user?.id)?.user;
    if (!other) return false;
    return Boolean(presence[other.id]?.online);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const text = content.trim();
    if (!text || !chatId) return;
    setContent('');
    handleTypingStop();

    const socket = getSocket();
    if (socket?.connected) {
      const clientId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      // Optimistic insert
      const optimistic: Message = {
        id: clientId,
        chat_id: chatId,
        sender_id: user?.id ?? '',
        message_type: 'text',
        content: text,
        is_encrypted: false,
        media_url: null,
        status: 'sending',
        reply_to_id: null,
        reaction_count: 0,
        reply_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      appendMessage(chatId, optimistic);
      emitSendMessage(chatId, text, clientId);
      return;
    }

    // Fallback: REST
    try {
      const message = await messagesApi.send(chatId, text);
      appendMessage(chatId, message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send');
    }
  }

  function handleTypingStart() {
    if (!chatId) return;
    if (!typingTimer) emitTyping(chatId, true);
    if (typingTimer) clearTimeout(typingTimer);
    setTypingTimer(setTimeout(handleTypingStop, 3000));
  }

  function handleTypingStop() {
    if (!chatId) return;
    if (typingTimer) {
      clearTimeout(typingTimer);
      setTypingTimer(null);
    }
    emitTyping(chatId, false);
  }

  // Typing indicator
  const typingUsers = chatId ? typingByChat[chatId] ?? {} : {};
  const typingNames = Object.entries(typingUsers)
    .filter(([userId, t]) => userId !== user?.id && t.until > Date.now())
    .map(
      ([userId, t]) =>
        t.username ||
        members.find((m) => m.user_id === userId)?.user?.username ||
        'Someone',
    );

  return (
    <div className="h-screen flex">
      <ChatSidebar />
      <main className="flex-1 flex flex-col">
        {/* Chat header */}
        <header className="h-16 px-6 border-b border-slate-800 flex items-center bg-slate-950/50">
          {loading || !chat ? (
            <div className="text-slate-500">Loading…</div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center font-semibold">
                  {chatTitle().slice(0, 2).toUpperCase()}
                </div>
                {isOtherOnline() && (
                  <span
                    className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-950"
                    title="Online"
                  />
                )}
              </div>
              <div>
                <div className="font-semibold">{chatTitle()}</div>
                <div className="text-xs text-slate-400">{chatSubtitle()}</div>
              </div>
            </div>
          )}
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {error && (
            <div className="max-w-md mx-auto mt-4 text-center text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-md px-4 py-2">
              {error}
            </div>
          )}
          {!loading && messageList.length === 0 && !error && (
            <div className="text-center text-slate-500 mt-16">
              No messages yet. Say hi!
            </div>
          )}

          <div className="space-y-1 max-w-3xl mx-auto">
            {messageList.map((m, i) => {
              const prev = messageList[i - 1];
              const isMine = m.sender_id === user?.id;
              const showDay =
                !prev ||
                !isSameDay(new Date(prev.created_at), new Date(m.created_at));
              const showSender =
                !isMine &&
                (!prev ||
                  prev.sender_id !== m.sender_id ||
                  showDay ||
                  // Group bubbles within 5 minutes
                  new Date(m.created_at).getTime() -
                    new Date(prev.created_at).getTime() >
                    5 * 60 * 1000);

              return (
                <div key={m.id}>
                  {showDay && (
                    <div className="flex items-center justify-center my-4">
                      <div className="text-xs text-slate-500 bg-slate-900/60 px-3 py-1 rounded-full border border-slate-800">
                        {dayLabel(m.created_at)}
                      </div>
                    </div>
                  )}
                  <div
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'} animate-fade-in group`}
                  >
                    <div className={`max-w-[75%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`${isMine ? 'message-bubble' : 'message-bubble-other'} rounded-2xl px-4 py-2`}
                      >
                        {showSender && (
                          <div className="text-xs font-medium text-blue-300 mb-0.5">
                            {senderLabel(m)}
                          </div>
                        )}
                        <div className="text-sm whitespace-pre-wrap break-words">
                          {m.content}
                        </div>
                        <div className="text-[10px] opacity-60 mt-1 text-right">
                          {timeShort(m.created_at)}
                          {m.status === 'sending' && ' · sending…'}
                        </div>
                      </div>
                      {!m.id.startsWith('tmp-') && (
                        <MessageReactions
                          messageId={m.id}
                          reactionCount={m.reaction_count}
                          isMine={isMine}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Typing indicator */}
        {typingNames.length > 0 && (
          <div className="px-6 py-1 text-xs text-slate-400 italic">
            {typingNames.join(', ')}{' '}
            {typingNames.length === 1 ? 'is' : 'are'} typing…
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-800 px-6 py-3 bg-slate-950/50"
        >
          <div className="flex gap-2 max-w-3xl mx-auto">
            <input
              className="input flex-1"
              placeholder="Type a message…"
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (e.target.value) handleTypingStart();
                else handleTypingStop();
              }}
              onBlur={handleTypingStop}
              disabled={loading}
              autoFocus
            />
            <button
              type="submit"
              disabled={!content.trim() || loading}
              className="btn-primary px-5"
            >
              Send
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
