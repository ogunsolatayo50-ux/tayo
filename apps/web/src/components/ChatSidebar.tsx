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
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ApiUser[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [chatsError, setChatsError] = useState<string | null>(null);
  const [groupMode, setGroupMode] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<ApiUser[]>([]);
  const [creating, setCreating] = useState(false);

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

  function openNewChatPicker() {
    setShowNewChat((v) => !v);
    setSearchQuery('');
    setSearchResults([]);
    setGroupMode(false);
    setGroupName('');
    setSelectedMembers([]);
  }

  function toggleGroupMode() {
    setGroupMode((v) => !v);
    setSelectedMembers([]);
    setGroupName('');
  }

  function toggleMember(u: ApiUser) {
    setSelectedMembers((prev) =>
      prev.find((m) => m.id === u.id)
        ? prev.filter((m) => m.id !== u.id)
        : [...prev, u],
    );
  }

  async function createGroup() {
    if (selectedMembers.length === 0 || !groupName.trim()) return;
    setCreating(true);
    try {
      const chat = await chatsApi.createGroup(
        groupName.trim(),
        selectedMembers.map((m) => m.id),
      );
      addOrUpdateChat(chat);
      setShowNewChat(false);
      setGroupMode(false);
      setSelectedMembers([]);
      setGroupName('');
      router.push(`/chats/${chat.id}`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Failed to create group:', err);
    } finally {
      setCreating(false);
    }
  }

  // Debounced search
  useEffect(() => {
    if (!showNewChat) return;
    const q = searchQuery.trim();
    if (q.length === 0) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const results = await usersApi.search(q);
        setSearchResults(results);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('Search failed:', err);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, showNewChat]);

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
        <Link
          href="/profile"
          className="flex items-center gap-3 hover:opacity-80 transition"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center font-semibold flex-shrink-0">
            {initials(user?.first_name, user?.username ?? 'U')}
          </div>
          <div>
            <div className="text-base font-semibold">
              {user?.first_name || user?.username || 'You'}
            </div>
            <div className="text-xs text-slate-500">@{user?.username}</div>
          </div>
        </Link>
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
          <div className="flex gap-1 mb-2">
            <button
              onClick={() => setGroupMode(false)}
              className={`flex-1 text-xs px-3 py-1.5 rounded transition ${
                !groupMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-transparent text-slate-400 hover:text-white'
              }`}
            >
              Direct
            </button>
            <button
              onClick={toggleGroupMode}
              className={`flex-1 text-xs px-3 py-1.5 rounded transition ${
                groupMode
                  ? 'bg-slate-700 text-white'
                  : 'bg-transparent text-slate-400 hover:text-white'
              }`}
            >
              Group
            </button>
          </div>

          {groupMode && (
            <input
              className="input mb-2"
              placeholder="Group name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          )}

          {groupMode && selectedMembers.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {selectedMembers.map((m) => (
                <button
                  key={m.id}
                  onClick={() => toggleMember(m)}
                  className="text-xs px-2 py-1 rounded-full bg-blue-500/20 border border-blue-500/40 text-blue-300 hover:bg-blue-500/30 transition"
                >
                  {m.first_name || m.username} ✕
                </button>
              ))}
            </div>
          )}

          <input
            className="input mb-2"
            placeholder={
              groupMode
                ? 'Search to add members…'
                : 'Search by name, username, or phone…'
            }
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          <div className="space-y-1 max-h-64 overflow-y-auto">
            {searchResults.map((u) => {
              const selected = selectedMembers.some((m) => m.id === u.id);
              return (
                <button
                  key={u.id}
                  onClick={() =>
                    groupMode ? toggleMember(u) : startDirectChat(u.id)
                  }
                  className={`w-full flex items-center gap-3 px-2 py-2 rounded-md text-left transition ${
                    selected ? 'bg-blue-500/15' : 'hover:bg-slate-800'
                  }`}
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
                  {groupMode && selected && (
                    <span className="text-blue-400 text-xs">✓</span>
                  )}
                </button>
              );
            })}
            {searchQuery.trim().length > 0 && searchResults.length === 0 && (
              <div className="text-sm text-slate-500 text-center py-4">
                No matches for &quot;{searchQuery}&quot;
              </div>
            )}
            {searchQuery.trim().length === 0 && !groupMode && (
              <div className="text-sm text-slate-500 text-center py-4">
                Type a name, username, or phone number.
              </div>
            )}
            {searchQuery.trim().length === 0 && groupMode && selectedMembers.length === 0 && (
              <div className="text-sm text-slate-500 text-center py-4">
                Search to add members to your group.
              </div>
            )}
          </div>

          {groupMode && (
            <button
              onClick={createGroup}
              disabled={
                !groupName.trim() ||
                selectedMembers.length === 0 ||
                creating
              }
              className="btn-primary w-full mt-2 text-sm"
            >
              {creating
                ? 'Creating…'
                : `Create group${
                    selectedMembers.length > 0
                      ? ` (${selectedMembers.length})`
                      : ''
                  }`}
            </button>
          )}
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
                  <div
                    className={`truncate text-sm ${
                      (chat.unread_count ?? 0) > 0
                        ? 'font-semibold text-white'
                        : 'font-medium'
                    }`}
                  >
                    {chat.name ||
                      (chat.chat_type === 'direct' ? 'Direct chat' : 'Group')}
                  </div>
                  <div className="text-xs text-slate-500 flex-shrink-0">
                    {timeAgo(chat.last_message_at)}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <div
                    className={`text-xs truncate ${
                      (chat.unread_count ?? 0) > 0
                        ? 'text-slate-300'
                        : 'text-slate-500'
                    }`}
                  >
                    {chat.last_message_preview || 'No messages yet'}
                  </div>
                  {(chat.unread_count ?? 0) > 0 && (
                    <span className="text-xs bg-blue-500 text-white rounded-full min-w-[20px] h-5 px-1.5 flex items-center justify-center font-medium flex-shrink-0">
                      {chat.unread_count! > 99 ? '99+' : chat.unread_count}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
