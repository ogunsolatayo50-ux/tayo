"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare, Phone, Search, UserPlus, Users, X, Check, Clock,
  RefreshCw, ChevronRight,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import AuthGuard from "@/components/auth/AuthGuard";
import UserAvatar from "@/components/ui/UserAvatar";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";

// ─── Types ───────────────────────────────────────────────────────────────────

type Contact = {
  id: string;
  name: string;
  phoneNumber: string;
  email?: string | null;
  inviteStatus: "not_invited" | "pending" | "accepted";
  contactUserId?: string | null;
  syncedAt: string;
};

type BabbleUser = {
  id: string;
  fullName: string;
  phoneNumber: string;
  username?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function readError(v: unknown, fallback: string): string {
  if (v && typeof v === "object" && "message" in v) {
    const m = (v as { message?: unknown }).message;
    if (typeof m === "string" && m.trim()) return m;
  }
  return fallback;
}

// ─── Add Contact Modal ───────────────────────────────────────────────────────

function AddContactModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim()) { setError("Phone number is required"); return; }
    setSubmitting(true); setError("");
    try {
      const res = await apiFetch("/contacts", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ phoneNumber: phone.trim(), name: name.trim() || phone.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(readError(data, "Could not add contact"));
      onAdded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add contact");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-black text-[#1F2937]">Add Contact</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]"
          >
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#374151]">Phone number</label>
            <input
              ref={inputRef}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1234567890"
              className="w-full rounded-2xl border border-[#D1D5DB] px-4 py-3 text-[#1F2937] outline-none focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#2A9FD6]/10"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#374151]">
              Name <span className="text-[#9CA3AF]">(optional)</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Display name"
              className="w-full rounded-2xl border border-[#D1D5DB] px-4 py-3 text-[#1F2937] outline-none focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#2A9FD6]/10"
            />
          </div>
          {error && (
            <p className="rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-600">{error}</p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-[#2A9FD6] py-3 font-semibold text-white transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Adding…" : "Add Contact"}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Contact Card ────────────────────────────────────────────────────────────

function ContactCard({
  contact,
  onStartChat,
  onInvite,
}: {
  contact: Contact;
  onStartChat: (userId: string, name: string) => void;
  onInvite: (contactId: string) => void;
}) {
  const isOnBabble = !!contact.contactUserId;
  const isPending = contact.inviteStatus === "pending";

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-[#E5E7EB] transition hover:ring-[#D7EEF7]">
      <UserAvatar
        name={contact.name}
        avatarUrl={undefined}
        size="md"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-[#1F2937]">{contact.name}</p>
        <p className="truncate text-sm text-[#6B7280]">{contact.phoneNumber}</p>
        {!isOnBabble && (
          <p className="mt-0.5 text-xs text-[#9CA3AF]">Not on Babble yet</p>
        )}
      </div>
      <div className="flex gap-1.5 shrink-0">
        {isOnBabble ? (
          <button
            onClick={() => onStartChat(contact.contactUserId!, contact.name)}
            title="Message"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF8FF] text-[#2A9FD6] transition hover:bg-[#D7EEF7]"
          >
            <MessageSquare size={16} />
          </button>
        ) : (
          <button
            onClick={() => onInvite(contact.id)}
            disabled={isPending}
            title={isPending ? "Invite sent" : "Invite to Babble"}
            className="flex items-center gap-1.5 rounded-xl bg-[#F3F4F6] px-3 py-2 text-xs font-semibold text-[#374151] transition hover:bg-[#E5E7EB] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? <Clock size={13} /> : <UserPlus size={13} />}
            {isPending ? "Invited" : "Invite"}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Find People Section ─────────────────────────────────────────────────────

function FindPeople() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BabbleUser[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const res = await apiFetch(`/users?q=${encodeURIComponent(q.trim())}`, { auth: true });
      const data = await res.json().catch(() => []);
      setResults(Array.isArray(data) ? data : []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value;
    setQuery(q);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(q), 350);
  }

  async function startDirectChat(userId: string, name?: string) {
    const found = results.find((u) => u.id === userId);
    const chatName = name ?? found?.fullName ?? userId;
    try {
      const res = await apiFetch("/chats", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ name: chatName, isGroup: false, members: [userId] }),
      });
      const data = await res.json().catch(() => null) as { id?: string } | null;
      if (res.ok && data?.id) router.push(`/chats/${data.id}`);
    } catch { /* ignore */ }
  }

  return (
    <div className="mt-6">
      <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-[#9CA3AF]">Find People</h2>
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
        <input
          type="search"
          value={query}
          onChange={handleChange}
          placeholder="Search by name or phone…"
          className="w-full rounded-2xl border border-[#E5E7EB] bg-white py-3 pl-10 pr-4 text-sm text-[#1F2937] outline-none focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#2A9FD6]/10"
        />
        {loading && (
          <RefreshCw size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[#9CA3AF]" />
        )}
      </div>

      {results.length > 0 && (
        <div className="mt-2 space-y-2">
          {results.map((u) => (
            <button
              key={u.id}
              onClick={() => startDirectChat(u.id, u.fullName)}
              className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-[#E5E7EB] text-left transition hover:ring-[#2A9FD6]/40"
            >
              <UserAvatar name={u.fullName} avatarUrl={u.avatarUrl} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[#1F2937]">{u.fullName}</p>
                <p className="truncate text-xs text-[#6B7280]">{u.phoneNumber}</p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-[#D1D5DB]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

function ContactsPageContent() {
  const { user } = useAuth();
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [invitingId, setInvitingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await apiFetch("/contacts", { auth: true });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(readError(data, "Could not load contacts"));
      setContacts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load contacts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleInvite(contactId: string) {
    setInvitingId(contactId);
    try {
      await apiFetch(`/contacts/${contactId}/invite`, { method: "POST", auth: true });
      setContacts((prev) =>
        prev.map((c) => c.id === contactId ? { ...c, inviteStatus: "pending" } : c),
      );
    } catch { /* ignore */ } finally {
      setInvitingId(null);
    }
  }

  async function handleStartChat(userId: string, name?: string) {
    const contact = contacts.find((c) => c.contactUserId === userId);
    const chatName = name ?? contact?.name ?? userId;
    try {
      const res = await apiFetch("/chats", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ name: chatName, isGroup: false, members: [userId] }),
      });
      const data = await res.json().catch(() => null) as { id?: string } | null;
      if (res.ok && data?.id) router.push(`/chats/${data.id}`);
    } catch { /* ignore */ }
  }

  const filtered = contacts.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phoneNumber.includes(search),
  );

  const babbleContacts = filtered.filter((c) => !!c.contactUserId);
  const otherContacts = filtered.filter((c) => !c.contactUserId);

  return (
    <AuthGuard>
      <AppShell title="Contacts">
        <div className="mx-auto max-w-2xl space-y-4">

          {/* Header row */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search contacts…"
                className="w-full rounded-2xl border border-[#E5E7EB] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#2A9FD6]/10"
              />
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 rounded-2xl bg-[#2A9FD6] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#238FC1]"
            >
              <UserPlus size={16} />
              Add
            </button>
          </div>

          {/* Content */}
          {loading ? (
            <div className="flex justify-center py-16">
              <RefreshCw size={22} className="animate-spin text-[#D1D5DB]" />
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
          ) : contacts.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-20 text-center text-[#9CA3AF]">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3F4F6]">
                <Users size={28} />
              </div>
              <div>
                <p className="font-semibold text-[#374151]">No contacts yet</p>
                <p className="mt-1 text-sm">Add a contact or search for Babble users below.</p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#2A9FD6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#238FC1]"
              >
                <UserPlus size={15} />
                Add Contact
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {babbleContacts.length > 0 && (
                <div>
                  <h2 className="mb-2.5 text-xs font-black uppercase tracking-wide text-[#9CA3AF]">
                    On Babble ({babbleContacts.length})
                  </h2>
                  <div className="space-y-2">
                    {babbleContacts.map((c) => (
                      <ContactCard
                        key={c.id}
                        contact={c}
                        onStartChat={handleStartChat}
                        onInvite={handleInvite}
                      />
                    ))}
                  </div>
                </div>
              )}

              {otherContacts.length > 0 && (
                <div>
                  <h2 className="mb-2.5 text-xs font-black uppercase tracking-wide text-[#9CA3AF]">
                    Invite to Babble ({otherContacts.length})
                  </h2>
                  <div className="space-y-2">
                    {otherContacts.map((c) => (
                      <ContactCard
                        key={c.id}
                        contact={c}
                        onStartChat={handleStartChat}
                        onInvite={handleInvite}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Find people on Babble */}
          <FindPeople />
        </div>

        {showAddModal && (
          <AddContactModal
            onClose={() => setShowAddModal(false)}
            onAdded={load}
          />
        )}
      </AppShell>
    </AuthGuard>
  );
}

export default function ContactsPage() {
  return <ContactsPageContent />;
}
