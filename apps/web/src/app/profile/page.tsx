"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import AuthGuard from "@/components/auth/AuthGuard";
import { useAuth } from "@/components/auth/AuthProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  APP_CHAT_BACKGROUND_THEMES,
  APP_FRAME_STYLES,
  ChatBackgroundTheme,
  ProfileFrameStyle,
  useAppSettings,
} from "@/components/settings/AppSettingsProvider";
import AppShell from "@/components/layout/AppShell";
import AvatarUpload from "@/components/profile/AvatarUpload";
import UserAvatar from "@/components/ui/UserAvatar";
import { apiFetch } from "@/lib/api";

type EditableUser = {
  fullName?: string;
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  phoneNumber?: string;
  createdAt?: string;
  settings?: unknown;
};

function getUserField(user: unknown, key: keyof EditableUser) {
  if (!user || typeof user !== "object") return "";

  const value = (user as Record<string, unknown>)[key];

  return typeof value === "string" ? value : "";
}

function ProfilePageContent() {
  const { user, updateUser } = useAuth();
  const { settings, updateSettings, isLoading } = useAppSettings();
  const { t } = useI18n();

  const [fullName, setFullName] = useState(() =>
    getUserField(user, "fullName"),
  );
  const [username, setUsername] = useState(() =>
    getUserField(user, "username"),
  );
  const [bio, setBio] = useState(() => getUserField(user, "bio"));
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const displayName = fullName.trim() || getUserField(user, "fullName");
  const avatarUrl = getUserField(user, "avatarUrl");
  const phoneNumber = getUserField(user, "phoneNumber");
  const memberSince = useMemo(() => {
    const createdAt = getUserField(user, "createdAt");
    return createdAt ? new Date(createdAt).toLocaleDateString() : "";
  }, [user]);

  useEffect(() => {
    setFullName(getUserField(user, "fullName"));
    setUsername(getUserField(user, "username"));
    setBio(getUserField(user, "bio"));
  }, [user]);

  if (!user) {
    return null;
  }

  const currentUser = user;

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setIsSaving(true);
      setStatusMessage("");
      setErrorMessage("");

      const response = await apiFetch("/users/me", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          fullName,
          username,
          bio,
        }),
      });

      const data = (await response.json()) as EditableUser;

      if (!response.ok) {
        throw new Error("Could not update profile.");
      }

      const nextUser = {
        ...currentUser,
        fullName: data.fullName ?? currentUser.fullName,
        username:
          "username" in data ? (data.username ?? null) : currentUser.username,
        bio: "bio" in data ? (data.bio ?? null) : currentUser.bio,
        avatarUrl:
          "avatarUrl" in data
            ? (data.avatarUrl ?? null)
            : currentUser.avatarUrl,
        phoneNumber: data.phoneNumber ?? currentUser.phoneNumber,
      };

      updateUser(nextUser);
      setFullName(nextUser.fullName);
      setUsername(nextUser.username ?? "");
      setBio(nextUser.bio ?? "");

      setStatusMessage("Profile updated.");
    } catch (error) {
      console.error(error);
      setErrorMessage(
        error instanceof Error ? error.message : "Could not update profile.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <AppShell title={t("profile.title")}>
      <div className="mx-auto max-w-5xl px-6 pb-10 pt-6">
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="rounded-3xl border border-[#E5E7EB] bg-white p-6 text-center shadow-sm">
            <div
              role="button"
              tabIndex={0}
              onClick={() => document.getElementById("avatarInput")?.click()}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  document.getElementById("avatarInput")?.click();
                }
              }}
              className="inline-flex cursor-pointer"
            >
              <UserAvatar name={displayName} avatarUrl={avatarUrl} size="xxl" />
            </div>

            <h2 className="mt-5 truncate text-2xl font-bold text-[#1F2937]">
              {displayName}
            </h2>
            <p className="mt-2 text-sm text-[#6B7280]">{phoneNumber}</p>
            {memberSince ? (
              <p className="mt-1 text-sm text-[#9CA3AF]">
                {t("profile.memberSince", {
                  date: memberSince,
                })}
              </p>
            ) : null}

            <div className="mt-6">
              <AvatarUpload />
            </div>
          </aside>

          <div className="space-y-6">
            <form
              onSubmit={handleSaveProfile}
              className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm"
            >
              <h3 className="text-lg font-semibold text-[#1F2937]">
                Profile details
              </h3>
              <p className="mt-1 text-sm text-[#6B7280]">
                Update the name, username, and bio shown on your Babble profile.
              </p>

              <div className="mt-5 grid gap-4">
                <label className="block">
                  <span className="text-sm font-semibold text-[#374151]">
                    Display name
                  </span>
                  <input
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none focus:border-[#2A9FD6]"
                    maxLength={80}
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-[#374151]">
                    Username
                  </span>
                  <input
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    className="mt-2 w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none focus:border-[#2A9FD6]"
                    placeholder="username"
                    maxLength={32}
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-[#374151]">
                    Bio
                  </span>
                  <textarea
                    value={bio}
                    onChange={(event) => setBio(event.target.value)}
                    className="mt-2 min-h-28 w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none focus:border-[#2A9FD6]"
                    placeholder="Write a short bio"
                    maxLength={160}
                  />
                </label>
              </div>

              {statusMessage ? (
                <p className="mt-4 rounded-2xl bg-[#EFFFFD] px-4 py-3 text-sm text-[#127C71]">
                  {statusMessage}
                </p>
              ) : null}

              {errorMessage ? (
                <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                  {errorMessage}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSaving}
                className="mt-5 rounded-2xl bg-[#2A9FD6] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? "Saving..." : "Save profile"}
              </button>
            </form>

            <section className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-[#1F2937]">
                Avatar and video frame
              </h3>
              <p className="mt-1 text-sm text-[#6B7280]">
                Choose the shared shape style for avatars and video message
                frames.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {APP_FRAME_STYLES.map((frameStyle) => {
                  const isSelected =
                    settings.profileFrameStyle === frameStyle.code;

                  return (
                    <button
                      key={frameStyle.code}
                      type="button"
                      disabled={isLoading}
                      onClick={() =>
                        void updateSettings({
                          profileFrameStyle:
                            frameStyle.code as ProfileFrameStyle,
                        })
                      }
                      className={`rounded-2xl border px-2 py-2 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        isSelected
                          ? "border-sky-400 bg-sky-50 shadow-sm"
                          : "border-sky-200 bg-white hover:bg-sky-50"
                      }`}
                    >
                      <div className="mb-2 flex h-12 items-center justify-center">
                        {frameStyle.code === "circle" ? (
                          <span className="block h-9 w-9 rounded-full bg-sky-400" />
                        ) : frameStyle.code === "curved-rhombus" ? (
                          <span className="block h-9 w-9 rotate-45 rounded-[10px] bg-sky-400" />
                        ) : (
                          <span className="block h-9 w-9 rounded-[12px] bg-sky-400" />
                        )}
                      </div>
                      <p className="sr-only">
                        {frameStyle.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-[#1F2937]">
                Chat background theme
              </h3>
              <p className="mt-1 text-sm text-[#6B7280]">
                Choose the background used behind your conversations.
              </p>

              <select
                value={settings.chatBackgroundTheme}
                onChange={(event) =>
                  void updateSettings({
                    chatBackgroundTheme: event.target
                      .value as ChatBackgroundTheme,
                  })
                }
                className="mt-4 w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none"
                disabled={isLoading}
              >
                {APP_CHAT_BACKGROUND_THEMES.map((theme) => (
                  <option key={theme.code} value={theme.code}>
                    {theme.label}
                  </option>
                ))}
              </select>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function ProfilePage() {
  return (
    <AuthGuard>
      <ProfilePageContent />
    </AuthGuard>
  );
}
