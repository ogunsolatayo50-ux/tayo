"use client";

import Image from "next/image";
import {
  type ChangeEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AtSign,
  Bell,
  Bookmark,
  Camera,
  FileText,
  ImageIcon,
  LogOut,
  Moon,
  Phone,
  Settings,
  ShieldCheck,
  UserRound,
  Wallpaper,
} from "lucide-react";
import {
  APP_CHAT_BACKGROUND_THEMES,
  APP_FRAME_STYLES,
  APP_LANGUAGES,
  ChatBackgroundTheme,
  useAppSettings,
} from "@/components/settings/AppSettingsProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiFetch } from "@/lib/api";

type MainUserProfilePanelProps = {
  className?: string;
};

type ProfileResponse = {
  id?: string;
  fullName?: string;
  phoneNumber?: string;
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  settings?: unknown;
};

function getUserField(
  user: unknown,
  key: "fullName" | "phoneNumber" | "avatarUrl" | "username" | "bio",
) {
  if (!user || typeof user !== "object") return "";

  const value = (user as Record<string, unknown>)[key];

  return typeof value === "string" ? value : "";
}

function getInitials(name: string) {
  const parts = name.trim().split(" ").filter(Boolean).slice(0, 2);

  if (parts.length === 0) return "?";

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function LargeFloatingAvatar({
  name,
  avatarUrl,
  frameStyle,
}: {
  name: string;
  avatarUrl?: string | null;
  frameStyle: string;
}) {
  const initials = getInitials(name);
  const frameClassName =
    frameStyle === "circle" ? "rounded-full" : "rounded-[34px]";

  return (
    <div
      className={`relative h-[44vh] min-h-[340px] max-h-[520px] w-[44vh] min-w-[340px] max-w-[min(96%,520px)] overflow-hidden bg-[#EFFFFD] shadow-[0_28px_58px_rgba(15,23,42,0.18)] ${frameClassName}`}
      title={name}
    >
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={name}
          fill
          sizes="520px"
          className="object-cover"
          unoptimized
          priority
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="text-7xl font-semibold text-[#127C71]">
            {initials}
          </span>
        </div>
      )}
    </div>
  );
}

