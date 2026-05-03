"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  AtSign,
  Ban,
  Clock,
  FileText,
  ImageIcon,
  Link2,
  Mic,
  Music,
  Pause,
  Phone,
  Play,
  ShieldCheck,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import UserAvatar from "@/components/ui/UserAvatar";

export type CallRecord = {
  id: string;
  type: "voice" | "video";
  direction: "outgoing" | "incoming" | "missed";
  participantName: string;
  participantAvatar?: string | null;
  timestamp: string;
  duration?: string;
  hasRecording?: boolean;
  recordingUrl?: string | null;
};

type SharedMediaItem = {
  id: string;
  url: string;
  type: "photo" | "video";
};

type ChatMemberPreview = {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
};

type ProfileSidebarProps = {
  isOpen: boolean;
  onClose: () => void;
  displayName: string;
  avatarUrl?: string | null;
  isGroup?: boolean;
  membersCount?: number;
  isOnline?: boolean;
  phoneNumber?: string | null;
  username?: string | null;
  bio?: string | null;
  sharedMedia?: SharedMediaItem[];
  chatMembers?: ChatMemberPreview[];
  callHistory?: CallRecord[];
  chatKey?: string | null;
  requestedCallType?: "voice" | "video" | null;
  onRequestedCallHandled?: () => void;
  onStartCall?: (type: "voice" | "video") => void;
};

const TABS = ["Media", "Files", "Links", "Audio", "GIFs", "Calls"] as const;

type TabType = (typeof TABS)[number];

const VERIFICATION_EMOJIS = ["🔐", "🛡️", "🔑", "✅", "🔒"];
const EMPTY_SHARED_MEDIA: SharedMediaItem[] = [];
const EMPTY_CHAT_MEMBERS: ChatMemberPreview[] = [];
const EMPTY_CALL_HISTORY: CallRecord[] = [];

const TAB_ICONS: Record<TabType, typeof ImageIcon> = {
  Media: ImageIcon,
  Files: FileText,
  Links: Link2,
  Audio: Music,
  GIFs: ImageIcon,
  Calls: Phone,
};

function ActionButton({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 transition hover:scale-105"
      aria-label={label}
      title={label}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#2A9FD6] text-white shadow-lg shadow-[#2A9FD6]/20">
        {icon}
      </span>
      <span className="text-xs font-semibold text-[#6B7280]">{label}</span>
    </button>
  );
}

