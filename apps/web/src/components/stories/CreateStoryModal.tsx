"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import Image from "next/image";
import { createStory } from "./story-api";

type CreateStoryModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
};

const MAX_CAPTION_LENGTH = 280;
const SUPPORTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function CreateStoryModal({
  isOpen,
  onClose,
  onCreated,
}: CreateStoryModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setCaption("");
      setErrorMessage("");
      setIsCreating(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setErrorMessage("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!SUPPORTED_TYPES.has(file.type)) {
      setSelectedFile(null);
      setErrorMessage("Only jpg, png, and webp images are supported.");
      return;
    }

    setSelectedFile(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      setErrorMessage("Choose an image for your story.");
      return;
    }

    if (caption.length > MAX_CAPTION_LENGTH) {
      setErrorMessage(`Caption must be ${MAX_CAPTION_LENGTH} characters or fewer.`);
      return;
    }

    try {
      setIsCreating(true);
      setErrorMessage("");
      await createStory({
        file: selectedFile,
        caption,
      });
      onCreated();
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not create story.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 px-4 py-6 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg overflow-hidden rounded-[30px] bg-white text-[#1F2937] shadow-[0_24px_80px_rgba(15,23,42,0.24)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <h3 className="text-lg font-bold">Create Story</h3>
            <p className="mt-1 text-sm text-[#6B7280]">
              Share an image for the next 24 hours.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F8FAFC] text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#111827]"
            aria-label="Close create story"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <label className="flex min-h-[260px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[26px] border border-dashed border-[#C7D5DF] bg-[#F8FAFC] text-center transition hover:bg-[#F1F7FB]">
            {previewUrl ? (
              <span className="relative block h-[340px] w-full">
                <Image
                  src={previewUrl}
                  alt="Story preview"
                  fill
                  sizes="512px"
                  className="object-contain"
                  unoptimized
                />
              </span>
            ) : (
              <span className="flex flex-col items-center px-5 py-8">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EFFFFD] text-[var(--babble-accent)]">
                  <ImagePlus className="h-7 w-7" />
                </span>
                <span className="mt-3 text-sm font-semibold text-[#374151]">
                  Choose image
                </span>
                <span className="mt-1 text-xs text-[#6B7280]">
                  JPG, PNG, or WEBP
                </span>
              </span>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-[#374151]">
              Caption
            </span>
            <textarea
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              maxLength={MAX_CAPTION_LENGTH}
              placeholder="Write a caption..."
              className="mt-2 min-h-24 w-full resize-none rounded-3xl border border-[#E5E7EB] bg-white px-4 py-3 text-sm outline-none transition focus:border-[var(--babble-accent)] focus:ring-2 focus:ring-[rgba(42,159,214,0.14)]"
            />
            <span className="mt-1 block text-right text-xs text-[#9CA3AF]">
              {caption.length}/{MAX_CAPTION_LENGTH}
            </span>
          </label>

          {errorMessage ? (
            <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 bg-[#F8FAFC] px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#374151] shadow-sm ring-1 ring-[#E5E7EB] transition hover:bg-[#F3F4F6]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isCreating}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--babble-accent)] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 disabled:cursor-wait disabled:opacity-70"
          >
            {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isCreating ? "Creating..." : "Post Story"}
          </button>
        </div>
      </form>
    </div>
  );
}
