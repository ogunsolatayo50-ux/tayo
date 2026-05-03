import { IsIn, IsOptional, IsString } from 'class-validator';

export const SUPPORTED_LANGUAGE_CODES = [
  'en',
  'fr',
  'es',
  'pt',
  'de',
  'it',
  'nl',
  'pl',
  'he',
  'ar',
  'tr',
  'ru',
  'uk',
  'hi',
  'bn',
  'ur',
  'zh',
  'ja',
  'ko',
  'sw',
  'yo',
  'ig',
  'ha',
  'am',
] as const;

export const SUPPORTED_THEME_CODES = [
  'minimalism',
  'expressionism',
  'renaissance',
  'pop-art',
  'impressionism',
  'baroque',
  'christian',
  'african-minimalist-art',
] as const;

export const SUPPORTED_PROFILE_FRAME_STYLES = [
  'circle',
  'curved-square',
] as const;

export const SUPPORTED_CHAT_BACKGROUND_THEMES = [
  'default',
  'minimal',
  'soft-blue',
  'mint',
  'warm',
  'dark',
] as const;

export type SupportedProfileFrameStyle =
  (typeof SUPPORTED_PROFILE_FRAME_STYLES)[number];

export type SupportedChatBackgroundTheme =
  (typeof SUPPORTED_CHAT_BACKGROUND_THEMES)[number];

export class UpdateUserSettingsDto {
  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_LANGUAGE_CODES)
  languageCode?: string;

  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_THEME_CODES)
  themeCode?: string;

  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_PROFILE_FRAME_STYLES)
  profileFrameStyle?: SupportedProfileFrameStyle;

  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_CHAT_BACKGROUND_THEMES)
  chatBackgroundTheme?: SupportedChatBackgroundTheme;
}
