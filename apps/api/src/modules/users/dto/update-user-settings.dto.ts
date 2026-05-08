import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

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
  'curved-rhombus',
] as const;

export const SUPPORTED_CHAT_BACKGROUND_THEMES = [
  'default',
  'minimal',
  'soft-blue',
  'mint',
  'warm',
  'dark',
] as const;

export const SUPPORTED_PRIVACY_LEVELS = [
  'everyone',
  'contacts',
  'nobody',
] as const;

export type SupportedProfileFrameStyle =
  (typeof SUPPORTED_PROFILE_FRAME_STYLES)[number];

export type SupportedChatBackgroundTheme =
  (typeof SUPPORTED_CHAT_BACKGROUND_THEMES)[number];

export type SupportedPrivacyLevel = (typeof SUPPORTED_PRIVACY_LEVELS)[number];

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

  @IsOptional()
  @IsBoolean()
  notificationsEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  messagePreviewEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  notificationSound?: boolean;

  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_PRIVACY_LEVELS)
  lastSeenPrivacy?: SupportedPrivacyLevel;

  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_PRIVACY_LEVELS)
  profilePhotoPrivacy?: SupportedPrivacyLevel;

  @IsOptional()
  @IsBoolean()
  readReceiptsEnabled?: boolean;
}
