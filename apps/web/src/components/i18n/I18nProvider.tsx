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
import {
  LocaleCode,
  DEFAULT_LOCALE,
  getStoredLocale,
  setStoredLocale,
  isRTL,
} from "@/i18n/config";

// ─── Types ────────────────────────────────────────────────────────────────────

type Translations = Record<string, unknown>;

type I18nContextValue = {
  locale: LocaleCode;
  dir: "ltr" | "rtl";
  setLocale: (code: LocaleCode) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
};

// ─── Context ──────────────────────────────────────────────────────────────────

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

// ─── Flatten nested JSON { "auth": { "login": "Log in" } } → "auth.login" ────

function flatten(obj: Translations, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === "_dir") continue;
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      result[fullKey] = value;
    } else if (value && typeof value === "object") {
      Object.assign(result, flatten(value as Translations, fullKey));
    }
  }
  return result;
}

// ─── Locale file cache ────────────────────────────────────────────────────────

const localeCache = new Map<LocaleCode, Record<string, string>>();
let englishFallback: Record<string, string> = {};

async function loadLocale(code: LocaleCode): Promise<Record<string, string>> {
  if (localeCache.has(code)) return localeCache.get(code)!;
  try {
    const mod = await import(`@/i18n/locales/${code}.json`);
    const flat = flatten(mod.default ?? mod);
    localeCache.set(code, flat);
    if (code === "en") englishFallback = flat;
    return flat;
  } catch {
    return englishFallback;
  }
}

// ─── Provider ─────────────────────────────────────────────────────────────────

type Props = { children: ReactNode };

export default function I18nProvider({ children }: Props) {
  const [locale, setLocaleState] = useState<LocaleCode>(DEFAULT_LOCALE);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [isLoaded, setIsLoaded] = useState(false);

  // Initial load: detect stored/browser locale and preload English fallback
  useEffect(() => {
    const detected = getStoredLocale();
    const load = async () => {
      // Always pre-load English for fallback
      const en = await loadLocale("en");
      englishFallback = en;

      if (detected !== "en") {
        const dict = await loadLocale(detected);
        setTranslations({ ...en, ...dict });
      } else {
        setTranslations(en);
      }

      setLocaleState(detected);
      applyDirection(detected);
      setIsLoaded(true);
    };
    load();
  }, []);

  const setLocale = useCallback(async (code: LocaleCode) => {
    setStoredLocale(code);
    const en = englishFallback;
    if (code !== "en") {
      const dict = await loadLocale(code);
      setTranslations({ ...en, ...dict });
    } else {
      setTranslations(en);
    }
    setLocaleState(code);
    applyDirection(code);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      let value = translations[key] ?? englishFallback[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          value = value.replaceAll(`{${k}}`, String(v));
        }
      }
      return value;
    },
    [translations],
  );

  const dir = isRTL(locale) ? "rtl" : "ltr";

  const value = useMemo(
    () => ({ locale, dir: dir as "ltr" | "rtl", setLocale, t }),
    [locale, dir, setLocale, t],
  );

  // Don't flash untranslated content while loading
  if (!isLoaded) return null;

  return (
    <I18nContext.Provider value={value}>
      <div dir={dir} style={{ minHeight: "100%" }}>
        {children}
      </div>
    </I18nContext.Provider>
  );
}

// ─── Apply RTL direction to <html> ───────────────────────────────────────────

function applyDirection(code: LocaleCode) {
  if (typeof document === "undefined") return;
  const dir = isRTL(code) ? "rtl" : "ltr";
  document.documentElement.setAttribute("dir", dir);
  document.documentElement.setAttribute("lang", code);
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