function EditableField({
  icon,
  label,
  value,
  onChange,
  placeholder,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 rounded-2xl bg-[#F9FAFB] px-3 py-2.5">
      <span className="shrink-0 text-[#374151]" aria-hidden="true">
        {icon}
      </span>
      <span className="sr-only">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-[#1F2937] outline-none placeholder:text-[#9CA3AF]"
      />
    </label>
  );
}

function ShortcutButton({
  icon,
  label,
  danger = false,
}: {
  icon: ReactNode;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={`flex min-w-0 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-[13px] font-semibold shadow-sm ring-1 transition ${
        danger
          ? "bg-red-50 text-red-600 ring-red-100 hover:bg-red-100"
          : "bg-white text-[#374151] ring-[#E5E7EB] hover:bg-[#F8FAFC]"
      }`}
    >
      <span className={danger ? "text-red-500" : "text-[#374151]"}>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function SettingsSelect({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ code: string; label: string }>;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold text-[#6B7280]">
        {label}
      </span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-[13px] font-semibold text-[#374151] outline-none transition focus:border-[#2A9FD6] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function MainUserProfilePanel({
  className = "",
}: MainUserProfilePanelProps) {
  const { user, updateUser } = useAuth();
  const { settings, updateSettings, isLoading } = useAppSettings();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentUserId =
    user && typeof user === "object"
      ? String((user as { id?: string }).id ?? "")
      : "";
  const savedPhoneNumber = getUserField(user, "phoneNumber");
  const savedUsername = getUserField(user, "username");
  const savedBio = getUserField(user, "bio");

  const fullName = getUserField(user, "fullName") || "Babble User";
  const avatarUrl = getUserField(user, "avatarUrl");

  const [phoneDraft, setPhoneDraft] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [languageDraft, setLanguageDraft] = useState(settings.languageCode);
  const [backgroundDraft, setBackgroundDraft] = useState(
    settings.chatBackgroundTheme,
  );
  const [nightModeDraft, setNightModeDraft] = useState(
    settings.chatBackgroundTheme === "dark",
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [profileStatus, setProfileStatus] = useState("");
  const [settingsStatus, setSettingsStatus] = useState("");

  useEffect(() => {
    setPhoneDraft(savedPhoneNumber);
    setUsernameDraft(savedUsername);
    setBioDraft(savedBio);
  }, [currentUserId, savedBio, savedPhoneNumber, savedUsername]);

  useEffect(() => {
    setLanguageDraft(settings.languageCode);
    setBackgroundDraft(settings.chatBackgroundTheme);
    setNightModeDraft(settings.chatBackgroundTheme === "dark");
  }, [settings.chatBackgroundTheme, settings.languageCode]);

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file || !user) return;

    try {
      setIsUploadingAvatar(true);
      setProfileStatus("");

      const formData = new FormData();
      formData.append("file", file);

      const response = await apiFetch("/users/avatar", {
        method: "POST",
        auth: true,
        body: formData,
      });

      const data = (await response.json()) as ProfileResponse;

      if (!response.ok) {
        throw new Error("Could not update avatar.");
      }

      updateUser({
        ...user,
        fullName: data.fullName ?? user.fullName,
        phoneNumber: data.phoneNumber ?? user.phoneNumber,
        avatarUrl: data.avatarUrl ?? user.avatarUrl,
        settings: user.settings,
      });

      setProfileStatus("Avatar saved.");
    } catch (error) {
      console.error(error);
      setProfileStatus("Could not update avatar.");
    } finally {
      setIsUploadingAvatar(false);
      event.target.value = "";
    }
  }

  async function handleSaveProfile() {
    if (!user) return;

    try {
      setIsSavingProfile(true);
      setProfileStatus("");

      const cleanUsername = usernameDraft.trim().replace(/^@+/, "");
      const cleanBio = bioDraft.trim();
      const cleanPhone = phoneDraft.trim();

      const response = await apiFetch("/users/me", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          username: cleanUsername,
          bio: cleanBio,
          phoneNumber: cleanPhone,
        }),
      });

      const data = (await response.json()) as ProfileResponse;

      if (!response.ok) {
        throw new Error("Could not save profile.");
      }

      updateUser({
        ...user,
        fullName: data.fullName ?? user.fullName,
        phoneNumber: data.phoneNumber ?? cleanPhone ?? user.phoneNumber,
        avatarUrl: data.avatarUrl ?? user.avatarUrl,
        settings: user.settings,
        username: data.username ?? cleanUsername,
        bio: data.bio ?? cleanBio,
      } as Parameters<typeof updateUser>[0]);

      setUsernameDraft(data.username ?? cleanUsername);
      setBioDraft(data.bio ?? cleanBio);
      setPhoneDraft(data.phoneNumber ?? cleanPhone);

      setProfileStatus("Profile changes saved.");
    } catch (error) {
      console.error(error);
      setProfileStatus("Could not save profile changes.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleSaveSettings() {
    try {
      setIsSavingSettings(true);
      setSettingsStatus("");

      await updateSettings({
        languageCode: languageDraft,
        chatBackgroundTheme: (nightModeDraft
          ? "dark"
          : backgroundDraft) as ChatBackgroundTheme,
      });

      setSettingsStatus("Settings saved.");
    } catch (error) {
      console.error(error);
      setSettingsStatus("Could not save settings.");
    } finally {
      setIsSavingSettings(false);
    }
  }

  return (
    <aside
      className={`hidden h-[calc(100vh-140px)] min-h-[650px] overflow-visible font-sans xl:flex xl:flex-col ${className}`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => void handleAvatarChange(event)}
      />

      <section className="relative z-10 flex shrink-0 flex-col items-center pb-3 pt-1 text-center">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploadingAvatar}
          className="relative cursor-pointer disabled:cursor-wait disabled:opacity-80"
          aria-label="Change avatar"
          title="Change avatar"
        >
          <LargeFloatingAvatar
            name={fullName}
            avatarUrl={avatarUrl}
            frameStyle={settings.profileFrameStyle}
          />

          <span className="absolute bottom-6 right-6 flex h-12 w-12 items-center justify-center rounded-full bg-[#2A9FD6] text-white shadow-lg transition hover:bg-[#238FC1]">
            <Camera size={19} />
          </span>
        </button>

        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#EFFFFD] px-3 py-1.5 text-xs font-semibold text-[#127C71] shadow-sm">
          <ShieldCheck size={14} />
          E2ee
        </div>
      </section>

      <section className="min-h-0 flex-1 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="h-full overflow-y-auto px-4 py-4">
          <section className="mt-4">
            <p className="mb-2 text-center text-[13px] font-semibold tracking-wide text-[#374151]">
              Frame options
            </p>

            <div className="grid grid-cols-2 gap-2">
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
                        profileFrameStyle: frameStyle.code,
                      })
                    }
                    className={`flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-2xl px-3 py-3 text-center text-[12px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected
                        ? "bg-[#EFFFFD] text-[#127C71]"
                        : "bg-white text-[#374151] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    {frameStyle.code === "circle" ? (
                      <span className="block h-12 w-12 rounded-full bg-gradient-to-br from-[#2A9FD6] to-[#127C71]" />
                    ) : (
                      <span className="block h-12 w-12 rounded-[12px] bg-gradient-to-br from-[#2A9FD6] to-[#127C71]" />
                    )}
                    <span>{frameStyle.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-4 grid grid-cols-2 gap-2">
            <EditableField
              icon={<Phone size={15} />}
              label="Phone"
              value={phoneDraft}
              onChange={setPhoneDraft}
              placeholder="+123456789"
            />
            <EditableField
              icon={<AtSign size={15} />}
              label="Username"
              value={usernameDraft}
              onChange={setUsernameDraft}
              placeholder="username"
            />
          </section>

          <section className="mt-3 rounded-2xl bg-white px-3 py-3 shadow-sm ring-1 ring-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <UserRound size={17} className="shrink-0 text-[#374151]" />
              <input
                value={bioDraft}
                onChange={(event) => setBioDraft(event.target.value)}
                placeholder="No bio yet"
                maxLength={160}
                aria-label="Bio"
                className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-[#1F2937] outline-none placeholder:text-[#9CA3AF]"
              />

              <button
                type="button"
                onClick={() => void handleSaveProfile()}
                disabled={isSavingProfile || isUploadingAvatar}
                className="shrink-0 rounded-xl bg-[#2A9FD6] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingProfile ? "Saving..." : "Save"}
              </button>
            </div>

            {profileStatus ? (
              <p className="mt-2 text-[11px] font-medium text-[#6B7280]">
                {profileStatus}
              </p>
            ) : null}
          </section>

          <section className="mt-4">
            <button
              type="button"
              onClick={() => setIsSettingsOpen((current) => !current)}
              className="flex w-full items-center justify-between rounded-2xl bg-white px-3 py-3 text-left text-[13px] font-semibold text-[#374151] shadow-sm ring-1 ring-[#E5E7EB] transition hover:bg-[#F8FAFC]"
              aria-expanded={isSettingsOpen}
            >
              <span className="flex items-center gap-2.5">
                <Settings size={17} className="text-[#374151]" />
                Settings
              </span>
              <span className="text-xs text-[#6B7280]">
                {isSettingsOpen ? "Hide" : "Open"}
              </span>
            </button>

            {isSettingsOpen ? (
              <div className="mt-2 grid gap-3 rounded-2xl bg-[#F9FAFB] p-3">
                <SettingsSelect
                  label="Language"
                  value={languageDraft}
                  disabled={isLoading || isSavingSettings}
                  options={APP_LANGUAGES}
                  onChange={setLanguageDraft}
                />

                <SettingsSelect
                  label="Chat background theme"
                  value={backgroundDraft}
                  disabled={isLoading || isSavingSettings || nightModeDraft}
                  options={APP_CHAT_BACKGROUND_THEMES}
                  onChange={(value) =>
                    setBackgroundDraft(value as ChatBackgroundTheme)
                  }
                />

                <label className="flex items-center justify-between rounded-2xl bg-white px-3 py-2.5 text-[13px] font-semibold text-[#374151] ring-1 ring-[#E5E7EB]">
                  <span className="flex items-center gap-2.5">
                    <Moon size={17} />
                    Night mode
                  </span>
                  <input
                    type="checkbox"
                    checked={nightModeDraft}
                    onChange={(event) =>
                      setNightModeDraft(event.target.checked)
                    }
                    className="h-4 w-4 accent-[#2A9FD6]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <ShortcutButton
                    icon={<Bell size={17} />}
                    label="Notifications"
                  />
                  <ShortcutButton
                    icon={<ShieldCheck size={17} />}
                    label="Privacy"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#6B7280]">
                    {settingsStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSaveSettings()}
                    disabled={isSavingSettings}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A9FD6] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSavingSettings ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <section className="mt-4">
            <p className="mb-2 text-[13px] font-semibold text-[#374151]">
              Profile shortcuts
            </p>

            <div className="grid grid-cols-2 gap-2">
              <ShortcutButton icon={<ImageIcon size={17} />} label="My media" />
              <ShortcutButton
                icon={<FileText size={17} />}
                label="Saved files"
              />
              <ShortcutButton
                icon={<Bookmark size={17} />}
                label="Saved messages"
              />
              <ShortcutButton
                icon={<Wallpaper size={17} />}
                label="Chat wallpaper"
              />
              <ShortcutButton
                icon={<LogOut size={17} />}
                label="Logout"
                danger
              />
            </div>
          </section>
        </div>
      </section>
    </aside>
  );
}
