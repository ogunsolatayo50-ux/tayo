export type AppLanguage =
  | "en"
  | "fr"
  | "es"
  | "de"
  | "it"
  | "pt"
  | "nl"
  | "ru"
  | "ar"
  | "tr"
  | "hi"
  | "zh"
  | "ja"
  | "ko"
  | "sw"
  | "yo"
  | "ig"
  | "ha";

export type ChatTheme =
  | "minimalism"
  | "expressionism"
  | "renaissance"
  | "picasso"
  | "pop-art"
  | "impressionism"
  | "baroque";

export type AppSettings = {
  language: AppLanguage;
  chatTheme: ChatTheme;
};

const SETTINGS_KEY = "babbleAppSettings";

export const defaultSettings: AppSettings = {
  language: "en",
  chatTheme: "minimalism",
};

export function getStoredSettings(): AppSettings {
  if (typeof window === "undefined") {
    return defaultSettings;
  }

  const raw = localStorage.getItem(SETTINGS_KEY);

  if (!raw) {
    return defaultSettings;
  }

  try {
    return {
      ...defaultSettings,
      ...(JSON.parse(raw) as Partial<AppSettings>),
    };
  } catch {
    return defaultSettings;
  }
}

export function setStoredSettings(settings: AppSettings) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
