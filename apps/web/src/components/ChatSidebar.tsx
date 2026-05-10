'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { chats as chatsApi, users as usersApi, ApiUser } from '../lib/api';
import { useAuthStore, useChatStore } from '../lib/store';

function initials(name: string | null | undefined, fallback: string) {
  if (!name || !name.trim()) return fallback.slice(0, 2).toUpperCase();
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function timeAgo(iso: string | null) {
  if (!iso) return '';
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString();
}

export default function ChatSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const chatList = useChatStore((s) => s.chats);
  const setChats = useChatStore((s) => s.setChats);
  const addOrUpdateChat = useChatStore((s) => s.addOrUpdateChat);

  const [showNewChat, setShowNewChat] = useState(false);
  const [allUsers, setAllUsers] = useState<ApiUser[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [chatsError, setChatsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await chatsApi.list();
        if (!cancelled) setChats(list);
      } catch (err) {
        if (!cancelled)
          setChatsError(
            err instanceof Error ? err.message : 'Failed to load chats',
          );
      } finally {
        if (!cancelled) setLoadingChats(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setChats]);

  async function openNewChatPicker() {
    setShowNewChat((v) => !v);
    if (allUsers.length === 0) {
      try {
        const list = await usersApi.list();
        setAllUsers(list);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('Failed to load users:', err);
      }
    }
  }

  async function startDirectChat(otherUserId: string) {
    if (otherUserId === user?.id) return;
    try {
      const chat = await chatsApi.createDirect(otherUserId);
      addOrUpdateChat(chat);
      setShowNewChat(false);
      router.push(`/chats/${chat.id}`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Failed to create direct chat:', err);
    }
  }

  function handleLogout() {
    logout();
    router.replace('/login');
  }

  return (
    <aside className="w-80 border-r border-slate-800 flex flex-col bg-slate-950/50">
      {/* Header */}
      <header className="flex items-center justify-between p-4 border-b border-slate-800">
        <div>
          <div className="text-base font-semibold">
            {user?.first_name || user?.username || 'You'}
          </div>
          <div className="text-xs text-slate-500">@{user?.username}</div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={openNewChatPicker}
            title="New chat"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 transition flex items-center justify-center text-lg"
          >
            ＋
          </button>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-red-600/40 transition flex items-center justify-center text-sm text-slate-400"
          >
            ⏻
          </button>
        </div>
      </header>

      {/* New chat picker */}
      {showNewChat && (
        <div className="p-3 border-b border-slate-800 bg-slate-900/40">
          <div className="text-xs text-slate-400 mb-2 px-1">
            Start a chat with…
          </div>
          <div className="space-y-1 max-h-64 overflow-y-auto">
            {allUsers
              .filter((u) => u.id !== user?.id)
              .map((u) => (
                <button
                  key={u.id}
                  onClick={() => startDirectChat(u.id)}
                  className="w-full flex items-center gap-3 px-2 py-2 rounded-md hover:bg-slate-800 text-left transition"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-xs font-semibold">
                    {initials(u.first_name, u.username)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">
                      {u.first_name || u.username}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      @{u.username}
                    </div>
                  </div>
                </button>
              ))}
            {allUsers.filter((u) => u.id !== user?.id).length === 0 && (
              <div className="text-sm text-slate-500 text-center py-4">
                No other users yet. Register another account in a different
                browser to test.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chats list */}
      <div className="flex-1 overflow-y-auto">
        {loadingChats && (
          <div className="text-center text-slate-500 py-8 text-sm">
            Loading chats…
          </div>
        )}
        {chatsError && (
          <div className="text-center text-red-400 py-8 text-sm">
            {chatsError}
          </div>
        )}
        {!loadingChats && chatList.length === 0 && !chatsError && (
          <div className="text-center text-slate-500 px-6 py-8 text-sm">
            No chats yet. Tap ＋ to start one.
          </div>
        )}

        {chatList.map((chat) => {
          const active = pathname === `/chats/${chat.id}`;
          return (
            <Link
              key={chat.id}
              href={`/chats/${chat.id}`}
              className={`flex items-center gap-3 px-4 py-3 border-b border-slate-900 hover:bg-slate-800/40 transition ${
                active ? 'bg-slate-800/60' : ''
              }`}
            >
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center font-semibold flex-shrink-0">
                {initials(
                  chat.name,
                  chat.chat_type === 'direct' ? 'DM' : 'GR',
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium truncate text-sm">
                    {chat.name ||
                      (chat.chat_type === 'direct' ? 'Direct chat' : 'Group')}
                  </div>
                  <div className="text-xs text-slate-500 flex-shrink-0">
                    {timeAgo(chat.last_message_at)}
                  </div>
                </div>
                <div className="text-xs text-slate-500 truncate mt-0.5">
                  {chat.last_message_preview || 'No messages yet'}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
