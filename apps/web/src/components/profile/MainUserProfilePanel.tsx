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
  Camera,
  FileText,
  LogOut,
  Moon,
  Paintbrush,
  Phone,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  APP_CHAT_BACKGROUND_THEMES,
  APP_FRAME_STYLES,
  APP_LANGUAGES,
  APP_PRIVACY_OPTIONS,
  ChatBackgroundTheme,
  PrivacyLevel,
  UserSettings,
  useAppSettings,
} from "@/components/settings/AppSettingsProvider";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiFetch } from "@/lib/api";
import { useRouter } from "next/navigation";
import AIAvatarStudio from "@/components/profile/AIAvatarStudio";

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

  if (frameStyle === "curved-rhombus") {
    return (
      <div
        className="relative flex h-[36vh] min-h-[279px] max-h-[426px] w-[36vh] min-w-[279px] max-w-[min(96%,426px)] items-center justify-center"
        title={name}
      >
        <div className="relative h-[82%] w-[82%] rotate-45 overflow-hidden rounded-[24%] bg-sky-100 shadow-[0_28px_58px_rgba(15,23,42,0.18)]">
          <div className="absolute left-1/2 top-1/2 h-[145%] w-[145%] -translate-x-1/2 -translate-y-1/2 -rotate-45">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={name}
                fill
                sizes="426px"
                className="object-cover object-center"
                unoptimized
                priority
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <span className="text-6xl font-semibold text-sky-700">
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
    <div
      className={`relative h-[36vh] min-h-[279px] max-h-[426px] w-[36vh] min-w-[279px] max-w-[min(96%,426px)] overflow-hidden bg-sky-100 shadow-[0_28px_58px_rgba(15,23,42,0.18)] ${frameClassName}`}
      title={name}
    >
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={name}
          fill
          sizes="426px"
          className="object-cover"
          unoptimized
          priority
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="text-6xl font-semibold text-sky-700">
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
  disabled = false,
  onChange,
  placeholder,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  disabled?: boolean;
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
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-[#1F2937] outline-none placeholder:text-[#9CA3AF] disabled:cursor-not-allowed disabled:text-[#9CA3AF]"
      />
    </label>
  );
}

function ShortcutButton({
  icon,
  label,
  danger = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  danger?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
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

function ToggleRow({
  icon,
  label,
  checked,
  disabled,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between rounded-2xl bg-white px-3 py-2.5 text-[13px] font-semibold text-[#374151] ring-1 ring-[#E5E7EB]">
      <span className="flex min-w-0 items-center gap-2.5">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-[#2A9FD6] disabled:cursor-not-allowed"
      />
    </label>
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
  const router = useRouter();
  const { user, updateUser, logout } = useAuth();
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
  const [activeSettingsPanel, setActiveSettingsPanel] = useState<
    "general" | "notifications" | "privacy"
  >("general");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isArtStudioOpen, setIsArtStudioOpen] = useState(false);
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

      const response = await apiFetch("/users/me", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          username: cleanUsername,
          bio: cleanBio,
        }),
      });

      const data = (await response.json()) as ProfileResponse;

      if (!response.ok) {
        throw new Error("Could not save profile.");
      }

      updateUser({
        ...user,
        fullName: data.fullName ?? user.fullName,
        phoneNumber: data.phoneNumber ?? user.phoneNumber,
        avatarUrl:
          "avatarUrl" in data ? (data.avatarUrl ?? null) : user.avatarUrl,
        settings: user.settings,
        username: "username" in data ? (data.username ?? null) : cleanUsername,
        bio: "bio" in data ? (data.bio ?? null) : cleanBio,
      } as Parameters<typeof updateUser>[0]);

      setUsernameDraft(data.username ?? "");
      setBioDraft(data.bio ?? "");
      setPhoneDraft(data.phoneNumber ?? user.phoneNumber);

      setProfileStatus("Profile changes saved.");
    } catch (error) {
      console.error(error);
      setProfileStatus("Could not save profile changes.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function saveSettingsPatch(
    next: Partial<UserSettings>,
    successMessage = "Settings saved.",
  ) {
    try {
      setIsSavingSettings(true);
      setSettingsStatus("");

      await updateSettings(next);

      setSettingsStatus(successMessage);
    } catch (error) {
      console.error(error);
      setSettingsStatus("Could not save settings.");
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function handleSaveSettings() {
    await saveSettingsPatch({
      languageCode: languageDraft,
      chatBackgroundTheme: (nightModeDraft
        ? "dark"
        : backgroundDraft) as ChatBackgroundTheme,
    });
  }

  function handleLogout() {
    logout();
    router.push("/login");
  }

  function handleArtAvatarSaved(data: ProfileResponse) {
    if (!user) return;

    updateUser({
      ...user,
      fullName: data.fullName ?? user.fullName,
      phoneNumber: data.phoneNumber ?? user.phoneNumber,
      avatarUrl: data.avatarUrl ?? user.avatarUrl,
      settings: user.settings,
      username: data.username ?? (user as { username?: string | null }).username,
      bio: data.bio ?? (user as { bio?: string | null }).bio,
    } as Parameters<typeof updateUser>[0]);

    setProfileStatus("AI avatar saved.");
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
        <div className="relative">
          <LargeFloatingAvatar
            name={fullName}
            avatarUrl={avatarUrl}
            frameStyle={settings.profileFrameStyle}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingAvatar}
            className="absolute bottom-6 left-6 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#2A9FD6] shadow-lg ring-1 ring-[#D7EEF7] transition hover:scale-105 hover:bg-[#EFFFFD] active:scale-95 disabled:cursor-wait disabled:opacity-70"
            aria-label="Change avatar"
            title="Change avatar"
          >
            <Camera size={19} />
          </button>

          <button
            type="button"
            onClick={() => setIsArtStudioOpen(true)}
            disabled={isUploadingAvatar}
            className="absolute bottom-6 right-6 flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(180deg,#38B3E6_0%,#2A9FD6_100%)] text-white shadow-[0_10px_24px_rgba(42,159,214,0.32)] transition hover:scale-105 hover:bg-[#238FC1] active:scale-95 disabled:cursor-wait disabled:opacity-70"
            aria-label="Create AI avatar art"
            title="Create AI avatar art"
          >
            <Paintbrush size={19} />
          </button>
        </div>

        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#EFFFFD] px-3 py-1.5 text-xs font-semibold text-[#127C71] shadow-sm">
          <ShieldCheck size={14} />
          Babble profile
        </div>
      </section>

      <section className="min-h-0 flex-1 overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
        <div className="h-full overflow-y-auto px-4 py-4">
          <section className="mt-4">
            <p className="mb-2 text-center text-[13px] font-semibold tracking-wide text-[#374151]">
              Frame options
            </p>

            <div className="grid grid-cols-3 gap-2">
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
                    className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-2 text-center text-[10px] font-semibold leading-tight transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected
                        ? "bg-sky-100 text-sky-700 ring-1 ring-sky-300"
                        : "bg-white text-[#374151] hover:bg-sky-50"
                    }`}
                  >
                    {frameStyle.code === "circle" ? (
                      <span className="block h-9 w-9 rounded-full bg-gradient-to-br from-sky-300 to-sky-500" />
                    ) : frameStyle.code === "curved-rhombus" ? (
                      <span className="block h-9 w-9 rotate-45 rounded-[10px] bg-gradient-to-br from-sky-300 to-sky-500" />
                    ) : (
                      <span className="block h-9 w-9 rounded-[10px] bg-gradient-to-br from-sky-300 to-sky-500" />
                    )}
                    <span className="sr-only">{frameStyle.label}</span>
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
              disabled
              onChange={setPhoneDraft}
              placeholder="Phone changes require verification"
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
            </div>

            {profileStatus ? (
              <p className="mt-2 text-[11px] font-medium text-[#6B7280]">
                {profileStatus}
              </p>
            ) : null}
          </section>

          <button
            type="button"
            onClick={() => void handleSaveProfile()}
            disabled={isSavingProfile || isUploadingAvatar}
            className="mt-3 w-full rounded-2xl bg-[#2A9FD6] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSavingProfile ? "Saving..." : "Save profile"}
          </button>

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
                <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-[#E5E7EB]">
                  {(["general", "notifications", "privacy"] as const).map(
                    (panel) => (
                      <button
                        key={panel}
                        type="button"
                        onClick={() => setActiveSettingsPanel(panel)}
                        className={`rounded-xl px-2 py-2 text-[11px] font-semibold capitalize transition ${
                          activeSettingsPanel === panel
                            ? "bg-[#2A9FD6] text-white"
                            : "text-[#6B7280] hover:bg-[#F3F4F6]"
                        }`}
                      >
                        {panel}
                      </button>
                    ),
                  )}
                </div>

                {activeSettingsPanel === "general" ? (
                  <>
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

                    <ToggleRow
                      icon={<Moon size={17} />}
                      label="Night mode"
                      checked={nightModeDraft}
                      disabled={isSavingSettings}
                      onChange={(checked) => {
                        setNightModeDraft(checked);
                        void saveSettingsPatch(
                          {
                            chatBackgroundTheme: checked
                              ? "dark"
                              : backgroundDraft,
                          },
                          checked ? "Night mode enabled." : "Night mode off.",
                        );
                      }}
                    />
                  </>
                ) : null}

                {activeSettingsPanel === "notifications" ? (
                  <>
                    <ToggleRow
                      icon={<Bell size={17} />}
                      label="Notifications"
                      checked={settings.notificationsEnabled}
                      disabled={isSavingSettings}
                      onChange={(checked) =>
                        void saveSettingsPatch({
                          notificationsEnabled: checked,
                        })
                      }
                    />
                    <ToggleRow
                      icon={<FileText size={17} />}
                      label="Message previews"
                      checked={settings.messagePreviewEnabled}
                      disabled={
                        isSavingSettings || !settings.notificationsEnabled
                      }
                      onChange={(checked) =>
                        void saveSettingsPatch({
                          messagePreviewEnabled: checked,
                        })
                      }
                    />
                    <ToggleRow
                      icon={<Bell size={17} />}
                      label="Notification sound"
                      checked={settings.notificationSound}
                      disabled={
                        isSavingSettings || !settings.notificationsEnabled
                      }
                      onChange={(checked) =>
                        void saveSettingsPatch({
                          notificationSound: checked,
                        })
                      }
                    />
                  </>
                ) : null}

                {activeSettingsPanel === "privacy" ? (
                  <>
                    <SettingsSelect
                      label="Last seen and online"
                      value={settings.lastSeenPrivacy}
                      disabled={isSavingSettings}
                      options={APP_PRIVACY_OPTIONS}
                      onChange={(value) =>
                        void saveSettingsPatch({
                          lastSeenPrivacy: value as PrivacyLevel,
                        })
                      }
                    />
                    <SettingsSelect
                      label="Profile photo"
                      value={settings.profilePhotoPrivacy}
                      disabled={isSavingSettings}
                      options={APP_PRIVACY_OPTIONS}
                      onChange={(value) =>
                        void saveSettingsPatch({
                          profilePhotoPrivacy: value as PrivacyLevel,
                        })
                      }
                    />
                    <ToggleRow
                      icon={<ShieldCheck size={17} />}
                      label="Read receipts"
                      checked={settings.readReceiptsEnabled}
                      disabled={isSavingSettings}
                      onChange={(checked) =>
                        void saveSettingsPatch({
                          readReceiptsEnabled: checked,
                        })
                      }
                    />
                  </>
                ) : null}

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
            <div className="grid gap-2">
              <ShortcutButton
                icon={<LogOut size={17} />}
                label="Logout"
                onClick={handleLogout}
                danger
              />
            </div>
          </section>
        </div>
      </section>

      <AIAvatarStudio
        isOpen={isArtStudioOpen}
        currentAvatarUrl={avatarUrl || null}
        userName={fullName}
        onClose={() => setIsArtStudioOpen(false)}
        onSaved={handleArtAvatarSaved}
      />
    </aside>
  );
}
