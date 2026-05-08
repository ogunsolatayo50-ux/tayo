"use client";

import Image from "next/image";
import {
  DragEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check,
  Clock,
  History,
  ImageIcon,
  RefreshCw,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type StyleInfo = {
  id: string;
  label: string;
  description: string;
  swatch: string;
};

type TransformStatus = {
  predictionId: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  styleId: string;
  outputImageUrl: string | null;
  error: string | null;
};

type HistoryItem = TransformStatus & {
  createdAt: string;
  updatedAt: string;
};

type HistoryResponse = {
  transformations: HistoryItem[];
  nextCursor: string | null;
  hasMore: boolean;
};

type ProfileResponse = {
  id?: string;
  fullName?: string;
  avatarUrl?: string | null;
  settings?: unknown;
};

export type AvatarStyleTransformerProps = {
  isOpen: boolean;
  currentAvatarUrl?: string | null;
  userName: string;
  onClose: () => void;
  onSaved: (user: ProfileResponse) => void;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const STRENGTHS = ["Subtle", "Balanced", "Strong"] as const;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const POLL_INTERVAL_MS = 2_500;
const MAX_POLL_ATTEMPTS = 120;
const TERMINAL_STATUSES = new Set(["succeeded", "failed", "canceled"]);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function readError(value: unknown, fallback: string): string {
  if (value && typeof value === "object" && "message" in value) {
    const msg = (value as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  return fallback;
}

function formatRelativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function statusLabel(
  status: HistoryItem["status"],
): { text: string; className: string } {
  switch (status) {
    case "succeeded":
      return {
        text: "Done",
        className: "bg-emerald-50 text-emerald-700",
      };
    case "failed":
      return { text: "Failed", className: "bg-red-50 text-red-600" };
    case "canceled":
      return {
        text: "Canceled",
        className: "bg-[#F3F4F6] text-[#6B7280]",
      };
    default:
      return {
        text: "Processing",
        className: "bg-[#EFF8FF] text-[#2A9FD6]",
      };
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AvatarStyleTransformer({
  isOpen,
  currentAvatarUrl,
  userName,
  onClose,
  onSaved,
}: AvatarStyleTransformerProps) {
  // Refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropZoneRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollAttemptsRef = useRef(0);

  // Tab
  const [activeTab, setActiveTab] = useState<"create" | "history">("create");

  // Styles catalogue
  const [styles, setStyles] = useState<StyleInfo[]>([]);

  // Create-tab state
  const [sourceMode, setSourceMode] = useState<"current" | "upload">(
    currentAvatarUrl ? "current" : "upload",
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedStyleId, setSelectedStyleId] = useState("");
  const [strength, setStrength] =
    useState<(typeof STRENGTHS)[number]>("Balanced");
  const [activePrediction, setActivePrediction] =
    useState<TransformStatus | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // History-tab state
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingHistoryId, setSavingHistoryId] = useState<string | null>(null);

  // Derived
  const sourcePreviewUrl =
    sourceMode === "upload" ? filePreviewUrl : (currentAvatarUrl ?? "");
  const outputPreviewUrl = activePrediction?.outputImageUrl ?? "";
  const isWorking = isGenerating || isSaving;
  const showOutput =
    activePrediction?.status === "succeeded" && !!outputPreviewUrl;

  const styleLookup = useMemo(
    () => new Map(styles.map((s) => [s.id, s])),
    [styles],
  );

  // ─── Effects ───────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!isOpen) return;
    apiFetch("/avatar/styles")
      .then((r) => r.json())
      .then((data: unknown) => {
        if (Array.isArray(data) && data.length > 0) {
          setStyles(data as StyleInfo[]);
          setSelectedStyleId((prev) => prev || (data[0] as StyleInfo).id);
        }
      })
      .catch(() => undefined);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    setTimeout(() => dialogRef.current?.focus(), 0);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage("");
    setActivePrediction(null);
    setActiveTab("create");
    setSourceMode(currentAvatarUrl ? "current" : "upload");
    stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAvatarUrl, isOpen]);

  useEffect(() => {
    if (activeTab === "history" && history.length === 0 && !historyLoading) {
      void loadHistory(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => () => stopPolling(), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  // ─── Polling ───────────────────────────────────────────────────────────────

  function stopPolling() {
    if (pollTimerRef.current !== null) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollAttemptsRef.current = 0;
    setIsPolling(false);
  }

  function startPolling(predictionId: string) {
    pollAttemptsRef.current = 0;
    setIsPolling(true);

    pollTimerRef.current = setInterval(async () => {
      pollAttemptsRef.current += 1;

      if (pollAttemptsRef.current > MAX_POLL_ATTEMPTS) {
        stopPolling();
        setIsGenerating(false);
        setErrorMessage("Transformation timed out. Please try again.");
        return;
      }

      try {
        const res = await apiFetch(`/avatar/transform/${predictionId}`, {
          auth: true,
        });
        const data = (await res.json().catch(() => null)) as
          | TransformStatus
          | { message?: string }
          | null;

        if (!res.ok || !data || !("predictionId" in data)) {
          throw new Error(readError(data, "Could not check status."));
        }

        setActivePrediction(data);

        if (TERMINAL_STATUSES.has(data.status)) {
          stopPolling();
          setIsGenerating(false);
          if (data.status === "failed") {
            setErrorMessage(
              data.error ?? "Transformation failed. Please try again.",
            );
          }
        }
      } catch (err) {
        stopPolling();
        setIsGenerating(false);
        setErrorMessage(
          err instanceof Error ? err.message : "Could not check status.",
        );
      }
    }, POLL_INTERVAL_MS);
  }

  // ─── File handling ─────────────────────────────────────────────────────────

  function acceptFile(file: File) {
    setErrorMessage("");
    setActivePrediction(null);

    if (!ACCEPTED_TYPES.has(file.type)) {
      setErrorMessage("Use a JPG, PNG, or WEBP image.");
      return false;
    }
    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage("Image must be 10 MB or smaller.");
      return false;
    }

    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFilePreviewUrl(URL.createObjectURL(file));
    setSelectedFile(file);
    setSourceMode("upload");
    return true;
  }

  function handleFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    acceptFile(file);
    e.target.value = "";
  }

  // ─── Drag-and-drop ─────────────────────────────────────────────────────────

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!dropZoneRef.current?.contains(e.relatedTarget as Node)) {
        setIsDragOver(false);
      }
    },
    [],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) acceptFile(file);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filePreviewUrl],
  );

  // ─── Generate ──────────────────────────────────────────────────────────────

  async function handleGenerate() {
    if (sourceMode === "current" && !currentAvatarUrl) {
      setErrorMessage("Add a profile photo or upload a new photo first.");
      return;
    }
    if (sourceMode === "upload" && !selectedFile) {
      setErrorMessage("Drop or choose a photo to begin.");
      return;
    }
    if (!selectedStyleId) {
      setErrorMessage("Choose a style first.");
      return;
    }

    stopPolling();

    try {
      setIsGenerating(true);
      setErrorMessage("");
      setActivePrediction(null);

      const formData = new FormData();
      formData.append("sourceMode", sourceMode);
      formData.append("styleId", selectedStyleId);
      formData.append("strength", strength.toLowerCase());
      if (sourceMode === "current" && currentAvatarUrl) {
        formData.append("currentAvatarUrl", currentAvatarUrl);
      }
      if (sourceMode === "upload" && selectedFile) {
        formData.append("file", selectedFile);
      }

      const res = await apiFetch("/avatar/transform", {
        method: "POST",
        auth: true,
        body: formData,
      });
      const data = (await res.json().catch(() => null)) as {
        predictionId?: string;
        status?: string;
        message?: string;
      } | null;

      if (!res.ok || !data?.predictionId) {
        throw new Error(readError(data, "Could not start transformation."));
      }

      setActivePrediction({
        predictionId: data.predictionId,
        status: (data.status ?? "starting") as TransformStatus["status"],
        styleId: selectedStyleId,
        outputImageUrl: null,
        error: null,
      });

      if (!TERMINAL_STATUSES.has(data.status ?? "")) {
        startPolling(data.predictionId);
      } else {
        setIsGenerating(false);
      }
    } catch (err) {
      setIsGenerating(false);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not start transformation. Please try again.",
      );
    }
  }

  // ─── Save from create tab ──────────────────────────────────────────────────

  async function handleSaveActive() {
    if (!activePrediction?.outputImageUrl) return;
    try {
      setIsSaving(true);
      setErrorMessage("");
      const res = await apiFetch(
        `/avatar/transform/${activePrediction.predictionId}/save`,
        { method: "POST", auth: true },
      );
      const data = (await res.json().catch(() => null)) as
        | ProfileResponse
        | { message?: string }
        | null;

      if (!res.ok || !data || !("avatarUrl" in data)) {
        throw new Error(readError(data, "Could not save avatar."));
      }

      onSaved(data);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save avatar.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  // ─── History ───────────────────────────────────────────────────────────────

  async function loadHistory(loadMore: boolean) {
    if (loadMore) {
      setHistoryLoadingMore(true);
    } else {
      setHistoryLoading(true);
      setHistoryError("");
    }

    try {
      const cursor =
        loadMore && historyCursor ? `&cursor=${historyCursor}` : "";
      const res = await apiFetch(`/avatar/transform?limit=12${cursor}`, {
        auth: true,
      });
      const data = (await res.json().catch(() => null)) as
        | HistoryResponse
        | { message?: string }
        | null;

      if (!res.ok || !data || !("transformations" in data)) {
        throw new Error(readError(data, "Could not load history."));
      }

      setHistory((prev) =>
        loadMore ? [...prev, ...data.transformations] : data.transformations,
      );
      setHistoryCursor(data.nextCursor);
      setHistoryHasMore(data.hasMore);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : "Could not load history.",
      );
    } finally {
      setHistoryLoading(false);
      setHistoryLoadingMore(false);
    }
  }

  async function handleDeleteHistoryItem(predictionId: string) {
    setDeletingId(predictionId);
    try {
      const res = await apiFetch(`/avatar/transform/${predictionId}`, {
        method: "DELETE",
        auth: true,
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as unknown;
        throw new Error(readError(data, "Could not delete."));
      }
      setHistory((prev) =>
        prev.filter((item) => item.predictionId !== predictionId),
      );
    } catch {
      // non-critical — silently ignore UI-level failures
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSaveHistoryItem(predictionId: string) {
    setSavingHistoryId(predictionId);
    try {
      const res = await apiFetch(`/avatar/transform/${predictionId}/save`, {
        method: "POST",
        auth: true,
      });
      const data = (await res.json().catch(() => null)) as
        | ProfileResponse
        | { message?: string }
        | null;

      if (!res.ok || !data || !("avatarUrl" in data)) {
        throw new Error(readError(data, "Could not save avatar."));
      }

      onSaved(data);
      onClose();
    } catch {
      // non-critical
    } finally {
      setSavingHistoryId(null);
    }
  }

  // ─── Render helpers ────────────────────────────────────────────────────────

  function renderDropZone() {
    const hasImage = !!sourcePreviewUrl;

    return (
      <div
        ref={dropZoneRef}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          if (!hasImage || sourceMode === "upload") {
            fileInputRef.current?.click();
          }
        }}
        role="button"
        aria-label="Drop a photo here or click to browse"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={[
          "relative mt-3 overflow-hidden rounded-[24px] ring-1 transition-all duration-150",
          isDragOver
            ? "cursor-copy bg-[#EFF8FF] ring-2 ring-[#2A9FD6]"
            : hasImage
              ? "cursor-default bg-white ring-[#E5E7EB]"
              : "cursor-pointer bg-white ring-[#E5E7EB] hover:ring-[#2A9FD6]/40",
        ].join(" ")}
      >
        <div className="relative aspect-square">
          {hasImage ? (
            <>
              <Image
                src={sourcePreviewUrl}
                alt={`${userName} source photo`}
                fill
                sizes="260px"
                className="object-cover"
                unoptimized
              />
              {isDragOver && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#2A9FD6]/70">
                  <UploadCloud size={36} className="text-white" />
                  <span className="text-sm font-bold text-white">
                    Replace photo
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
              {isDragOver ? (
                <>
                  <UploadCloud size={40} className="text-[#2A9FD6]" />
                  <p className="text-sm font-bold text-[#2A9FD6]">
                    Drop to use this photo
                  </p>
                </>
              ) : (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F0F9FF]">
                    <UploadCloud size={28} className="text-[#2A9FD6]" />
                  </div>
                  <p className="text-xs font-bold text-[#374151]">
                    Drop a photo here
                  </p>
                  <p className="text-[11px] font-medium text-[#9CA3AF]">
                    or click to browse · JPG, PNG, WEBP · max 10 MB
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderStyleCard(style: StyleInfo) {
    const isSelected = selectedStyleId === style.id;
    return (
      <button
        key={style.id}
        type="button"
        aria-pressed={isSelected}
        onClick={() => {
          setSelectedStyleId(style.id);
          setActivePrediction(null);
          setErrorMessage("");
        }}
        className={[
          "group flex flex-col gap-2 rounded-[22px] p-3 text-left transition focus:outline-none focus:ring-2 focus:ring-[#2A9FD6]/40",
          isSelected
            ? "bg-[#EFFFFD] ring-2 ring-[#2A9FD6]"
            : "bg-white ring-1 ring-[#E5E7EB] hover:bg-[#F8FAFC] hover:ring-[#D7EEF7]",
        ].join(" ")}
      >
        {/* Swatch banner */}
        <span
          className={`relative flex h-14 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${style.swatch} shadow-sm`}
          aria-hidden="true"
        >
          {isSelected ? (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/30 backdrop-blur-sm">
              <Check size={15} className="text-white drop-shadow" />
            </span>
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
              <Sparkles size={15} className="text-white drop-shadow" />
            </span>
          )}
        </span>

        <span className="min-w-0 px-0.5">
          <span className="block text-xs font-black text-[#111827]">
            {style.label}
          </span>
          <span className="mt-0.5 block text-[11px] font-medium leading-4 text-[#6B7280]">
            {style.description}
          </span>
        </span>
      </button>
    );
  }

  function renderHistoryCard(item: HistoryItem) {
    const style = styleLookup.get(item.styleId);
    const badge = statusLabel(item.status);
    const isDeleting = deletingId === item.predictionId;
    const isSavingThis = savingHistoryId === item.predictionId;
    const isInProgress = !TERMINAL_STATUSES.has(item.status);

    return (
      <div
        key={item.predictionId}
        className="group flex flex-col overflow-hidden rounded-[22px] bg-white ring-1 ring-[#E5E7EB]"
      >
        {/* Thumbnail */}
        <div className="relative aspect-square bg-[#F8FAFC]">
          {item.outputImageUrl ? (
            <Image
              src={item.outputImageUrl}
              alt={`${style?.label ?? item.styleId} result`}
              fill
              sizes="160px"
              className="object-cover"
              unoptimized
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              {isInProgress ? (
                <RefreshCw
                  size={22}
                  className="animate-spin text-[#2A9FD6]"
                />
              ) : (
                <ImageIcon size={22} className="text-[#D1D5DB]" />
              )}
            </div>
          )}

          {/* Style swatch overlay */}
          {style && (
            <span
              className={`absolute left-2 top-2 h-5 w-5 rounded-md bg-gradient-to-br ${style.swatch} shadow-sm`}
              title={style.label}
              aria-hidden="true"
            />
          )}
        </div>

        {/* Card body */}
        <div className="flex flex-col gap-1.5 p-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-xs font-bold text-[#111827]">
              {style?.label ?? item.styleId}
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
            >
              {badge.text}
            </span>
          </div>

          <p className="flex items-center gap-1 text-[11px] text-[#9CA3AF]">
            <Clock size={11} />
            {formatRelativeDate(item.createdAt)}
          </p>

          {/* Actions */}
          <div className="mt-0.5 flex gap-1.5">
            {item.status === "succeeded" && item.outputImageUrl && (
              <button
                type="button"
                disabled={isSavingThis || !!savingHistoryId}
                onClick={() => void handleSaveHistoryItem(item.predictionId)}
                className="flex-1 rounded-xl bg-[#127C71] py-1.5 text-[11px] font-bold text-white transition hover:bg-[#0F6B62] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingThis ? "Saving…" : "Set avatar"}
              </button>
            )}
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleDeleteHistoryItem(item.predictionId)}
              aria-label="Delete this transformation"
              className="flex h-[30px] w-[30px] items-center justify-center rounded-xl bg-[#FEF2F2] text-red-400 transition hover:bg-red-100 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? (
                <RefreshCw size={12} className="animate-spin" />
              ) : (
                <Trash2 size={13} />
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── JSX ───────────────────────────────────────────────────────────────────

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/40 px-3 pb-3 pt-8 backdrop-blur-sm sm:items-center sm:px-5 sm:py-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="style-transformer-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-[960px] overflow-hidden rounded-t-[32px] bg-white text-[#1F2937] shadow-[0_28px_90px_rgba(15,23,42,0.28)] outline-none sm:rounded-[32px]"
      >
        {/* ── Header ── */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EFFFFD] px-2.5 py-1 text-[11px] font-bold text-[#127C71]">
              <Sparkles size={13} />
              Style Transformer
            </p>
            <h2
              id="style-transformer-title"
              className="mt-2 text-2xl font-black tracking-tight text-[#111827]"
            >
              Stylize
            </h2>
            <p className="mt-1 text-sm font-medium text-[#6B7280]">
              Reimagine your portrait in any artistic style.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F8FAFC] text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2A9FD6]/40"
            aria-label="Close Style Transformer"
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Tabs ── */}
        <div className="flex gap-1 border-b border-[#E5E7EB] px-5 sm:px-6">
          {(["create", "history"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={[
                "flex items-center gap-2 border-b-2 px-1 pb-3 pt-3.5 text-sm font-bold transition",
                activeTab === tab
                  ? "border-[#2A9FD6] text-[#2A9FD6]"
                  : "border-transparent text-[#6B7280] hover:text-[#374151]",
              ].join(" ")}
            >
              {tab === "create" ? (
                <Wand2 size={15} />
              ) : (
                <History size={15} />
              )}
              {tab === "create" ? "Create" : "History"}
            </button>
          ))}
        </div>

        {/* ── Body ── */}
        <div className="max-h-[calc(92vh-142px)] overflow-y-auto px-5 py-5 sm:px-6">

          {/* ═══ CREATE TAB ═══ */}
          {activeTab === "create" && (
            <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
              {/* Left panel */}
              <section className="space-y-3">
                {/* Source toggle */}
                <div className="rounded-[26px] bg-[#F8FAFC] p-3 ring-1 ring-[#E5E7EB]">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!currentAvatarUrl}
                      onClick={() => {
                        setSourceMode("current");
                        setErrorMessage("");
                        setActivePrediction(null);
                      }}
                      className={[
                        "rounded-2xl px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50",
                        sourceMode === "current"
                          ? "bg-[#2A9FD6] text-white"
                          : "bg-white text-[#374151] hover:bg-[#EFFFFD]",
                      ].join(" ")}
                    >
                      Current photo
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={[
                        "rounded-2xl px-3 py-2 text-xs font-bold transition",
                        sourceMode === "upload"
                          ? "bg-[#2A9FD6] text-white"
                          : "bg-white text-[#374151] hover:bg-[#EFFFFD]",
                      ].join(" ")}
                    >
                      Upload new
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleFileInputChange}
                  />

                  {/* Drop zone replaces static image preview */}
                  {renderDropZone()}

                  {selectedFile && (
                    <p className="mt-2 truncate text-center text-[11px] font-medium text-[#6B7280]">
                      {selectedFile.name}
                    </p>
                  )}
                </div>

                {/* Before / After */}
                <div className="rounded-[26px] bg-[#F8FAFC] p-3 ring-1 ring-[#E5E7EB]">
                  <p className="mb-2 text-xs font-black text-[#374151]">
                    Preview
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {/* Before */}
                    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#E5E7EB]">
                      <div className="relative aspect-square bg-[#F8FAFC]">
                        {sourcePreviewUrl ? (
                          <Image
                            src={sourcePreviewUrl}
                            alt="Before"
                            fill
                            sizes="120px"
                            className="object-cover"
                            unoptimized
                          />
                        ) : null}
                      </div>
                      <p className="py-1.5 text-center text-[10px] font-bold text-[#6B7280]">
                        Before
                      </p>
                    </div>

                    {/* After */}
                    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#D7EEF7]">
                      <div className="relative aspect-square bg-[#F8FAFC]">
                        {showOutput ? (
                          <Image
                            src={outputPreviewUrl}
                            alt="Styled result"
                            fill
                            sizes="120px"
                            className="object-cover"
                            unoptimized
                          />
                        ) : isGenerating ? (
                          <div className="flex h-full w-full items-center justify-center">
                            <RefreshCw
                              size={22}
                              className="animate-spin text-[#2A9FD6]"
                            />
                          </div>
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Wand2 size={26} className="text-[#D1D5DB]" />
                          </div>
                        )}
                      </div>
                      <p className="py-1.5 text-center text-[10px] font-bold text-[#2A9FD6]">
                        After
                      </p>
                    </div>
                  </div>

                  {/* Selected style label */}
                  {selectedStyleId && styleLookup.get(selectedStyleId) && (
                    <p className="mt-2 text-center text-[11px] font-medium text-[#9CA3AF]">
                      Style:{" "}
                      <span className="font-bold text-[#374151]">
                        {styleLookup.get(selectedStyleId)!.label}
                      </span>
                    </p>
                  )}
                </div>
              </section>

              {/* Right panel */}
              <section className="min-w-0">
                {/* Style grid */}
                {styles.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                    {styles.map(renderStyleCard)}
                  </div>
                ) : (
                  <div className="flex h-40 items-center justify-center gap-2 text-sm text-[#9CA3AF]">
                    <RefreshCw size={16} className="animate-spin" />
                    Loading styles…
                  </div>
                )}

                {/* Strength */}
                <div className="mt-4 rounded-[26px] bg-[#F8FAFC] p-3 ring-1 ring-[#E5E7EB]">
                  <p className="mb-2 text-[11px] font-bold text-[#6B7280]">
                    Transformation strength
                  </p>
                  <div className="flex gap-2">
                    {STRENGTHS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setStrength(opt)}
                        className={[
                          "flex-1 rounded-2xl py-2 text-xs font-bold transition",
                          strength === opt
                            ? "bg-[#2A9FD6] text-white"
                            : "bg-white text-[#374151] ring-1 ring-[#E5E7EB] hover:bg-[#EFFFFD]",
                        ].join(" ")}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Status / error banners */}
                {activePrediction &&
                  !TERMINAL_STATUSES.has(activePrediction.status) && (
                    <p className="mt-3 flex items-center gap-2 rounded-2xl bg-[#EFF8FF] px-3 py-2 text-sm font-semibold text-[#2A9FD6]">
                      <RefreshCw size={14} className="animate-spin" />
                      {activePrediction.status === "starting"
                        ? "Starting transformation…"
                        : "Transforming your photo…"}
                    </p>
                  )}

                {errorMessage && (
                  <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">
                    {errorMessage}
                  </p>
                )}

                {showOutput && (
                  <p className="mt-3 rounded-2xl bg-[#EFFFFD] px-3 py-2 text-sm font-semibold text-[#127C71]">
                    Your stylized avatar is ready.
                  </p>
                )}

                {/* Actions */}
                <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isWorking}
                    className="rounded-2xl bg-[#F3F4F6] px-4 py-2.5 text-sm font-bold text-[#374151] transition hover:bg-[#E5E7EB] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Cancel
                  </button>

                  {showOutput && (
                    <button
                      type="button"
                      onClick={() => void handleSaveActive()}
                      disabled={isWorking}
                      className="rounded-2xl bg-[#127C71] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0F6B62] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSaving ? "Saving…" : "Save as Avatar"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleGenerate()}
                    disabled={isWorking || isPolling}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2A9FD6] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw size={15} className="animate-spin" />
                        {isPolling ? "Transforming…" : "Starting…"}
                      </>
                    ) : (
                      <>
                        <Wand2 size={15} />
                        {activePrediction?.outputImageUrl
                          ? "Transform Again"
                          : "Transform"}
                      </>
                    )}
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* ═══ HISTORY TAB ═══ */}
          {activeTab === "history" && (
            <div>
              {historyLoading ? (
                <div className="flex flex-col items-center justify-center gap-3 py-16 text-[#9CA3AF]">
                  <RefreshCw size={24} className="animate-spin" />
                  <p className="text-sm font-medium">Loading history…</p>
                </div>
              ) : historyError ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                  <p className="text-sm font-semibold text-red-500">
                    {historyError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadHistory(false)}
                    className="rounded-2xl bg-[#F3F4F6] px-4 py-2 text-sm font-bold text-[#374151] hover:bg-[#E5E7EB]"
                  >
                    Retry
                  </button>
                </div>
              ) : history.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center text-[#9CA3AF]">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F8FAFC]">
                    <History size={28} />
                  </div>
                  <p className="text-sm font-semibold">No transformations yet.</p>
                  <p className="text-xs">
                    Head to{" "}
                    <button
                      type="button"
                      className="font-bold text-[#2A9FD6] underline-offset-2 hover:underline"
                      onClick={() => setActiveTab("create")}
                    >
                      Create
                    </button>{" "}
                    to make your first stylized avatar.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {history.map(renderHistoryCard)}
                  </div>

                  {historyHasMore && (
                    <div className="mt-5 flex justify-center">
                      <button
                        type="button"
                        disabled={historyLoadingMore}
                        onClick={() => void loadHistory(true)}
                        className="inline-flex items-center gap-2 rounded-2xl bg-[#F3F4F6] px-5 py-2.5 text-sm font-bold text-[#374151] transition hover:bg-[#E5E7EB] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {historyLoadingMore ? (
                          <>
                            <RefreshCw size={14} className="animate-spin" />
                            Loading…
                          </>
                        ) : (
                          "Load more"
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
