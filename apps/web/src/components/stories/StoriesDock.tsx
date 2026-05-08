"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, Plus } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useAppSettings } from "@/components/settings/AppSettingsProvider";
import CreateStoryModal from "./CreateStoryModal";
import FrameSurface from "./FrameSurface";
import { fetchStories } from "./story-api";
import { StoryGroup } from "./story-types";
import StoryViewerModal from "./StoryViewerModal";

type StoriesDockProps = {
  variant?: "desktop" | "inline";
  className?: string;
};

function getFirstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

function getStorySegments(group: StoryGroup | null) {
  return (
    group?.stories.map((story) =>
      story.isViewed ? ("viewed" as const) : ("unviewed" as const),
    ) ?? []
  );
}

export default function StoriesDock({
  variant = "desktop",
  className = "",
}: StoriesDockProps) {
  const { user } = useAuth();
  const { settings } = useAppSettings();
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewerOwnerId, setViewerOwnerId] = useState<string | null>(null);

  const loadStories = useCallback(async () => {
    if (!user?.id) return;

    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchStories();
      setGroups(Array.isArray(data.groups) ? data.groups : []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load stories.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadStories();
  }, [loadStories]);

  const ownGroup = useMemo(
    () => groups.find((group) => group.owner.id === user?.id) ?? null,
    [groups, user?.id],
  );

  const viewerGroups = useMemo(
    () => groups.filter((group) => group.stories.length > 0),
    [groups],
  );

  const otherGroups = useMemo(
    () =>
      groups.filter(
        (group) => group.owner.id !== user?.id && group.stories.length > 0,
      ),
    [groups, user?.id],
  );

  const handleStoriesChanged = useCallback(() => {
    void loadStories();
  }, [loadStories]);

  const handleCloseViewer = useCallback(() => {
    setViewerOwnerId(null);
  }, []);

  const handleStoryViewed = useCallback((storyId: string) => {
    setGroups((currentGroups) =>
      currentGroups.map((group) => {
        const stories = group.stories.map((story) =>
          story.id === storyId
            ? {
                ...story,
                isViewed: true,
              }
            : story,
        );

        return {
          ...group,
          stories,
          hasUnviewed: stories.some((story) => !story.isViewed),
        };
      }),
    );
  }, []);

  if (!user) return null;

  const isInline = variant === "inline";
  const hasOwnStory = Boolean(ownGroup?.stories.length);
  const ownStoryIndicator = hasOwnStory
    ? ownGroup?.hasUnviewed
      ? "unviewed"
      : "viewed"
    : "none";

  function handleOpenOwnStory() {
    if (hasOwnStory && user) {
      setViewerOwnerId(user.id);
      return;
    }

    setIsCreateModalOpen(true);
  }

  const shellClassName = isInline
    ? "mb-3 rounded-[24px] bg-white px-3 py-3 shadow-sm ring-1 ring-[#E5E7EB]"
    : "relative z-20 rounded-[26px] bg-[var(--babble-surface)] px-3.5 py-3 shadow-[0_14px_34px_rgba(15,23,42,0.12)] ring-1 ring-[var(--babble-border)]";

  return (
    <>
      <section
        className={`${shellClassName} min-w-0 max-w-full overflow-hidden ${className}`}
        aria-label="Stories"
      >
        <div className="flex min-w-0 items-center gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-1 [scrollbar-width:thin]">
          <div className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center">
            <div className="relative">
              <button
                type="button"
                onClick={handleOpenOwnStory}
                className="rounded-[24px] transition hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-[rgba(42,159,214,0.28)]"
                aria-label={hasOwnStory ? "Open your story" : "Create story"}
                title={hasOwnStory ? "Your Story" : "Create story"}
              >
                <FrameSurface
                  name={user.fullName}
                  avatarUrl={user.avatarUrl}
                  frameStyle={settings.profileFrameStyle}
                  size={isInline ? "sm" : "md"}
                  indicator={ownStoryIndicator}
                  storySegments={getStorySegments(ownGroup)}
                />
              </button>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="absolute -bottom-1 -right-1 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--babble-accent)] text-white shadow-sm ring-2 ring-white transition hover:scale-105 active:scale-95"
                aria-label="Create story"
                title="Create story"
              >
                <Plus className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </div>
            <span className="block w-full truncate text-[11px] font-semibold text-[#374151]">
              Your Story
            </span>
          </div>

          {isLoading ? (
            <div className="flex min-w-[120px] items-center gap-2 rounded-2xl bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#6B7280]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading
            </div>
          ) : null}

          {!isLoading && errorMessage ? (
            <button
              type="button"
              onClick={() => void loadStories()}
              className="flex min-w-[150px] items-center gap-2 rounded-2xl bg-red-50 px-3 py-2 text-left text-xs font-semibold text-red-600"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="min-w-0 truncate">Retry stories</span>
            </button>
          ) : null}

          {!isLoading &&
            !errorMessage &&
            otherGroups.map((group) => (
              <button
                key={group.owner.id}
                type="button"
                onClick={() => setViewerOwnerId(group.owner.id)}
                className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 rounded-[24px] text-center transition hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-[rgba(42,159,214,0.28)]"
                aria-label={`Open ${group.owner.fullName}'s story`}
                title={`${group.owner.fullName}'s story`}
              >
                <FrameSurface
                  name={group.owner.fullName}
                  avatarUrl={group.owner.avatarUrl}
                  frameStyle={group.owner.settings?.profileFrameStyle}
                  size={isInline ? "sm" : "md"}
                  indicator={group.hasUnviewed ? "unviewed" : "viewed"}
                  storySegments={getStorySegments(group)}
                />
                <span className="block w-full truncate text-[11px] font-semibold text-[#374151]">
                  {getFirstName(group.owner.fullName)}
                </span>
              </button>
            ))}
        </div>
      </section>

      <CreateStoryModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={handleStoriesChanged}
      />

      {viewerOwnerId && viewerGroups.length > 0 ? (
        <StoryViewerModal
          groups={viewerGroups}
          initialOwnerId={viewerOwnerId}
          onClose={handleCloseViewer}
          onStoryViewed={handleStoryViewed}
          onStoriesChanged={handleStoriesChanged}
        />
      ) : null}
    </>
  );
}
