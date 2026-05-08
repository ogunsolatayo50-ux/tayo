"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiFetch } from "@/lib/api";

export type AppLanguage = {
  code: string;
  label: string;
};

export type AppTheme = {
  code: string;
  label: string;
};

export type ProfileFrameStyle = "circle" | "curved-square" | "curved-rhombus";

export type ChatBackgroundTheme =
  | "default"
  | "minimal"
  | "soft-blue"
  | "mint"
  | "warm"
  | "dark";

export type AppFrameStyle = {
  code: ProfileFrameStyle;
  label: string;
};

export type AppChatBackgroundTheme = {
  code: ChatBackgroundTheme;
  label: string;
};

export type PrivacyLevel = "everyone" | "contacts" | "nobody";

export type AppPrivacyOption = {
  code: PrivacyLevel;
  label: string;
};

export const APP_LANGUAGES: AppLanguage[] = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
  { code: "pt", label: "Português" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "nl", label: "Nederlands" },
  { code: "pl", label: "Polski" },
  { code: "he", label: "עברית" },
  { code: "ar", label: "العربية" },
  { code: "tr", label: "Türkçe" },
  { code: "ru", label: "Русский" },
  { code: "uk", label: "Українська" },
  { code: "hi", label: "हिन्दी" },
  { code: "bn", label: "বাংলা" },
  { code: "ur", label: "اردو" },
  { code: "zh", label: "中文" },
  { code: "ja", label: "日本語" },
  { code: "ko", label: "한국어" },
  { code: "sw", label: "Kiswahili" },
  { code: "yo", label: "Yorùbá" },
  { code: "ig", label: "Igbo" },
  { code: "ha", label: "Hausa" },
  { code: "am", label: "አማርኛ" },
];

export const APP_THEMES: AppTheme[] = [
  { code: "minimalism", label: "Minimalism" },
  { code: "expressionism", label: "Expressionism" },
  { code: "renaissance", label: "Renaissance" },
  { code: "pop-art", label: "Pop Art" },
  { code: "impressionism", label: "Impressionism" },
  { code: "baroque", label: "Baroque" },
  { code: "christian", label: "Christian" },
  { code: "african-minimalist-art", label: "African Minimalist Art" },
];

export const APP_FRAME_STYLES: AppFrameStyle[] = [
  { code: "circle", label: "Circular" },
  { code: "curved-square", label: "Curved-edge Square" },
  { code: "curved-rhombus", label: "Curved-edge Rhombus" },
];

export const APP_CHAT_BACKGROUND_THEMES: AppChatBackgroundTheme[] = [
  { code: "default", label: "Default" },
  { code: "minimal", label: "Minimal" },
  { code: "soft-blue", label: "Soft Blue" },
  { code: "mint", label: "Mint" },
  { code: "warm", label: "Warm" },
  { code: "dark", label: "Dark" },
];

export const APP_PRIVACY_OPTIONS: AppPrivacyOption[] = [
  { code: "everyone", label: "Everybody" },
  { code: "contacts", label: "My contacts" },
  { code: "nobody", label: "Nobody" },
];

export type UserSettings = {
  languageCode: string;
  themeCode: string;
  profileFrameStyle: ProfileFrameStyle;
  chatBackgroundTheme: ChatBackgroundTheme;
  notificationsEnabled: boolean;
  messagePreviewEnabled: boolean;
  notificationSound: boolean;
  lastSeenPrivacy: PrivacyLevel;
  profilePhotoPrivacy: PrivacyLevel;
  readReceiptsEnabled: boolean;
};

type AppSettingsContextValue = {
  settings: UserSettings;
  isLoading: boolean;
  updateSettings: (next: Partial<UserSettings>) => Promise<void>;
};

const DEFAULT_SETTINGS: UserSettings = {
  languageCode: "en",
  themeCode: "minimalism",
  profileFrameStyle: "curved-square",
  chatBackgroundTheme: "default",
  notificationsEnabled: true,
  messagePreviewEnabled: true,
  notificationSound: true,
  lastSeenPrivacy: "contacts",
  profilePhotoPrivacy: "everyone",
  readReceiptsEnabled: true,
};

