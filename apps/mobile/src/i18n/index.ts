import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

export type LocaleCode =
  | 'en' | 'ar' | 'de' | 'es' | 'fr' | 'he' | 'hi'
  | 'id' | 'it' | 'ja' | 'ko' | 'nl' | 'pcm' | 'pl' | 'pt'
  | 'ru' | 'sw' | 'tr' | 'uk' | 'vi' | 'yo' | 'zh';

export interface LanguageConfig {
  code: LocaleCode;
  label: string;
  english: string;
  rtl: boolean;
  flag: string;
}

export const LANGUAGES: LanguageConfig[] = [
  { code: 'en',  label: 'English',          english: 'English',          rtl: false, flag: '🇬🇧' },
  { code: 'ar',  label: 'العربية',           english: 'Arabic',           rtl: true,  flag: '🇸🇦' },
  { code: 'de',  label: 'Deutsch',           english: 'German',           rtl: false, flag: '🇩🇪' },
  { code: 'es',  label: 'Español',           english: 'Spanish',          rtl: false, flag: '🇪🇸' },
  { code: 'fr',  label: 'Français',          english: 'French',           rtl: false, flag: '🇫🇷' },
  { code: 'he',  label: 'עברית',             english: 'Hebrew',           rtl: true,  flag: '🇮🇱' },
  { code: 'hi',  label: 'हिन्दी',             english: 'Hindi',            rtl: false, flag: '🇮🇳' },
  { code: 'id',  label: 'Bahasa Indonesia',  english: 'Indonesian',       rtl: false, flag: '🇮🇩' },
  { code: 'it',  label: 'Italiano',          english: 'Italian',          rtl: false, flag: '🇮🇹' },
  { code: 'ja',  label: '日本語',             english: 'Japanese',         rtl: false, flag: '🇯🇵' },
  { code: 'ko',  label: '한국어',             english: 'Korean',           rtl: false, flag: '🇰🇷' },
  { code: 'nl',  label: 'Nederlands',        english: 'Dutch',            rtl: false, flag: '🇳🇱' },
  { code: 'pcm', label: 'Naija',             english: 'Nigerian Pidgin',  rtl: false, flag: '🇳🇬' },
  { code: 'pl',  label: 'Polski',            english: 'Polish',           rtl: false, flag: '🇵🇱' },
  { code: 'pt',  label: 'Português',         english: 'Portuguese',       rtl: false, flag: '🇵🇹' },
  { code: 'ru',  label: 'Русский',           english: 'Russian',          rtl: false, flag: '🇷🇺' },
  { code: 'sw',  label: 'Kiswahili',         english: 'Swahili',          rtl: false, flag: '🇰🇪' },
  { code: 'tr',  label: 'Türkçe',            english: 'Turkish',          rtl: false, flag: '🇹🇷' },
  { code: 'uk',  label: 'Українська',        english: 'Ukrainian',        rtl: false, flag: '🇺🇦' },
  { code: 'vi',  label: 'Tiếng Việt',        english: 'Vietnamese',       rtl: false, flag: '🇻🇳' },
  { code: 'yo',  label: 'Yorùbá',            english: 'Yoruba',           rtl: false, flag: '🇳🇬' },
  { code: 'zh',  label: '中文',               english: 'Chinese',          rtl: false, flag: '🇨🇳' },
];

export const RTL_LOCALES = new Set<LocaleCode>(['ar', 'he']);
const STORAGE_KEY = 'babble_lang';

const translations: Record<LocaleCode, Record<string, string>> = {} as Record<LocaleCode, Record<string, string>>;

function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === '_dir') continue;
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      result[fullKey] = value;
    } else if (value && typeof value === 'object') {
      Object.assign(result, flatten(value as Record<string, unknown>, fullKey));
    }
  }
  return result;
}

// Bundled translations (loaded at build time)
const localeModules: Record<LocaleCode, () => Record<string, unknown>> = {
  en: () => require('./locales/en.json'),
  ar: () => require('./locales/ar.json'),
  de: () => require('./locales/de.json'),
  es: () => require('./locales/es.json'),
  fr: () => require('./locales/fr.json'),
  he: () => require('./locales/he.json'),
  hi: () => require('./locales/hi.json'),
  id: () => require('./locales/id.json'),
  it: () => require('./locales/it.json'),
  ja: () => require('./locales/ja.json'),
  ko: () => require('./locales/ko.json'),
  nl: () => require('./locales/nl.json'),
  pcm: () => require('./locales/pcm.json'),
  pl: () => require('./locales/pl.json'),
  pt: () => require('./locales/pt.json'),
  ru: () => require('./locales/ru.json'),
  sw: () => require('./locales/sw.json'),
  tr: () => require('./locales/tr.json'),
  uk: () => require('./locales/uk.json'),
  vi: () => require('./locales/vi.json'),
  yo: () => require('./locales/yo.json'),
  zh: () => require('./locales/zh.json'),
};

export function loadLocale(code: LocaleCode): void {
  if (translations[code]) return;
  const mod = localeModules[code]?.();
  if (mod) translations[code] = flatten(mod);
}

let currentLocale: LocaleCode = 'en';

export function getCurrentLocale(): LocaleCode {
  return currentLocale;
}

export function isRTL(code?: LocaleCode): boolean {
  return RTL_LOCALES.has(code ?? currentLocale);
}

export async function initI18n(): Promise<LocaleCode> {
  loadLocale('en');
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  if (stored && LANGUAGES.some((l) => l.code === stored)) {
    currentLocale = stored as LocaleCode;
  } else {
    const deviceLang = getLocales()[0]?.languageCode ?? 'en';
    currentLocale = LANGUAGES.some((l) => l.code === deviceLang)
      ? (deviceLang as LocaleCode)
      : 'en';
  }
  loadLocale(currentLocale);
  return currentLocale;
}

export async function setLocale(code: LocaleCode): Promise<void> {
  loadLocale(code);
  currentLocale = code;
  await AsyncStorage.setItem(STORAGE_KEY, code);
}

export function t(key: string, params?: Record<string, string | number>): string {
  const dict = translations[currentLocale] ?? {};
  const fallback = translations['en'] ?? {};
  let value = dict[key] ?? fallback[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }
  return value;
}