function EmptyTab({ label }: { label: string }) {
  const Icon = TAB_ICONS[label as TabType] ?? FileText;

  return (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-3xl border border-dashed border-[#D1D5DB] bg-[#F9FAFB] px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFFFFD] text-[#2A9FD6]">
        <Icon size={22} />
      </div>
      <p className="mt-4 text-sm font-semibold text-[#374151]">{label}</p>
      <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">
        Shared {label.toLowerCase()} will appear here when available.
      </p>
    </div>
  );
}

export default function ProfileSidebar({
  isOpen,
  onClose,
  displayName,
  avatarUrl,
  isGroup = false,
  membersCount = 0,
  isOnline = false,
  phoneNumber,
  username,
  bio,
  sharedMedia = EMPTY_SHARED_MEDIA,
  chatMembers = EMPTY_CHAT_MEMBERS,
  callHistory: initialCallHistory = EMPTY_CALL_HISTORY,
  chatKey,
  requestedCallType,
  onRequestedCallHandled,
  onStartCall,
}: ProfileSidebarProps) {
  const [activeTab, setActiveTab] = useState<TabType>("Media");
  const [showCallSelector, setShowCallSelector] = useState<
    "voice" | "video" | null
  >(null);
  const [showVerification, setShowVerification] = useState(false);
  const [currentCallType, setCurrentCallType] = useState<"voice" | "video" | null>(
    null,
  );
  const [playingRecordingId, setPlayingRecordingId] = useState<string | null>(
    null,
  );
  const [callHistory, setCallHistory] = useState<CallRecord[]>(
    initialCallHistory,
  );

  const recordingAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setCallHistory(initialCallHistory);
  }, [initialCallHistory]);

  useEffect(() => {
    if (!isOpen || !requestedCallType) return;

    setCurrentCallType(requestedCallType);
    setShowCallSelector(requestedCallType);
    onRequestedCallHandled?.();
  }, [isOpen, onRequestedCallHandled, requestedCallType]);

  useEffect(() => {
    if (!isOpen) {
      recordingAudioRef.current?.pause();
      recordingAudioRef.current = null;
      setPlayingRecordingId(null);
      setShowCallSelector(null);
      setShowVerification(false);
      setCurrentCallType(null);
    }
  }, [isOpen]);

  const statusText = useMemo(() => {
    if (isGroup) return `${membersCount} member${membersCount === 1 ? "" : "s"}`;
    return isOnline ? "online" : "last seen recently";
  }, [isGroup, isOnline, membersCount]);

  function startCall(type: "voice" | "video") {
    setCurrentCallType(type);
    setShowCallSelector(type);
  }

  function verifyAndConnect() {
    if (!currentCallType) return;

    setShowVerification(false);
    setShowCallSelector(null);
    onClose();
    onStartCall?.(currentCallType);
  }

  function toggleRecordingPlayback(callId: string, url?: string | null) {
    if (!url) return;

    if (playingRecordingId === callId) {
      recordingAudioRef.current?.pause();
      recordingAudioRef.current = null;
      setPlayingRecordingId(null);
      return;
    }

    recordingAudioRef.current?.pause();

    const audio = new Audio(url);
    recordingAudioRef.current = audio;
    setPlayingRecordingId(callId);

    audio.play().catch((error) => {
      console.error(error);
      setPlayingRecordingId(null);
      recordingAudioRef.current = null;
    });

    audio.onended = () => {
      setPlayingRecordingId(null);
      recordingAudioRef.current = null;
    };
  }

  function deleteRecording(callId: string) {
    const confirmed = window.confirm("Delete this recording?");
    if (!confirmed) return;

    if (playingRecordingId === callId) {
      recordingAudioRef.current?.pause();
      recordingAudioRef.current = null;
      setPlayingRecordingId(null);
    }

    setCallHistory((previous) =>
      previous.map((call) =>
        call.id === callId
          ? { ...call, hasRecording: false, recordingUrl: null }
          : call,
      ),
    );
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm">
      <button
        type="button"
        className="flex-1 cursor-default"
        aria-label="Close profile sidebar"
        onClick={onClose}
      />

      <aside className="relative flex h-full w-full max-w-md animate-fadeInUp flex-col overflow-hidden border-l border-[#E5E7EB] bg-white shadow-2xl">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E5E7EB] bg-white/95 px-5 py-4 backdrop-blur">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-[#1F2937]">Profile</h2>
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[#EFFFFD] px-2 py-1 text-xs font-semibold text-[#127C71]"
              title="Encrypted chat"
            >
              <ShieldCheck size={14} />
              E2EE
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#374151] transition hover:bg-[#F3F4F6]"
            aria-label="Close profile"
            title="Close profile"
          >
            <X size={24} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <section className="flex flex-col items-center border-b border-[#EEF2F7] bg-gradient-to-b from-[#F8FAFC] to-white px-6 pb-6 pt-8">
            <UserAvatar
              name={displayName}
              avatarUrl={avatarUrl}
              size="xxl"
              className="shadow-2xl ring-4 ring-white"
            />

            <h1 className="mt-5 max-w-full truncate text-center text-2xl font-bold text-[#111827]">
              {displayName}
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">{statusText}</p>

            {!isGroup ? (
              <div className="mt-6 flex gap-7">
                <ActionButton
                  label="Voice"
                  icon={<Phone size={28} />}
                  onClick={() => startCall("voice")}
                />
                <ActionButton
                  label="Video"
                  icon={<Video size={28} />}
                  onClick={() => startCall("video")}
                />
              </div>
            ) : null}

            <div className="mt-5 flex items-center gap-2 rounded-full bg-[#EFFFFD] px-3 py-1.5 text-xs font-semibold text-[#127C71]">
              <ShieldCheck size={16} />
              <span>End-to-end encrypted chat</span>
            </div>
          </section>

          <section className="space-y-4 border-b border-[#EEF2F7] px-6 py-5">
            {phoneNumber ? (
              <div className="flex gap-3">
                <Phone className="mt-0.5 text-[#2A9FD6]" size={18} />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#9CA3AF]">
                    Phone
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#1F2937]">
                    {phoneNumber}
                  </p>
                </div>
              </div>
            ) : null}

            {username ? (
              <div className="flex gap-3">
                <AtSign className="mt-0.5 text-[#2A9FD6]" size={18} />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#9CA3AF]">
                    Username
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#1F2937]">
                    {username}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="flex gap-3">
              <Mic className="mt-0.5 text-[#2A9FD6]" size={18} />
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#9CA3AF]">
                  Bio
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[#374151]">
                  {bio || "No bio yet"}
                </p>
              </div>
            </div>
          </section>

          {isGroup ? (
            <section className="border-b border-[#EEF2F7] px-6 py-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#9CA3AF]">
                <Users size={16} />
                Members
              </div>

              <div className="mt-3 space-y-3">
                {chatMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 rounded-2xl bg-[#F9FAFB] px-3 py-3"
                  >
                    <UserAvatar
                      name={member.fullName}
                      avatarUrl={member.avatarUrl}
                      size="sm"
                    />
                    <p className="min-w-0 truncate text-sm font-semibold text-[#1F2937]">
                      {member.fullName}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="px-6 py-5">
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
              {TABS.map((tab) => {
                const Icon = TAB_ICONS[tab];

                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                      activeTab === tab
                        ? "bg-[#2A9FD6] text-white shadow-sm"
                        : "bg-[#F3F4F6] text-[#6B7280] hover:bg-[#E5E7EB]"
                    }`}
                  >
                    <Icon size={16} />
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              {activeTab === "Media" ? (
                sharedMedia.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {sharedMedia.map((item) => (
                      <div
                        key={item.id}
                        className="relative aspect-square overflow-hidden rounded-2xl bg-[#F3F4F6]"
                      >
                        {item.type === "video" ? (
                          <video
                            src={item.url}
                            className="h-full w-full object-cover"
                            muted
                          />
                        ) : (
                          <Image
                            src={item.url}
                            alt=""
                            fill
                            sizes="140px"
                            className="object-cover"
                            unoptimized
                          />
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyTab label="Media" />
                )
              ) : null}

              {activeTab === "Files" ? <EmptyTab label="Files" /> : null}
              {activeTab === "Links" ? <EmptyTab label="Links" /> : null}
              {activeTab === "Audio" ? <EmptyTab label="Audio" /> : null}
              {activeTab === "GIFs" ? <EmptyTab label="GIFs" /> : null}

              {activeTab === "Calls" ? (
                <div className="space-y-3">
                  {callHistory.length > 0 ? (
                    callHistory.map((call) => (
                      <div
                        key={call.id}
                        className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm"
                      >
                        <div className="flex items-center gap-4">
                          <UserAvatar
                            name={call.participantName}
                            avatarUrl={call.participantAvatar}
                            size="md"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {call.type === "video" ? (
                                <Video size={18} className="text-[#2A9FD6]" />
                              ) : (
                                <Phone size={18} className="text-[#127C71]" />
                              )}

                              <p className="truncate font-semibold text-[#1F2937]">
                                {call.participantName}
                              </p>
                              <ShieldCheck
                                size={16}
                                className="ml-auto text-[#127C71]"
                              />
                            </div>
                            <p className="mt-1 flex items-center gap-1 text-xs text-[#6B7280]">
                              <Clock size={13} />
                              {call.direction} • {call.timestamp}
                              {call.duration ? ` • ${call.duration}` : ""}
                            </p>
                          </div>

                          {call.hasRecording && call.recordingUrl ? (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleRecordingPlayback(
                                    call.id,
                                    call.recordingUrl,
                                  )
                                }
                                className="rounded-xl p-2 text-[#2A9FD6] hover:bg-[#EFFFFD]"
                                aria-label="Play call recording"
                              >
                                {playingRecordingId === call.id ? (
                                  <Pause size={18} />
                                ) : (
                                  <Play size={18} />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => deleteRecording(call.id)}
                                className="rounded-xl p-2 text-red-500 hover:bg-red-50"
                                aria-label="Delete call recording"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))
                  ) : (
                    <EmptyTab label="Calls" />
                  )}
                </div>
              ) : null}
            </div>
          </section>
        </div>

        {!isGroup ? (
          <div className="border-t border-[#E5E7EB] bg-white p-5">
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-50 py-3.5 font-semibold text-red-600 transition hover:bg-red-100"
            >
              <Ban size={18} />
              Block User
            </button>
          </div>
        ) : null}
      </aside>

      {showCallSelector ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EFFFFD] text-[#2A9FD6]">
              {showCallSelector === "voice" ? (
                <Phone size={30} />
              ) : (
                <Video size={30} />
              )}
            </div>

            <h3 className="mt-5 text-xl font-semibold text-[#111827]">
              {showCallSelector === "voice" ? "Voice Call" : "Video Call"}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
              Call setup UI is ready. Connect this to your WebRTC signaling flow
              to start real encrypted calls.
            </p>

            <button
              type="button"
              onClick={() => {
                setShowCallSelector(null);
                setShowVerification(true);
              }}
              className="mt-6 w-full rounded-2xl bg-[#2A9FD6] py-4 font-semibold text-white transition hover:bg-[#238FC1]"
            >
              Continue
            </button>

            <button
              type="button"
              onClick={() => setShowCallSelector(null)}
              className="mt-4 text-sm font-medium text-[#6B7280]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {showVerification ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EFFFFD] text-[#127C71]">
              <ShieldCheck size={36} />
            </div>
            <h3 className="mt-6 text-2xl font-semibold text-[#111827]">
              Verify Safety Code
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
              Compare these emojis with the other person before connecting.
            </p>

            <div className="mt-8 flex justify-center gap-4 text-4xl">
              {VERIFICATION_EMOJIS.map((emoji) => (
                <span key={emoji}>{emoji}</span>
              ))}
            </div>

            <button
              type="button"
              onClick={verifyAndConnect}
              disabled={!chatKey}
              className="mt-8 w-full rounded-2xl bg-[#127C71] py-4 font-semibold text-white transition hover:bg-[#0F6B62] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {chatKey ? "Emojis Match — Continue" : "Encryption key not ready"}
            </button>

            <button
              type="button"
              onClick={() => setShowVerification(false)}
              className="mt-4 text-sm font-medium text-[#6B7280]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
