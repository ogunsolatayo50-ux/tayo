"use client";

import Image from "next/image";
import {
  ProfileFrameStyle,
  useAppSettings,
} from "@/components/settings/AppSettingsProvider";

type UserAvatarProps = {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl" | "xxl";
  frameStyle?: ProfileFrameStyle;
  className?: string;
};

function getInitials(name: string) {
  const parts = name.trim().split(" ").filter(Boolean).slice(0, 2);

  if (parts.length === 0) return "?";

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function getFrameClasses(style: ProfileFrameStyle) {
  return style === "circle"
    ? "overflow-hidden rounded-full"
    : "overflow-hidden rounded-[18px]";
}

export default function UserAvatar({
  name,
  avatarUrl,
  size = "md",
  frameStyle,
  className = "",
}: UserAvatarProps) {
  const { settings } = useAppSettings();
  const resolvedFrameStyle = frameStyle ?? settings.profileFrameStyle;
  const initials = getInitials(name);

  const sizeClasses =
    size === "sm"
      ? "h-11 w-11"
      : size === "lg"
        ? "h-[68px] w-[68px]"
        : size === "xl"
          ? "h-24 w-24"
          : size === "xxl"
            ? "h-32 w-32"
            : "h-14 w-14";

  const textSize =
    size === "sm"
      ? "text-sm"
      : size === "lg"
        ? "text-lg"
        : size === "xl"
          ? "text-3xl"
          : size === "xxl"
            ? "text-4xl"
            : "text-base";

  if (resolvedFrameStyle === "curved-rhombus") {
    return (
      <div
        className={`relative flex items-center justify-center ${sizeClasses} ${className}`}
        title={name}
      >
        <div className="relative h-[79%] w-[79%] rotate-45 overflow-hidden rounded-[22%] bg-sky-100">
          <div className="absolute inset-[-21%] -rotate-45">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={name}
                fill
                sizes="128px"
                className="object-cover"
                unoptimized
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <span className={`font-semibold text-sky-700 ${textSize}`}>
                  {initials}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${sizeClasses} ${className}`} title={name}>
      <div
        className={`relative h-full w-full bg-sky-100 ${getFrameClasses(
          resolvedFrameStyle,
        )}`}
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={name}
            fill
            sizes="128px"
            className="object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className={`font-semibold text-sky-700 ${textSize}`}>
              {initials}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
