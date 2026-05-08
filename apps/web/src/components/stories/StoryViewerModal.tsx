"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { deleteStory, loadStoryImage, markStoryViewed } from "./story-api";
import { StoryGroup } from "./story-types";
import FrameSurface from "./FrameSurface";

type StoryViewerModalProps = {
  groups: StoryGroup[];
  initialOwnerId: string | null;
  onClose: () => void;
  onStoryViewed: (storyId: string) => void;
  onStoriesChanged: () => void;
};

const STORY_DURATION_MS = 7000;

function formatStoryTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStorySegments(group: StoryGroup | undefined) {
  return (
    group?.stories.map((story) =>
      story.isViewed ? ("viewed" as const) : ("unviewed" as const),
    ) ?? []
  );
}

export default function StoryViewerModal({
  groups,
  initialOwnerId,
  onClose,
  onStoryViewed,
  onStoriesChanged,
}: StoryViewerModalProps) {
  const { user } = useAuth();
  const initialGroupIndex = Math.max(
    0,
    groups.findIndex((group) => group.owner.id === initialOwnerId),
  );
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [storyIndex, setStoryIndex] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [progress, setProgress] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [storyLoadKey, setStoryLoadKey] = useState(0);
  const viewedStoryIdsRef = useRef(new Set<string>());

  const activeGroup = groups[groupIndex];
  const activeStory = activeGroup?.stories[storyIndex];
  const activeStoryId = activeStory?.id ?? null;
  const activeStoryMediaUrl = activeStory?.mediaUrl ?? null;
  const isOwnStory = Boolean(
    user && activeGroup && activeGroup.owner.id === user.id,
  );

  const storiesWithItems = useMemo(
    () => groups.filter((group) => group.stories.length > 0),
    [groups],
  );

  const goNext = useCallback(() => {
    const group = groups[groupIndex];

    if (!group) {
      onClose();
      return;
    }

    if (storyIndex < group.stories.length - 1) {
      setStoryIndex((value) => value + 1);
      return;
    }

    const nextGroupIndex = groups.findIndex(
      (nextGroup, index) => index > groupIndex && nextGroup.stories.length > 0,
    );

    if (nextGroupIndex >= 0) {
      setGroupIndex(nextGroupIndex);
      setStoryIndex(0);
      return;
    }

    onClose();
  }, [groupIndex, groups, onClose, storyIndex]);

  const goNextRef = useRef(goNext);

  useEffect(() => {
    goNextRef.current = goNext;
  }, [goNext]);

  const goPrevious = useCallback(() => {
    if (storyIndex > 0) {
      setStoryIndex((value) => value - 1);
      return;
    }

    const previousGroupIndex = [...groups]
      .map((group, index) => ({ group, index }))
      .reverse()
      .find(
        ({ group, index }) => index < groupIndex && group.stories.length > 0,
      )?.index;

    if (previousGroupIndex !== undefined) {
      setGroupIndex(previousGroupIndex);
      setStoryIndex(groups[previousGroupIndex].stories.length - 1);
    }
  }, [groupIndex, groups, storyIndex]);

  useEffect(() => {
    if (!initialOwnerId || storiesWithItems.length === 0) {
      return;
    }

    const nextIndex = groups.findIndex(
      (group) => group.owner.id === initialOwnerId,
    );
    if (nextIndex >= 0 && nextIndex !== groupIndex) {
      setGroupIndex(nextIndex);
      setStoryIndex(0);
    }
  }, [groupIndex, groups, initialOwnerId, storiesWithItems.length]);

  useEffect(() => {
    if (!activeStoryId || !activeStoryMediaUrl) {
      onClose();
      return;
    }

    let isMounted = true;
    let nextObjectUrl: string | null = null;

    setImageUrl(null);
    setIsLoadingImage(true);
    setErrorMessage("");
    setProgress(0);

    loadStoryImage(activeStoryMediaUrl)
      .then((objectUrl) => {
        nextObjectUrl = objectUrl;
        if (isMounted) {
          setImageUrl(objectUrl);
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error ? error.message : "Could not load this story.",
          );
          setIsLoadingImage(false);
        }
      });

    return () => {
      isMounted = false;

      if (nextObjectUrl) {
        URL.revokeObjectURL(nextObjectUrl);
      }
    };
  }, [activeStoryId, activeStoryMediaUrl, onClose, storyLoadKey]);

  const isImageStory =
    activeStory?.mediaType === "image" ||
    Boolean(activeStory?.mimeType?.startsWith("image/"));

  useEffect(() => {
    if (!activeStoryId || isLoadingImage || errorMessage || !isImageStory) {
      return;
    }

    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      const nextProgress = Math.min(
        100,
        ((Date.now() - startedAt) / STORY_DURATION_MS) * 100,
      );
      setProgress(nextProgress);

      if (nextProgress >= 100) {
        window.clearInterval(intervalId);
        goNextRef.current();
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [activeStoryId, errorMessage, isImageStory, isLoadingImage]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") goNext();
      if (event.key === "ArrowLeft") goPrevious();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [goNext, goPrevious, onClose]);

  async function handleDeleteStory() {
    if (!activeStory) return;

    const shouldDelete = window.confirm("Delete this story?");
    if (!shouldDelete) return;

    try {
      setIsDeleting(true);
      await deleteStory(activeStory.id);
      onStoriesChanged();
      goNext();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not delete story.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  if (!activeGroup || !activeStory) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/85 px-3 py-4 text-white">
      <div className="relative flex h-full max-h-[860px] w-full max-w-[520px] min-w-0 flex-col overflow-hidden rounded-[32px] bg-[#111827] shadow-[0_28px_90px_rgba(0,0,0,0.45)]">
        <div className="absolute left-0 right-0 top-0 z-20 space-y-3 bg-gradient-to-b from-black/65 to-transparent px-4 pb-8 pt-4">
          <div className="flex gap-1">
            {activeGroup.stories.map((story, index) => (
              <span
                key={story.id}
                className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-white/30"
              >
                <span
                  className="block h-full rounded-full bg-white transition-[width]"
                  style={{
                    width:
                      index < storyIndex
                        ? "100%"
                        : index === storyIndex
                          ? `${progress}%`
                          : "0%",
                  }}
                />
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <FrameSurface
              name={activeGroup.owner.fullName}
              avatarUrl={activeGroup.owner.avatarUrl}
              frameStyle={activeGroup.owner.settings?.profileFrameStyle}
              size="sm"
              indicator={activeGroup.hasUnviewed ? "unviewed" : "viewed"}
              storySegments={getStorySegments(activeGroup)}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">
                {isOwnStory ? "Your Story" : activeGroup.owner.fullName}
              </p>
              <p className="text-xs text-white/70">
                {formatStoryTime(activeStory.createdAt)}
              </p>
            </div>

            {isOwnStory ? (
              <button
                type="button"
                onClick={() => void handleDeleteStory()}
                disabled={isDeleting}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-white/20 disabled:cursor-wait disabled:opacity-60"
                aria-label="Delete story"
                title="Delete story"
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition hover:bg-white/20"
              aria-label="Close story viewer"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <button
          type="button"
          className="absolute bottom-0 left-0 top-0 z-10 w-1/3"
          onClick={goPrevious}
          aria-label="Previous story"
        />
        <button
          type="button"
          className="absolute bottom-0 right-0 top-0 z-10 w-1/3"
          onClick={goNext}
          aria-label="Next story"
        />

        <div className="flex min-h-0 flex-1 items-center justify-center">
          {imageUrl && isImageStory && !errorMessage ? (
            // A plain img is intentional here: story media is fetched as an
            // authenticated blob URL and the progress timer must start from
            // the real browser image load event.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={activeStory.caption || `${activeGroup.owner.fullName} story`}
              className={`h-full w-full object-contain transition-opacity ${
                isLoadingImage ? "opacity-0" : "opacity-100"
              }`}
              onLoad={() => {
                setIsLoadingImage(false);
                setErrorMessage("");
                if (activeStoryId && !viewedStoryIdsRef.current.has(activeStoryId)) {
                  viewedStoryIdsRef.current.add(activeStoryId);
                  void markStoryViewed(activeStoryId)
                    .then(() => onStoryViewed(activeStoryId))
                    .catch(() => undefined);
                }
              }}
              onError={() => {
                setIsLoadingImage(false);
                setErrorMessage("Couldn't load this story.");
              }}
            />
          ) : null}

          {isLoadingImage ? (
            <div className="flex flex-col items-center gap-3 text-white/80">
              <Loader2 className="h-7 w-7 animate-spin" />
              <p className="text-sm">Loading story...</p>
            </div>
          ) : errorMessage ? (
            <div className="mx-6 rounded-3xl bg-white/12 px-5 py-4 text-center text-sm">
              <p>{errorMessage}</p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl(null);
                    setErrorMessage("");
                    setIsLoadingImage(true);
                    setProgress(0);
                    setStoryLoadKey((value) => value + 1);
                  }}
                  className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#111827] transition hover:bg-white/90"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  Close
                </button>
              </div>
            </div>
          ) : !isImageStory ? (
            <p className="mx-6 rounded-3xl bg-white/12 px-5 py-4 text-center text-sm">
              This story type is not supported yet.
            </p>
          ) : null}
        </div>

        {activeStory.caption ? (
          <div className="absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/70 to-transparent px-5 pb-5 pt-14">
            <p className="whitespace-pre-wrap break-words rounded-3xl bg-black/24 px-4 py-3 text-sm leading-6 text-white">
              {activeStory.caption}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
