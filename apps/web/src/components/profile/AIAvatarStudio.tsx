"use client";

import Image from "next/image";
import {
  ChangeEvent,
  KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check,
  ChevronDown,
  ImageIcon,
  RefreshCw,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

type ProfileResponse = {
  id?: string;
  fullName?: string;
  phoneNumber?: string;
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  settings?: unknown;
};

type AIAvatarStudioProps = {
  isOpen: boolean;
  currentAvatarUrl?: string | null;
  userName: string;
  onClose: () => void;
  onSaved: (user: ProfileResponse) => void;
};

type StylePreset = {
  id: string;
  label: string;
  description: string;
  swatch: string;
};

const STYLE_PRESETS: StylePreset[] = [
  {
    id: "3d-animated",
    label: "3D Animated Avatar",
    description: "Soft cinematic character polish.",
    swatch: "from-sky-200 via-cyan-300 to-blue-500",
  },
  {
    id: "pencil-sketch",
    label: "Pencil Sketch",
    description: "Graphite lines and gentle shading.",
    swatch: "from-slate-100 via-slate-300 to-slate-500",
  },
  {
    id: "pop-art",
    label: "Pop Art",
    description: "Bold colors and comic-style shapes.",
    swatch: "from-yellow-300 via-pink-400 to-blue-500",
  },
  {
    id: "renaissance-portrait",
    label: "Renaissance Portrait",
    description: "Classical lighting and warm tones.",
    swatch: "from-amber-200 via-orange-300 to-stone-600",
  },
  {
    id: "oil-painting",
    label: "Oil Painting",
    description: "Rich brush texture and depth.",
    swatch: "from-emerald-200 via-amber-300 to-rose-400",
  },
  {
    id: "cyberpunk",
    label: "Cyberpunk",
    description: "Neon atmosphere and high contrast.",
    swatch: "from-fuchsia-500 via-cyan-400 to-slate-900",
  },
  {
    id: "minimal-line-art",
    label: "Minimal Line Art",
    description: "Elegant clean lines and plain space.",
    swatch: "from-white via-sky-100 to-slate-300",
  },
  {
    id: "cartoon-sticker",
    label: "Cartoon Sticker",
    description: "Playful outline and polished color.",
    swatch: "from-lime-200 via-sky-300 to-violet-400",
  },
];

const MOODS = ["Clean", "Dramatic", "Funny", "Premium"];
const BACKGROUNDS = ["Original", "Studio", "Colorful", "Plain", "Transparent"];
const STRENGTHS = ["Subtle", "Balanced", "Strong"];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function toOptionValue(value: string) {
  return value.toLowerCase();
}

function readErrorMessage(value: unknown, fallback: string) {
  if (value && typeof value === "object" && "message" in value) {
    const message = (value as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }

  return fallback;
}

export default function AIAvatarStudio({
  isOpen,
  currentAvatarUrl,
  userName,
  onClose,
  onSaved,
}: AIAvatarStudioProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const [sourceMode, setSourceMode] = useState<"current" | "upload">(
    currentAvatarUrl ? "current" : "upload",
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedStyleId, setSelectedStyleId] = useState(STYLE_PRESETS[0].id);
  const [mood, setMood] = useState("Clean");
  const [background, setBackground] = useState("Studio");
  const [strength, setStrength] = useState("Balanced");
  const [advancedInstruction, setAdvancedInstruction] = useState("");
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [generatedAvatarUrl, setGeneratedAvatarUrl] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const selectedFilePreviewUrl = useMemo(() => {
    if (!selectedFile) return "";
    return URL.createObjectURL(selectedFile);
  }, [selectedFile]);

  const sourcePreviewUrl =
    sourceMode === "upload" ? selectedFilePreviewUrl : currentAvatarUrl || "";
  const selectedStyle = STYLE_PRESETS.find(
    (preset) => preset.id === selectedStyleId,
  );

  useEffect(() => {
    return () => {
      if (selectedFilePreviewUrl) URL.revokeObjectURL(selectedFilePreviewUrl);
    };
  }, [selectedFilePreviewUrl]);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    setTimeout(() => dialogRef.current?.focus(), 0);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    setErrorMessage("");
    setSuccessMessage("");
    setGeneratedAvatarUrl("");
    setSourceMode(currentAvatarUrl ? "current" : "upload");
  }, [currentAvatarUrl, isOpen]);

  if (!isOpen) return null;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setErrorMessage("");
    setSuccessMessage("");
    setGeneratedAvatarUrl("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      setSelectedFile(null);
      setErrorMessage("Use a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setSelectedFile(null);
      setErrorMessage("Image must be 10MB or smaller.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setSourceMode("upload");
  }

  function handlePresetKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    presetId: string,
  ) {
    if (event.key !== "Enter" && event.key !== " ") return;

    event.preventDefault();
    setSelectedStyleId(presetId);
  }

  async function handleGenerate() {
    if (sourceMode === "current" && !currentAvatarUrl) {
      setErrorMessage("Add a profile photo or upload a new photo first.");
      return;
    }

    if (sourceMode === "upload" && !selectedFile) {
      setErrorMessage("Upload a photo to create your avatar.");
      return;
    }

    try {
      setIsGenerating(true);
      setErrorMessage("");
      setSuccessMessage("");

      const formData = new FormData();
      formData.append("sourceMode", sourceMode);
      formData.append("styleId", selectedStyleId);
      formData.append("mood", toOptionValue(mood));
      formData.append("background", toOptionValue(background));
      formData.append("strength", toOptionValue(strength));

      if (advancedInstruction.trim()) {
        formData.append("advancedInstruction", advancedInstruction.trim());
      }

      if (sourceMode === "upload" && selectedFile) {
        formData.append("file", selectedFile);
      }

      const response = await apiFetch("/users/avatar/artify", {
        method: "POST",
        auth: true,
        body: formData,
      });
      const data = (await response.json().catch(() => null)) as
        | { avatarUrl?: string; message?: string }
        | null;

      if (!response.ok || !data?.avatarUrl) {
        throw new Error(
          readErrorMessage(data, "Could not create avatar. Please try again."),
        );
      }

      setGeneratedAvatarUrl(data.avatarUrl);
      setSuccessMessage("Your avatar preview is ready.");
    } catch (error) {
      console.error(error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not create avatar. Please try again.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSave() {
    if (!generatedAvatarUrl) return;

    try {
      setIsSaving(true);
      setErrorMessage("");

      const response = await apiFetch("/users/avatar/artify/save", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ avatarUrl: generatedAvatarUrl }),
      });
      const data = (await response.json().catch(() => null)) as
        | ProfileResponse
        | { message?: string }
        | null;

      if (!response.ok || !data || !("avatarUrl" in data)) {
        throw new Error(
          readErrorMessage(data, "Could not save avatar. Please try again."),
        );
      }

      onSaved(data);
      setSuccessMessage("Avatar saved.");
      onClose();
    } catch (error) {
      console.error(error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not save avatar. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/40 px-3 pb-3 pt-8 backdrop-blur-sm sm:items-center sm:px-5 sm:py-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-avatar-title"
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-[860px] overflow-hidden rounded-t-[32px] bg-white text-[#1F2937] shadow-[0_28px_90px_rgba(15,23,42,0.28)] outline-none sm:rounded-[32px]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EFFFFD] px-2.5 py-1 text-[11px] font-bold text-[#127C71]">
              <Sparkles size={13} />
              AI Avatar Studio
            </p>
            <h2
              id="ai-avatar-title"
              className="mt-2 text-2xl font-black tracking-tight text-[#111827]"
            >
              Artify
            </h2>
            <p className="mt-1 text-sm font-medium text-[#6B7280]">
              Turn your photo into a unique piece of art.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F8FAFC] text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2A9FD6]/40"
            aria-label="Close Artify"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[calc(92vh-90px)] overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
            <section className="space-y-3">
              <div className="rounded-[26px] bg-[#F8FAFC] p-3 ring-1 ring-[#E5E7EB]">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!currentAvatarUrl}
                    onClick={() => setSourceMode("current")}
                    className={`rounded-2xl px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      sourceMode === "current"
                        ? "bg-[#2A9FD6] text-white"
                        : "bg-white text-[#374151] hover:bg-[#EFFFFD]"
                    }`}
                  >
                    Current photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode("upload");
                      fileInputRef.current?.click();
                    }}
                    className={`rounded-2xl px-3 py-2 text-xs font-bold transition ${
                      sourceMode === "upload"
                        ? "bg-[#2A9FD6] text-white"
                        : "bg-white text-[#374151] hover:bg-[#EFFFFD]"
                    }`}
                  >
                    Upload new
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />

                <div className="mt-3 overflow-hidden rounded-[24px] bg-white ring-1 ring-[#E5E7EB]">
                  <div className="relative aspect-square">
                    {sourcePreviewUrl ? (
                      <Image
                        src={sourcePreviewUrl}
                        alt={`${userName} source avatar`}
                        fill
                        sizes="270px"
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center text-[#6B7280]">
                        <ImageIcon size={34} />
                        <p className="max-w-[12rem] text-xs font-semibold">
                          Upload or choose a profile photo to begin.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-bold text-[#2A9FD6] ring-1 ring-[#D7EEF7] transition hover:bg-[#EFFFFD]"
                >
                  <Upload size={15} />
                  Choose photo
                </button>
              </div>

              <div className="rounded-[26px] bg-[#F8FAFC] p-3 ring-1 ring-[#E5E7EB]">
                <p className="mb-2 text-xs font-black text-[#374151]">
                  Preview
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#E5E7EB]">
                    <div className="relative aspect-square">
                      {sourcePreviewUrl ? (
                        <Image
                          src={sourcePreviewUrl}
                          alt="Before avatar preview"
                          fill
                          sizes="130px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : null}
                    </div>
                    <p className="px-2 py-1.5 text-center text-[10px] font-bold text-[#6B7280]">
                      Before
                    </p>
                  </div>
                  <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#D7EEF7]">
                    <div className="relative aspect-square">
                      {generatedAvatarUrl ? (
                        <Image
                          src={generatedAvatarUrl}
                          alt="Generated avatar preview"
                          fill
                          sizes="130px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#9CA3AF]">
                          <Wand2 size={28} />
                        </div>
                      )}
                    </div>
                    <p className="px-2 py-1.5 text-center text-[10px] font-bold text-[#2A9FD6]">
                      After
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="min-w-0">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {STYLE_PRESETS.map((preset) => {
                  const isSelected = selectedStyleId === preset.id;

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedStyleId(preset.id);
                        setGeneratedAvatarUrl("");
                      }}
                      onKeyDown={(event) =>
                        handlePresetKeyDown(event, preset.id)
                      }
                      className={`flex items-center gap-3 rounded-[22px] p-3 text-left transition focus:outline-none focus:ring-2 focus:ring-[#2A9FD6]/40 ${
                        isSelected
                          ? "bg-[#EFFFFD] ring-2 ring-[#2A9FD6]"
                          : "bg-white ring-1 ring-[#E5E7EB] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${preset.swatch} shadow-sm`}
                        aria-hidden="true"
                      >
                        {isSelected ? (
                          <Check size={18} className="text-white drop-shadow" />
                        ) : (
                          <Sparkles
                            size={18}
                            className="text-white drop-shadow"
                          />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-black text-[#111827]">
                          {preset.label}
                        </span>
                        <span className="mt-0.5 block text-xs font-medium leading-5 text-[#6B7280]">
                          {preset.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 grid gap-3 rounded-[26px] bg-[#F8FAFC] p-3 ring-1 ring-[#E5E7EB] sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-bold text-[#6B7280]">
                    Mood
                  </span>
                  <select
                    value={mood}
                    onChange={(event) => setMood(event.target.value)}
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs font-bold text-[#374151] outline-none focus:border-[#2A9FD6]"
                  >
                    {MOODS.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-bold text-[#6B7280]">
                    Background
                  </span>
                  <select
                    value={background}
                    onChange={(event) => setBackground(event.target.value)}
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs font-bold text-[#374151] outline-none focus:border-[#2A9FD6]"
                  >
                    {BACKGROUNDS.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-bold text-[#6B7280]">
                    Strength
                  </span>
                  <select
                    value={strength}
                    onChange={(event) => setStrength(event.target.value)}
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs font-bold text-[#374151] outline-none focus:border-[#2A9FD6]"
                  >
                    {STRENGTHS.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-3 rounded-[22px] bg-white p-3 ring-1 ring-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setIsAdvancedOpen((current) => !current)}
                  className="flex w-full items-center justify-between text-left text-xs font-black text-[#374151]"
                  aria-expanded={isAdvancedOpen}
                >
                  Advanced
                  <ChevronDown
                    size={16}
                    className={`transition ${
                      isAdvancedOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isAdvancedOpen ? (
                  <textarea
                    value={advancedInstruction}
                    onChange={(event) =>
                      setAdvancedInstruction(event.target.value)
                    }
                    maxLength={500}
                    placeholder="Optional: add a small preference, such as softer lighting or a blue outfit."
                    className="mt-3 min-h-20 w-full resize-none rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#1F2937] outline-none placeholder:text-[#9CA3AF] focus:border-[#2A9FD6]"
                  />
                ) : null}
              </div>

              {errorMessage ? (
                <p className="mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">
                  {errorMessage}
                </p>
              ) : null}

              {successMessage ? (
                <p className="mt-3 rounded-2xl bg-[#EFFFFD] px-3 py-2 text-sm font-semibold text-[#127C71]">
                  {successMessage}
                </p>
              ) : null}

              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isGenerating || isSaving}
                  className="rounded-2xl bg-[#F3F4F6] px-4 py-2.5 text-sm font-bold text-[#374151] transition hover:bg-[#E5E7EB] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
                {generatedAvatarUrl ? (
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={isSaving || isGenerating}
                    className="rounded-2xl bg-[#127C71] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0F6B62] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSaving ? "Saving..." : "Save as Avatar"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={isGenerating || isSaving}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2A9FD6] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Creating your avatar...
                    </>
                  ) : (
                    <>
                      <Wand2 size={16} />
                      {generatedAvatarUrl ? "Generate Again" : "Generate Avatar"}
                    </>
                  )}
                </button>
              </div>

              {selectedStyle ? (
                <p className="mt-3 text-right text-[11px] font-medium text-[#9CA3AF]">
                  Selected style: {selectedStyle.label}
                </p>
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
