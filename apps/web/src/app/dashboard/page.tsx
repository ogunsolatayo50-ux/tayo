"use client";

import { useEffect, useState } from "react";
import {
  MessageSquare, Users, BookOpen, Phone, TrendingUp, RefreshCw,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import AuthGuard from "@/components/auth/AuthGuard";
import UserAvatar from "@/components/ui/UserAvatar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";

// ─── Types ───────────────────────────────────────────────────────────────────

type Stats = {
  totalChats: number;
  totalMessages: number;
  totalContacts: number;
  activeStories: number;
};

type RecentChat = {
  id: string;
  name: string;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  isGroup: boolean;
};

// ─── Stat Card ───────────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  loading,
}: {
  icon: React.ElementType;
  label: string;
  value: number | null;
  color: string;
  loading: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
      <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${color}`}>
        <Icon size={22} className="text-white" />
      </div>
      <div>
        <p className="text-sm font-medium text-[#6B7280]">{label}</p>
        {loading ? (
          <div className="mt-2 h-8 w-16 animate-pulse rounded-xl bg-[#F3F4F6]" />
        ) : (
          <p className="mt-1 text-3xl font-black text-[#1F2937]">
            {value !== null ? value.toLocaleString() : "—"}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Recent Chats ─────────────────────────────────────────────────────────────

function RecentChats({ chats, loading }: { chats: RecentChat[]; loading: boolean }) {
  function timeAgo(iso: string | null | undefined): string {
    if (!iso) return "";
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const h = Math.floor(mins / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }

  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-base font-black text-[#1F2937]">Recent Conversations</h2>
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="h-10 w-10 animate-pulse rounded-full bg-[#F3F4F6]" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-32 animate-pulse rounded-lg bg-[#F3F4F6]" />
                <div className="h-3 w-48 animate-pulse rounded-lg bg-[#F3F4F6]" />
              </div>
            </div>
          ))}
        </div>
      ) : chats.length === 0 ? (
        <p className="py-6 text-center text-sm text-[#9CA3AF]">No conversations yet.</p>
      ) : (
        <div className="space-y-1">
          {chats.map((chat) => (
            <a
              key={chat.id}
              href={`/chats/${chat.id}`}
              className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-[#F8FAFC]"
            >
              <UserAvatar
                name={chat.name}
                avatarUrl={undefined}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#1F2937]">{chat.name}</p>
                {chat.lastMessage && (
                  <p className="truncate text-xs text-[#9CA3AF]">{chat.lastMessage}</p>
                )}
              </div>
              {chat.lastMessageAt && (
                <span className="shrink-0 text-xs text-[#C4C9D4]">{timeAgo(chat.lastMessageAt)}</span>
              )}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

function DashboardContent() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentChats, setRecentChats] = useState<RecentChat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [chatsRes, contactsRes, storiesRes] = await Promise.all([
          apiFetch("/chats?limit=6", { auth: true }),
          apiFetch("/contacts?limit=1", { auth: true }),
          apiFetch("/stories/mine", { auth: true }),
        ]);

        const chatsData = await chatsRes.json().catch(() => ({ chats: [], total: 0 })) as {
          chats?: RecentChat[];
          total?: number;
        } | RecentChat[];

        const contactsData = await contactsRes.json().catch(() => []) as unknown[];
        const storiesData = await storiesRes.json().catch(() => []) as unknown[];

        // Handle both paginated {chats, total} and plain array responses
        const chatList: RecentChat[] = Array.isArray(chatsData)
          ? chatsData
          : (chatsData.chats ?? []);
        const chatTotal = Array.isArray(chatsData)
          ? chatsData.length
          : (chatsData.total ?? chatsData.chats?.length ?? 0);

        setRecentChats(chatList.slice(0, 5));
        setStats({
          totalChats: chatTotal,
          totalMessages: 0,
          totalContacts: Array.isArray(contactsData) ? contactsData.length : 0,
          activeStories: Array.isArray(storiesData) ? storiesData.length : 0,
        });
      } catch {
        // Stats unavailable — still show page
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const STAT_CARDS = [
    { icon: MessageSquare, label: "Chats",    value: stats?.totalChats    ?? null, color: "bg-[#2A9FD6]" },
    { icon: Users,         label: "Contacts", value: stats?.totalContacts ?? null, color: "bg-[#127C71]" },
    { icon: BookOpen,      label: "Stories",  value: stats?.activeStories ?? null, color: "bg-violet-500" },
    { icon: Phone,         label: "Calls",    value: null,                         color: "bg-amber-500"  },
  ];

  return (
    <AuthGuard>
      <AppShell title="Dashboard">
        <div className="mx-auto max-w-4xl space-y-6">

          {/* Welcome */}
          <div className="flex items-center gap-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
            <UserAvatar
              name={user?.fullName ?? ""}
              avatarUrl={user?.avatarUrl}
              size={52}
            />
            <div>
              <p className="text-sm font-medium text-[#6B7280]">{greeting},</p>
              <h1 className="text-xl font-black text-[#1F2937]">
                {user?.fullName ?? "Welcome back"}
              </h1>
              {user?.phoneNumber && (
                <p className="text-xs text-[#9CA3AF]">{user.phoneNumber}</p>
              )}
            </div>
            <div className="ml-auto flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-emerald-700">Online</span>
            </div>
          </div>

          {/* Stats grid */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {STAT_CARDS.map((card) => (
              <StatCard key={card.label} {...card} loading={loading} />
            ))}
          </div>

          {/* Recent chats */}
          <RecentChats chats={recentChats} loading={loading} />

          {/* Quick actions */}
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { href: "/chats",    icon: MessageSquare, label: "Open Chats",    bg: "bg-[#EFF8FF] text-[#2A9FD6]" },
              { href: "/contacts", icon: Users,         label: "My Contacts",   bg: "bg-[#EFFFFD] text-[#127C71]" },
              { href: "/stories",  icon: BookOpen,      label: "View Stories",  bg: "bg-violet-50 text-violet-600" },
            ].map(({ href, icon: Icon, label, bg }) => (
              <a
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-2xl p-4 font-semibold text-sm transition hover:opacity-80 ${bg}`}
              >
                <Icon size={18} />
                {label}
              </a>
            ))}
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}

export default function DashboardPage() {
  return <DashboardContent />;
}
