"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing,
  Video, RefreshCw, Clock,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import AuthGuard from "@/components/auth/AuthGuard";
import UserAvatar from "@/components/ui/UserAvatar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";

// ─── Types ───────────────────────────────────────────────────────────────────

type CallSession = {
  id: string;
  callId: string;
  chatId: string;
  callerId: string;
  receiverId: string;
  callType: "audio" | "video" | "conference";
  status: "ringing" | "accepted" | "rejected" | "ended" | "expired" | "missed";
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  callerName?: string;
  receiverName?: string;
  callerAvatar?: string | null;
  receiverAvatar?: string | null;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDuration(startedAt: string | null, endedAt: string | null): string {
  if (!startedAt || !endedAt) return "";
  const secs = Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000);
  if (secs < 60) return `${secs}s`;
  const m = Math.floor(secs / 60), s = secs % 60;
  if (m < 60) return `${m}m ${s}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
  if (diffDays === 0) return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// ─── Call Card ───────────────────────────────────────────────────────────────

function CallCard({ call, currentUserId, onCallBack }: {
  call: CallSession;
  currentUserId: string;
  onCallBack: (chatId: string, type: CallSession["callType"]) => void;
}) {
  const isOutgoing = call.callerId === currentUserId;
  const isMissed = call.status === "missed" || (call.status === "expired" && !isOutgoing);
  const otherName = isOutgoing ? (call.receiverName ?? "Unknown") : (call.callerName ?? "Unknown");
  const otherAvatar = isOutgoing ? call.receiverAvatar : call.callerAvatar;
  const duration = formatDuration(call.startedAt, call.endedAt);

  const StatusIcon = isMissed ? PhoneMissed : isOutgoing ? PhoneOutgoing : PhoneIncoming;
  const statusColor = isMissed ? "text-red-500" : isOutgoing ? "text-[#6B7280]" : "text-emerald-500";

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-[#E5E7EB]">
      <UserAvatar name={otherName} avatarUrl={otherAvatar} size="md" />

      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-[#1F2937]">{otherName}</p>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6B7280]">
          <StatusIcon size={12} className={statusColor} />
          <span className={isMissed ? "text-red-500 font-medium" : ""}>
            {isMissed ? "Missed" : isOutgoing ? "Outgoing" : "Incoming"}
          </span>
          {call.callType === "video" && <Video size={11} className="text-[#9CA3AF]" />}
          {duration && (
            <>
              <span>·</span>
              <Clock size={11} />
              <span>{duration}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        <span className="text-xs text-[#9CA3AF]">{formatTime(call.createdAt)}</span>
        <button
          onClick={() => onCallBack(call.chatId, call.callType)}
          title="Call back"
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF8FF] text-[#2A9FD6] transition hover:bg-[#D7EEF7]"
        >
          {call.callType === "video" ? <Video size={14} /> : <Phone size={14} />}
        </button>
      </div>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

function CallsPageContent() {
  const { user } = useAuth();
  const router = useRouter();
  const [calls, setCalls] = useState<CallSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "missed" | "video">("all");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await apiFetch("/calls/history", { auth: true });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error("Could not load call history");
      setCalls(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load calls");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function handleCallBack(chatId: string, type: CallSession["callType"]) {
    router.push(`/chats/${chatId}?call=${type}`);
  }

  const filtered = calls.filter((c) => {
    if (filter === "missed") {
      return c.status === "missed" || (c.status === "expired" && c.callerId !== user?.id);
    }
    if (filter === "video") return c.callType === "video";
    return true;
  });

  const FILTERS = [
    { key: "all",    label: "All"    },
    { key: "missed", label: "Missed" },
    { key: "video",  label: "Video"  },
  ] as const;

  return (
    <AuthGuard>
      <AppShell title="Calls">
        <div className="mx-auto max-w-2xl space-y-4">

          {/* Filter tabs */}
          <div className="flex gap-2">
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={[
                  "rounded-2xl px-4 py-2 text-sm font-semibold transition",
                  filter === key
                    ? "bg-[#2A9FD6] text-white"
                    : "bg-white text-[#6B7280] ring-1 ring-[#E5E7EB] hover:bg-[#F8FAFC]",
                ].join(" ")}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <RefreshCw size={22} className="animate-spin text-[#D1D5DB]" />
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-20 text-center text-[#9CA3AF]">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3F4F6]">
                <Phone size={28} />
              </div>
              <div>
                <p className="font-semibold text-[#374151]">
                  {filter === "all" ? "No calls yet" : `No ${filter} calls`}
                </p>
                <p className="mt-1 text-sm">Start a call from any conversation.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((call) => (
                <CallCard
                  key={call.id}
                  call={call}
                  currentUserId={user?.id ?? ""}
                  onCallBack={handleCallBack}
                />
              ))}
            </div>
          )}
        </div>
      </AppShell>
    </AuthGuard>
  );
}

export default function CallsPage() {
  return <CallsPageContent />;
}
