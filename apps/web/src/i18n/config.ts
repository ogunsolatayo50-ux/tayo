export type LocaleCode =
  | 'en' | 'ar' | 'de' | 'es' | 'fr' | 'he' | 'hi'
  | 'id' | 'it' | 'ja' | 'ko' | 'nl' | 'pcm' | 'pl' | 'pt'
  | 'ru' | 'sw' | 'tr' | 'uk' | 'vi' | 'yo' | 'zh';

export interface LanguageConfig {
  code: LocaleCode;
  label: string;      // native name
  english: string;    // English name
  rtl: boolean;
  flag: string;       // emoji flag
}

export const LANGUAGES: LanguageConfig[] = [
  { code: 'en',  label: 'English',       english: 'English',          rtl: false, flag: '🇬🇧' },
  { code: 'ar',  label: 'العربية',        english: 'Arabic',           rtl: true,  flag: '🇸🇦' },
  { code: 'de',  label: 'Deutsch',        english: 'German',           rtl: false, flag: '🇩🇪' },
  { code: 'es',  label: 'Español',        english: 'Spanish',          rtl: false, flag: '🇪🇸' },
  { code: 'fr',  label: 'Français',       english: 'French',           rtl: false, flag: '🇫🇷' },
  { code: 'he',  label: 'עברית',          english: 'Hebrew',           rtl: true,  flag: '🇮🇱' },
  { code: 'hi',  label: 'हिन्दी',          english: 'Hindi',            rtl: false, flag: '🇮🇳' },
  { code: 'id',  label: 'Bahasa Indonesia',english: 'Indonesian',      rtl: false, flag: '🇮🇩' },
  { code: 'it',  label: 'Italiano',       english: 'Italian',          rtl: false, flag: '🇮🇹' },
  { code: 'ja',  label: '日本語',          english: 'Japanese',         rtl: false, flag: '🇯🇵' },
  { code: 'ko',  label: '한국어',          english: 'Korean',           rtl: false, flag: '🇰🇷' },
  { code: 'nl',  label: 'Nederlands',     english: 'Dutch',            rtl: false, flag: '🇳🇱' },
  { code: 'pcm', label: 'Naija',          english: 'Nigerian Pidgin',  rtl: false, flag: '🇳🇬' },
  { code: 'pl',  label: 'Polski',         english: 'Polish',           rtl: false, flag: '🇵🇱' },
  { code: 'pt',  label: 'Português',      english: 'Portuguese',       rtl: false, flag: '🇵🇹' },
  { code: 'ru',  label: 'Русский',        english: 'Russian',          rtl: false, flag: '🇷🇺' },
  { code: 'sw',  label: 'Kiswahili',      english: 'Swahili',          rtl: false, flag: '🇰🇪' },
  { code: 'tr',  label: 'Türkçe',         english: 'Turkish',          rtl: false, flag: '🇹🇷' },
  { code: 'uk',  label: 'Українська',     english: 'Ukrainian',        rtl: false, flag: '🇺🇦' },
  { code: 'vi',  label: 'Tiếng Việt',     english: 'Vietnamese',       rtl: false, flag: '🇻🇳' },
  { code: 'yo',  label: 'Yorùbá',         english: 'Yoruba',           rtl: false, flag: '🇳🇬' },
  { code: 'zh',  label: '中文',            english: 'Chinese',          rtl: false, flag: '🇨🇳' },
];

export const RTL_LOCALES = new Set<LocaleCode>(['ar', 'he']);

export const DEFAULT_LOCALE: LocaleCode = 'en';

export const LOCALE_STORAGE_KEY = 'babble_lang';

export function isRTL(code: string): boolean {
  return RTL_LOCALES.has(code as LocaleCode);
}

export function getLanguageConfig(code: string): LanguageConfig {
  return LANGUAGES.find(l => l.code === code) ?? LANGUAGES[0];
}

export function getStoredLocale(): LocaleCode {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored && LANGUAGES.some(l => l.code === stored)) {
    return stored as LocaleCode;
  }
  // Browser locale detection
  const browserLang = navigator.language.split('-')[0];
  if (LANGUAGES.some(l => l.code === browserLang)) {
    return browserLang as LocaleCode;
  }
  return DEFAULT_LOCALE;
}

export function setStoredLocale(code: LocaleCode): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LOCALE_STORAGE_KEY, code);
}
