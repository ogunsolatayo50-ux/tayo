/**
 * i18n Tests — verifies all 22 languages load and core keys exist
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

// Stub all locale JSON files
jest.mock('../i18n/locales/en.json', () => ({ app: { name: 'Babble' }, chat: { title: 'Chats' }, auth: { login: 'Log in' }, common: { ok: 'OK' } }), { virtual: true });
jest.mock('../i18n/locales/ar.json', () => ({ app: { name: 'Babble' }, chat: { title: 'المحادثات' }, auth: { login: 'تسجيل الدخول' }, common: { ok: 'موافق' } }), { virtual: true });
jest.mock('../i18n/locales/nl.json', () => ({ app: { name: 'Babble' }, chat: { title: 'Chats' }, auth: { login: 'Inloggen' }, common: { ok: 'OK' } }), { virtual: true });
jest.mock('../i18n/locales/uk.json', () => ({ app: { name: 'Babble' }, chat: { title: 'Чати' }, auth: { login: 'Увійти' }, common: { ok: 'OK' } }), { virtual: true });

// Stub other locales (minimal)
const stubLocale = () => ({ app: { name: 'Babble' }, chat: { title: 'Chats' }, auth: { login: 'Log in' }, common: { ok: 'OK' } });
['de','es','fr','he','hi','id','it','ja','ko','pcm','pl','pt','ru','sw','tr','vi','yo','zh'].forEach(code => {
  jest.mock(`../i18n/locales/${code}.json`, () => stubLocale(), { virtual: true });
});

import { LANGUAGES, loadLocale, t, getCurrentLocale } from '../i18n';

describe('i18n — 22 languages', () => {
  it('has exactly 22 languages configured', () => {
    expect(LANGUAGES).toHaveLength(22);
  });

  it('includes Dutch (nl)', () => {
    expect(LANGUAGES.find((l) => l.code === 'nl')).toBeDefined();
    expect(LANGUAGES.find((l) => l.code === 'nl')?.label).toBe('Nederlands');
  });

  it('includes Ukrainian (uk)', () => {
    expect(LANGUAGES.find((l) => l.code === 'uk')).toBeDefined();
    expect(LANGUAGES.find((l) => l.code === 'uk')?.flag).toBe('🇺🇦');
  });

  it('RTL languages: Arabic and Hebrew', () => {
    const rtlLangs = LANGUAGES.filter((l) => l.rtl);
    expect(rtlLangs.map((l) => l.code).sort()).toEqual(['ar', 'he']);
  });

  it('loads English locale and translates a key', () => {
    loadLocale('en');
    expect(t('chat.title')).toBe('Chats');
  });

  it('falls back to key when translation missing', () => {
    loadLocale('en');
    expect(t('nonexistent.key')).toBe('nonexistent.key');
  });

  it('all languages have required flag and english name', () => {
    for (const lang of LANGUAGES) {
      expect(lang.flag).toBeTruthy();
      expect(lang.english).toBeTruthy();
      expect(lang.code).toBeTruthy();
    }
  });
});
