"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Music,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { API_BASE_URL, apiFetch, apiUrl } from "@/lib/api";
import { getStoredAccessToken } from "@/lib/auth-storage";

type SharedContentTab = "media" | "files" | "audio";

type SharedMessage = {
  id: string;
  chatId?: string;
  chatName?: string;
  content: string;
  sender: string;
  senderId?: string | null;
  fileName?: string | null;
  type?: string;
  mediaStorageKey?: string | null;
  mediaMimeType?: string | null;
  mediaSize?: number | null;
  createdAt: string;
  savedAt?: string;
  isDeleted?: boolean;
};

type MessagesPage = {
  messages?: SharedMessage[];
};

type SharedChat = {
  id: string;
  name: string;
  createdAt?: string | null;
  lastMessageAt?: string | null;
};

type SharedContentSidebarProps = {
  chatId?: string;
  className?: string;
  variant?: "full" | "desktop" | "drawer";
};

const SHARED_TABS: Array<{ id: SharedContentTab; label: string }> = [
  { id: "media", label: "Media" },
  { id: "files", label: "Files" },
  { id: "audio", label: "Audio" },
];

function formatFileSize(size?: number | null) {
  if (!size || !Number.isFinite(size) || size <= 0) return "Unknown size";

  const units = ["B", "KB", "MB", "GB"];
  let value = size;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatSharedDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

function normalizeMediaUrl(url: string) {
  if (url.startsWith("http://localhost:4000")) {
    return url.replace("http://localhost:4000", API_BASE_URL);
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  return apiUrl(url);
}

function getSharedType(message: SharedMessage): SharedContentTab | "video" | null {
  if (message.type === "image") return "media";
  if (message.type === "video") return "video";
  if (message.type === "audio") return "audio";
  if (message.type === "file") return "files";
  return null;
}

function isLegacyEncryptedTextPayload(value: string) {
  try {
    const parsed = JSON.parse(value) as { type?: string };
    return parsed.type === "encrypted-text";
  } catch {
    return false;
  }
}

function getTextPreview(content: string) {
  if (isLegacyEncryptedTextPayload(content)) return "Legacy encrypted message";
  return content.trim();
}

function matchesQuery(message: SharedMessage, query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  return [
    message.fileName,
    message.chatName,
    message.sender,
    message.mediaMimeType,
    getTextPreview(message.content),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(normalizedQuery);
}

async function fetchMediaBlob(url: string) {
  const token = getStoredAccessToken();
  const response = await fetch(normalizeMediaUrl(url), {
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : undefined,
  });

  if (!response.ok) {
    throw new Error("Could not load shared content.");
  }

  return response.blob();
}

async function openSharedContent(item: SharedMessage) {
  if (!item.content) return;

  const blob = await fetchMediaBlob(item.content);
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 60000);
}

async function downloadSharedContent(item: SharedMessage) {
  if (!item.content) return;

  const blob = await fetchMediaBlob(item.content);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = item.fileName || `babble-${item.id}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function SharedThumbnail({ item }: { item: SharedMessage }) {
  const [objectUrl, setObjectUrl] = useState("");
  const [hasError, setHasError] = useState(false);
  const isImage = item.type === "image";

  useEffect(() => {
    let isMounted = true;
    let nextObjectUrl = "";

    if (!isImage || !item.content) return;

    void fetchMediaBlob(item.content)
      .then((blob) => {
        if (!isMounted) return;

        nextObjectUrl = URL.createObjectURL(blob);
        setObjectUrl(nextObjectUrl);
      })
      .catch(() => {
        if (isMounted) setHasError(true);
      });

    return () => {
      isMounted = false;
      if (nextObjectUrl) URL.revokeObjectURL(nextObjectUrl);
    };
  }, [isImage, item.content]);

  return (
    <button
      type="button"
      onClick={() => void openSharedContent(item)}
      className="group relative aspect-square overflow-hidden rounded-[4px] bg-[#E7F6F8] text-left"
      title={item.fileName || item.chatName || "Open media"}
    >
      {isImage && objectUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={objectUrl}
          alt={item.fileName || "Shared media"}
          className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          {hasError ? (
            <AlertCircle className="h-6 w-6 text-red-400" />
          ) : item.type === "video" ? (
            <span className="rounded-full bg-white/85 px-2 py-1 text-xs font-bold text-[#2A9FD6]">
              Video
            </span>
          ) : (
            <Loader2 className="h-5 w-5 animate-spin text-[#2A9FD6]" />
          )}
        </div>
      )}

      <span className="absolute inset-x-0 bottom-0 truncate bg-black/40 px-1.5 py-1 text-[10px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
        {item.fileName || item.chatName || item.sender}
      </span>
    </button>
  );
}

function EmptyState({ tab }: { tab: SharedContentTab }) {
  const copy =
    tab === "media"
      ? "No shared photos or videos yet."
      : tab === "files"
        ? "No shared files yet."
        : "No shared audio yet.";

  return (
    <div className="flex min-h-44 flex-col items-center justify-center rounded-2xl bg-[#F8FAFC] px-5 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#2A9FD6] shadow-sm">
        {tab === "media" ? (
          <ImageIcon size={20} />
        ) : tab === "files" ? (
          <FileText size={20} />
        ) : (
          <Music size={20} />
        )}
      </div>
      <p className="text-sm font-semibold text-[#374151]">{copy}</p>
      <p className="mt-1 text-xs text-[#6B7280]">
        Shared content from your conversations will appear here.
      </p>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="grid gap-3">
      {Array.from({ length: 5 }).map((_, index) => (
        <div
          key={index}
          className="h-16 animate-pulse rounded-2xl bg-[#F3F4F6]"
        />
      ))}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-2xl bg-red-50 px-4 py-4 text-sm text-red-600">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">Could not load shared content.</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-red-600 shadow-sm"
          >
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}

function ListRow({
  item,
  icon,
  primary,
  secondary,
  onCopy,
}: {
  item: SharedMessage;
  icon: ReactNode;
  primary: string;
  secondary: string;
  onCopy?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[#F8FAFC] px-3 py-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#2A9FD6] shadow-sm">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[#1F2937]">
          {primary}
        </p>
        <p className="mt-0.5 truncate text-xs text-[#6B7280]">{secondary}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {onCopy ? (
          <button
            type="button"
            onClick={onCopy}
            className="rounded-full px-2.5 py-1.5 text-xs font-bold text-[#2A9FD6] transition hover:bg-white"
          >
            Copy
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void openSharedContent(item)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] transition hover:bg-white hover:text-[#2A9FD6]"
              aria-label="Open shared content"
              title="Open"
            >
              <ExternalLink size={16} />
            </button>
            <button
              type="button"
              onClick={() => void downloadSharedContent(item)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] transition hover:bg-white hover:text-[#2A9FD6]"
              aria-label="Download shared content"
              title="Download"
            >
              <Download size={16} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function sortByActiveChatThenDate(
  items: SharedMessage[],
  chatId?: string,
  dateKey: "createdAt" | "savedAt" = "createdAt",
) {
  return [...items].sort((a, b) => {
    const aIsActive = chatId && a.chatId === chatId ? 1 : 0;
    const bIsActive = chatId && b.chatId === chatId ? 1 : 0;

    if (aIsActive !== bIsActive) return bIsActive - aIsActive;

    return (
      new Date(b[dateKey] ?? b.createdAt).getTime() -
      new Date(a[dateKey] ?? a.createdAt).getTime()
    );
  });
}

function sortChatsByActiveThenDate(items: SharedChat[], chatId?: string) {
  return [...items].sort((a, b) => {
    const aIsActive = chatId && a.id === chatId ? 1 : 0;
    const bIsActive = chatId && b.id === chatId ? 1 : 0;

    if (aIsActive !== bIsActive) return bIsActive - aIsActive;

    const aTime = new Date(a.lastMessageAt ?? a.createdAt ?? 0).getTime();
    const bTime = new Date(b.lastMessageAt ?? b.createdAt ?? 0).getTime();

    return bTime - aTime;
  });
}

function SharedContentPanel({
  chatId,
  activeTab,
  onClose,
  isDrawer = false,
}: {
  chatId?: string;
  activeTab: SharedContentTab;
  onClose?: () => void;
  isDrawer?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SharedMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const activeTabLabel =
    SHARED_TABS.find((tab) => tab.id === activeTab)?.label ?? "Shared content";

  const loadSharedContent = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const chatsResponse = await apiFetch("/chats", { auth: true });
      const chatsData = (await chatsResponse.json().catch(() => [])) as
        | SharedChat[]
        | unknown;

      if (!chatsResponse.ok) {
        throw new Error("Could not load shared content.");
      }

      const chats = Array.isArray(chatsData)
        ? sortChatsByActiveThenDate(chatsData as SharedChat[], chatId).filter(
            (chat) => chat.id,
          )
        : [];

      const messagePages = await Promise.allSettled(
        chats.map(async (chat) => {
          const response = await apiFetch(`/messages/${chat.id}?limit=80`, {
            auth: true,
          });
          const data = (await response.json()) as MessagesPage;

          if (!response.ok) {
            throw new Error("Could not load shared content.");
          }

          return (data.messages ?? []).map((message) => ({
            ...message,
            chatId: chat.id,
            chatName: chat.name || "Chat",
          }));
        }),
      );

      const collectedMessages = messagePages.flatMap((page) =>
        page.status === "fulfilled" ? page.value : [],
      );

      setItems(
        sortByActiveChatThenDate(
          collectedMessages.filter((item) => !item.isDeleted),
          chatId,
        ),
      );
    } catch (error) {
      console.error(error);
      setErrorMessage("Could not load shared content.");
    } finally {
      setIsLoading(false);
    }
  }, [chatId]);

  useEffect(() => {
    void loadSharedContent();
  }, [loadSharedContent]);

  const filteredItems = useMemo(() => {
    const matchingItems = items.filter((item) => {
      const type = getSharedType(item);
      const belongsToTab =
        activeTab === "media"
          ? type === "media" || type === "video"
          : type === activeTab;

      return belongsToTab && matchesQuery(item, query);
    });

    return sortByActiveChatThenDate(
      matchingItems,
      chatId,
      "createdAt",
    );
  }, [activeTab, chatId, items, query]);

  return (
    <section
      className={`flex h-full min-h-0 flex-col overflow-hidden rounded-[28px] border border-[#E5E7EB] bg-white shadow-[0_20px_55px_rgba(15,23,42,0.12)] ${
        isDrawer ? "w-[min(92vw,420px)]" : ""
      }`}
      aria-label={`${activeTabLabel} panel`}
    >
      <div className="flex items-center gap-3 px-4 pb-3 pt-4">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#1F2937] ring-1 ring-[#E5E7EB]">
          <Search className="h-4 w-4 shrink-0 text-[#6B7280]" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${activeTabLabel.toLowerCase()}`}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#9CA3AF]"
            aria-label={`Search ${activeTabLabel.toLowerCase()}`}
          />
        </label>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F8FAFC] text-[#6B7280] transition hover:bg-[#EFF6FF] hover:text-[#2A9FD6]"
            aria-label="Close shared content"
          >
            <X size={17} />
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {isLoading ? <LoadingState /> : null}
        {!isLoading && errorMessage ? (
          <ErrorState onRetry={() => void loadSharedContent()} />
        ) : null}

        {!isLoading && !errorMessage && filteredItems.length === 0 ? (
          <EmptyState tab={activeTab} />
        ) : null}

        {!isLoading && !errorMessage && activeTab === "media" ? (
          <div className="grid grid-cols-3 gap-1.5">
            {filteredItems.map((item) => (
              <SharedThumbnail key={item.id} item={item} />
            ))}
          </div>
        ) : null}

        {!isLoading && !errorMessage && activeTab !== "media" ? (
          <div className="grid gap-2.5">
            {filteredItems.map((item) => {
              return (
                <ListRow
                  key={item.id}
                  item={item}
                  icon={
                    activeTab === "audio" ? (
                      <Music size={18} />
                    ) : (
                      <FileText size={18} />
                    )
                  }
                  primary={item.fileName || item.mediaMimeType || "Shared file"}
                  secondary={`${formatFileSize(item.mediaSize)} · ${
                    item.chatName || "Chat"
                  } · ${item.sender} · ${formatSharedDate(item.createdAt)}`}
                />
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function SharedContentSidebar({
  chatId,
  className = "",
  variant = "full",
}: SharedContentSidebarProps) {
  const [activePanel, setActivePanel] = useState<SharedContentTab | null>(null);
  const shouldRenderDrawer = variant !== "desktop";
  const shouldRenderDesktopPanel = variant !== "drawer";

  function togglePanel(tab: SharedContentTab) {
    setActivePanel((current) => (current === tab ? null : tab));
  }

  const compactButtons = (
    <>
      {SHARED_TABS.map((tab) => {
        const isActive = activePanel === tab.id;
        const icon =
          tab.id === "media" ? (
            <ImageIcon size={17} />
          ) : tab.id === "files" ? (
            <FileText size={17} />
          ) : (
            <Music size={17} />
          );

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => togglePanel(tab.id)}
            className={`flex h-11 w-11 items-center justify-center rounded-2xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2A9FD6] focus-visible:ring-offset-2 ${
              isActive
                ? "bg-[#2A9FD6] text-white shadow-sm"
                : "bg-[#F8FAFC] text-[#2A9FD6] hover:bg-[#EFFFFD]"
            }`}
            aria-label={`${isActive ? "Close" : "Open"} ${tab.label}`}
            aria-expanded={isActive}
            title={tab.label}
          >
            {icon}
            <span className="sr-only">{tab.label}</span>
          </button>
        );
      })}
    </>
  );

  return (
    <>
      {shouldRenderDrawer ? (
        <div
          className="fixed bottom-24 left-4 z-40 flex items-center gap-2 rounded-[22px] bg-white p-2 shadow-[0_14px_35px_rgba(15,23,42,0.18)] ring-1 ring-[#E5E7EB] xl:hidden"
          aria-label="Open shared media panels"
        >
          {compactButtons}
        </div>
      ) : null}

      {shouldRenderDesktopPanel ? (
        <aside className={`relative hidden min-h-0 shrink-0 xl:block ${className}`}>
          <div
            className="flex w-max flex-col gap-2 rounded-[24px] bg-white p-2 shadow-[0_18px_45px_rgba(15,23,42,0.12)] ring-1 ring-[#E5E7EB]"
            aria-label="Shared media tools"
          >
            {compactButtons}
          </div>

          {activePanel ? (
            <div className="absolute left-full top-0 z-40 ml-3 h-[min(62vh,560px)] w-[min(430px,68vw)] max-w-[calc(100vw-2rem)]">
              <SharedContentPanel
                chatId={chatId}
                activeTab={activePanel}
                onClose={() => setActivePanel(null)}
              />
            </div>
          ) : null}
        </aside>
      ) : null}

      {shouldRenderDrawer && activePanel ? (
        <div className="fixed inset-0 z-50 flex items-stretch bg-black/35 p-3 backdrop-blur-sm xl:hidden">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Close shared content"
            onClick={() => setActivePanel(null)}
          />
          <div className="relative z-10 h-full">
            <SharedContentPanel
              chatId={chatId}
              activeTab={activePanel}
              isDrawer
              onClose={() => setActivePanel(null)}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
