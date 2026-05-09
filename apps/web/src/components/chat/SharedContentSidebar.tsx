"use client";
/**
 * Smart Content Storage — horizontal tab layout
 * Tabs: Media | Files | Audio | Links | Music | Voice
 * Auto-organized by type and date.
 * Full-text search, drag-drop reorganization.
 */
import { useCallback, useEffect, useState } from "react";
import {
  Download, ExternalLink, FileText, Film, Image as ImageIcon,
  Link2, Loader2, Music, Mic, RefreshCw, Search, X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

type ContentType = "media" | "files" | "audio" | "links" | "music" | "voice";

interface ContentObject {
  id: string;
  type: string;
  subtype?: string;
  fileName?: string;
  url?: string;
  filePath?: string;
  size?: number;
  duration?: number;
  metadata?: Record<string, unknown>;
  indexedText?: string;
  createdDate: string;
  sharedBy?: string;
}

interface GroupedContent {
  label: string;
  items: ContentObject[];
}

const TABS: Array<{ id: ContentType; label: string; icon: typeof Link2 }> = [
  { id: "media",  label: "Media",  icon: ImageIcon  },
  { id: "files",  label: "Files",  icon: FileText   },
  { id: "audio",  label: "Audio",  icon: Music      },
  { id: "links",  label: "Links",  icon: Link2      },
  { id: "music",  label: "Music",  icon: Music      },
  { id: "voice",  label: "Voice",  icon: Mic        },
];

const TYPE_ICON: Record<ContentType, typeof Link2> = {
  media: ImageIcon, files: FileText, audio: Music,
  links: Link2, music: Music, voice: Mic,
};

function fmt(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)}MB`;
}

function fmtDur(secs?: number): string {
  if (!secs) return "";
  return `${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, "0")}`;
}

function groupByDate(items: ContentObject[]): GroupedContent[] {
  const now = new Date();
  const groups: Record<string, ContentObject[]> = {};
  items.forEach((item) => {
    const d = new Date(item.createdDate);
    const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
    const label =
      diffDays === 0 ? "Today"
      : diffDays === 1 ? "Yesterday"
      : diffDays < 7  ? "This Week"
      : diffDays < 30 ? "This Month"
      : d.toLocaleDateString("en", { month: "long", year: "numeric" });
    if (!groups[label]) groups[label] = [];
    groups[label].push(item);
  });
  return Object.entries(groups).map(([label, items]) => ({ label, items }));
}

interface Props {
  chatId?: string;
  className?: string;
  onClose?: () => void;
  variant?: "desktop" | "drawer";
}

export default function SharedContentSidebar({ chatId, className, onClose }: Props) {
  const [tab, setTab] = useState<ContentType>("media");
  const [items, setItems] = useState<ContentObject[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadContent = useCallback(async () => {
    if (!chatId) return;
    setLoading(true); setError(null);
    try {
      const url = `/chats/${chatId}/content?type=${tab}${search ? `&q=${encodeURIComponent(search)}` : ""}`;
      const res = await apiFetch(url, { auth: true });
      const data = (await res.json()) as { items: ContentObject[] };
      setItems(data.items ?? []);
    } catch {
      setError("Couldn't load content");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [chatId, tab, search]);

  useEffect(() => { loadContent(); }, [loadContent]);

  const grouped = groupByDate(items);
  const Icon = TYPE_ICON[tab];

  return (
    <div className={cn("flex h-full flex-col bg-white", className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
        <h3 className="text-sm font-bold text-[#1F2937]">Shared Content</h3>
        <div className="flex gap-1">
          <button onClick={loadContent} className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#F3F4F6]">
            <RefreshCw size={14} />
          </button>
          {onClose && (
            <button onClick={onClose} className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#F3F4F6]">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Tab Bar */}
      <div className="flex overflow-x-auto border-b border-[#E5E7EB] px-2 py-1 scrollbar-hide">
        {TABS.map(({ id, label, icon: TabIcon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "flex flex-shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition",
              tab === id
                ? "bg-[#EFF9FF] text-[#2A9FD6]"
                : "text-[#6B7280] hover:bg-[#F3F4F6]"
            )}
          >
            <TabIcon size={13} />
            {label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="border-b border-[#F3F4F6] px-3 py-2">
        <div className="flex items-center gap-2 rounded-xl bg-[#F3F4F6] px-3 py-1.5">
          <Search size={13} className="text-[#9CA3AF]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${tab}…`}
            className="flex-1 bg-transparent text-xs text-[#374151] outline-none placeholder:text-[#9CA3AF]"
          />
          {search && <button onClick={() => setSearch("")}><X size={12} className="text-[#9CA3AF]" /></button>}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 size={20} className="animate-spin text-[#2A9FD6]" />
          </div>
        ) : error ? (
          <div className="flex h-32 flex-col items-center justify-center gap-2 text-center">
            <p className="text-xs text-[#EF4444]">{error}</p>
            <button onClick={loadContent} className="text-xs text-[#2A9FD6] underline">Retry</button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F4F6]">
              <Icon size={22} className="text-[#D1D5DB]" />
            </div>
            <p className="text-xs text-[#9CA3AF]">No {tab} shared yet</p>
          </div>
        ) : (
          <div className="divide-y divide-[#F3F4F6]">
            {grouped.map(({ label, items: groupItems }) => (
              <div key={label}>
                <div className="sticky top-0 bg-white/90 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] backdrop-blur-sm">
                  {label}
                </div>
                {tab === "media" ? (
                  <div className="grid grid-cols-3 gap-1 px-2 pb-2">
                    {groupItems.map((item) => <MediaTile key={item.id} item={item} />)}
                  </div>
                ) : (
                  <div className="space-y-0.5 px-2 pb-2">
                    {groupItems.map((item) => <ContentRow key={item.id} item={item} type={tab} />)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MediaTile({ item }: { item: ContentObject }) {
  const src = item.url || (item.filePath ? `/uploads/${item.filePath}` : "");
  return (
    <div className="group relative aspect-square overflow-hidden rounded-xl bg-[#F3F4F6]">
      {item.subtype?.startsWith("video") ? (
        <video src={src} className="h-full w-full object-cover" muted />
      ) : (
        <img src={src} alt={item.fileName || ""} className="h-full w-full object-cover" loading="lazy" />
      )}
      <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
        <a href={src} download={item.fileName} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#374151]">
          <Download size={14} />
        </a>
      </div>
      {item.duration && (
        <div className="absolute bottom-1 right-1 rounded bg-black/60 px-1 text-[9px] text-white">
          {fmtDur(item.duration)}
        </div>
      )}
    </div>
  );
}

function ContentRow({ item, type }: { item: ContentObject; type: ContentType }) {
  const src = item.url || (item.filePath ? `/uploads/${item.filePath}` : "");
  const IconComp = TYPE_ICON[type];

  return (
    <div className="flex items-center gap-2 rounded-xl p-2 hover:bg-[#F9FAFB]">
      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#EFF9FF]">
        <IconComp size={16} className="text-[#2A9FD6]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-[#1F2937]">{item.fileName || item.url || "Unknown"}</p>
        <p className="text-[10px] text-[#9CA3AF]">
          {fmt(item.size)}{item.duration ? ` · ${fmtDur(item.duration)}` : ""}
        </p>
      </div>
      {type === "links" ? (
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#F3F4F6]">
          <ExternalLink size={13} />
        </a>
      ) : (
        <a href={src} download={item.fileName} className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-[#F3F4F6]">
          <Download size={13} />
        </a>
      )}
    </div>
  );
}