const AppSettingsContext = createContext<AppSettingsContextValue | undefined>(
  undefined,
);

type Props = {
  children: ReactNode;
};

export function normalizeFrameStyle(value?: string | null): ProfileFrameStyle {
  if (value === "circle" || value === "curved-rhombus") {
    return value;
  }

  return "curved-square";
}

function normalizeChatBackgroundTheme(
  value?: string | null,
): ChatBackgroundTheme {
  if (
    value === "minimal" ||
    value === "soft-blue" ||
    value === "mint" ||
    value === "warm" ||
    value === "dark"
  ) {
    return value;
  }

  return "default";
}

function normalizePrivacyLevel(value?: string | null): PrivacyLevel {
  if (value === "everyone" || value === "nobody") {
    return value;
  }

  return "contacts";
}

export default function AppSettingsProvider({ children }: Props) {
  const { user, isReady, updateUser } = useAuth();
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      if (!user) {
        setSettings(DEFAULT_SETTINGS);
        return;
      }

      try {
        setIsLoading(true);

        const response = await apiFetch("/users/me/settings", {
          auth: true,
        });

        const data = (await response.json()) as Partial<UserSettings>;

        if (response.ok) {
          setSettings({
            languageCode: data.languageCode ?? "en",
            themeCode: data.themeCode ?? "minimalism",
            profileFrameStyle: normalizeFrameStyle(data.profileFrameStyle),
            chatBackgroundTheme: normalizeChatBackgroundTheme(
              data.chatBackgroundTheme,
            ),
            notificationsEnabled: data.notificationsEnabled ?? true,
            messagePreviewEnabled: data.messagePreviewEnabled ?? true,
            notificationSound: data.notificationSound ?? true,
            lastSeenPrivacy: normalizePrivacyLevel(data.lastSeenPrivacy),
            profilePhotoPrivacy: normalizePrivacyLevel(
              data.profilePhotoPrivacy,
            ),
            readReceiptsEnabled: data.readReceiptsEnabled ?? true,
          });
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    }

    if (isReady) {
      void loadSettings();
    }
  }, [user, isReady]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme-code", settings.themeCode);
    root.setAttribute("data-profile-frame-style", settings.profileFrameStyle);
    root.setAttribute(
      "data-chat-background-theme",
      settings.chatBackgroundTheme,
    );
    root.setAttribute("lang", settings.languageCode);
    root.setAttribute(
      "dir",
      settings.languageCode === "he" || settings.languageCode === "ar"
        ? "rtl"
        : "ltr",
    );
  }, [settings]);

  const updateSettings = useCallback(
    async (next: Partial<UserSettings>) => {
      if (!user) return;

      const updated = {
        ...settings,
        ...next,
        profileFrameStyle: normalizeFrameStyle(
          next.profileFrameStyle ?? settings.profileFrameStyle,
        ),
        chatBackgroundTheme: normalizeChatBackgroundTheme(
          next.chatBackgroundTheme ?? settings.chatBackgroundTheme,
        ),
        lastSeenPrivacy: normalizePrivacyLevel(
          next.lastSeenPrivacy ?? settings.lastSeenPrivacy,
        ),
        profilePhotoPrivacy: normalizePrivacyLevel(
          next.profilePhotoPrivacy ?? settings.profilePhotoPrivacy,
        ),
      };

      const previousSettings = settings;
      setSettings(updated);

      try {
        const response = await apiFetch("/users/me/settings", {
          method: "PATCH",
          auth: true,
          body: JSON.stringify(next),
        });

        if (!response.ok) {
          throw new Error("Could not update settings.");
        }
      } catch (error) {
        setSettings(previousSettings);
        throw error;
      }

      updateUser({
        ...user,
        settings: updated,
      });
    },
    [settings, updateUser, user],
  );

  const value = useMemo(
    () => ({
      settings,
      isLoading,
      updateSettings,
    }),
    [settings, isLoading, updateSettings],
  );

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  const context = useContext(AppSettingsContext);

  if (!context) {
    throw new Error("useAppSettings must be used inside AppSettingsProvider");
  }

  return context;
}
