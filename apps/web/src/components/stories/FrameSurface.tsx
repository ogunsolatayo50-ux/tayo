"use client";

import {
  normalizeFrameStyle,
  ProfileFrameStyle,
} from "@/components/settings/AppSettingsProvider";
import UserAvatar from "@/components/ui/UserAvatar";

type FrameIndicator = "none" | "viewed" | "unviewed";
type StorySegmentState = "viewed" | "unviewed";

type FrameSurfaceProps = {
  name: string;
  avatarUrl?: string | null;
  frameStyle?: string | null;
  size?: "sm" | "md" | "lg";
  indicator?: FrameIndicator;
  storySegments?: StorySegmentState[];
  className?: string;
};

const sizeClasses = {
  sm: "h-[58px] w-[58px]",
  md: "h-[70px] w-[70px]",
  lg: "h-[82px] w-[82px]",
};

const avatarSizes = {
  sm: "sm",
  md: "md",
  lg: "lg",
} as const;

function getIndicatorClasses(
  frameStyle: ProfileFrameStyle,
  indicator: FrameIndicator,
) {
  if (indicator === "none") return "hidden";

  const color =
    indicator === "unviewed"
      ? "border-[var(--babble-accent)] shadow-[0_0_0_3px_rgba(42,159,214,0.16)]"
      : "border-[#B8C0CC]";

  if (frameStyle === "circle") {
    return `pointer-events-none absolute inset-[1px] rounded-full border-[3px] ${color}`;
  }

  if (frameStyle === "curved-rhombus") {
    return `pointer-events-none absolute inset-[8px] rotate-45 rounded-[24%] border-[3px] ${color}`;
  }

  return `pointer-events-none absolute inset-[1px] rounded-[24px] border-[3px] ${color}`;
}

function getSegmentClassName(segment: StorySegmentState) {
  return segment === "unviewed"
    ? "bg-[var(--babble-accent)]"
    : "bg-[#B8C0CC]";
}

function getVisibleSegments(
  indicator: FrameIndicator,
  storySegments: StorySegmentState[],
) {
  if (storySegments.length > 0) {
    return storySegments.slice(0, 5);
  }

  if (indicator === "none") {
    return [];
  }

  return [indicator === "unviewed" ? "unviewed" : "viewed"] as const;
}

export default function FrameSurface({
  name,
  avatarUrl,
  frameStyle,
  size = "md",
  indicator = "none",
  storySegments = [],
  className = "",
}: FrameSurfaceProps) {
  const resolvedFrameStyle = normalizeFrameStyle(frameStyle);
  const visibleSegments = getVisibleSegments(indicator, storySegments);
  const hasMoreSegments = storySegments.length > visibleSegments.length;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${sizeClasses[size]} ${className}`}
    >
      <span
        className={getIndicatorClasses(resolvedFrameStyle, indicator)}
        aria-hidden="true"
      />
      <UserAvatar
        name={name}
        avatarUrl={avatarUrl}
        size={avatarSizes[size]}
        frameStyle={resolvedFrameStyle}
        className="relative z-10"
      />
      {visibleSegments.length > 0 ? (
        <span
          className="pointer-events-none absolute -bottom-1 left-1/2 z-20 flex max-w-[86%] -translate-x-1/2 items-center gap-[3px] rounded-full bg-white/95 px-1.5 py-1 shadow-[0_3px_8px_rgba(15,23,42,0.12)] ring-1 ring-white/80"
          aria-hidden="true"
        >
          {visibleSegments.map((segment, index) => (
            <span
              key={`${segment}-${index}`}
              className={`h-1.5 min-w-2 flex-1 rounded-full ${getSegmentClassName(
                segment,
              )}`}
            />
          ))}
          {hasMoreSegments ? (
            <span className="h-1.5 w-1.5 rounded-full bg-[#9CA3AF]" />
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
