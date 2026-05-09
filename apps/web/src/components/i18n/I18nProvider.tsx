"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
} from "react";
import { useAppSettings } from "@/components/settings/AppSettingsProvider";

type Dictionary = Record<string, string>;

const ENGLISH_DICTIONARY: Dictionary = {
  "common.profile": "Profile",
  "common.settings": "Settings",
  "common.logout": "Logout",
  "common.newChat": "New Chat",
  "common.close": "Close",
  "common.loading": "Loading...",
  "common.uploading": "Uploading...",
  "common.changeAvatar": "Change Avatar",
  "common.search": "Search",
  "common.selectLanguage": "Language",
  "common.selectTheme": "Chat background theme",
  "common.save": "Save",

  "auth.welcomeBack": "Welcome back to Babble",
  "auth.joinBabble": "Join Babble",
  "auth.loginSubtitle":
    "Log in with your phone number and continue your conversations.",
  "auth.signupSubtitle":
    "Create your account and start expressive conversations with a calm, modern messaging experience.",
  "auth.phoneNumber": "Phone number",
  "auth.fullName": "Full name",
  "auth.sendCode": "Send code",
  "auth.checking": "Checking...",
  "auth.createAccount": "Create account",
  "auth.creatingAccount": "Creating account...",
  "auth.alreadyHaveAccount": "Already have an account?",
  "auth.newHere": "New here?",
  "auth.logIn": "Log in",
  "auth.continue": "Continue",
  "auth.verifyStepInfo":
    "This screen is currently acting as the next step after login or signup.",

  "topbar.signedInAs": "Signed in as {name}",
  "topbar.welcome": "Welcome to Babble.",

  "settings.title": "Settings",
  "settings.languageTitle": "Language",
  "settings.languageDescription":
    "Choose the language you want to use in the app.",
  "settings.themeTitle": "Chat background theme",
  "settings.themeDescription":
    "Choose the artistic style for your chat environment.",

  "profile.title": "Profile",
  "profile.memberSince": "Member since {date}",
  "profile.photoTitle": "Profile photo",
  "profile.photoDescription":
    "Click your avatar or use the button below to upload a new profile picture.",

  "chats.title": "Chats",
  "chats.activeCount": "{count} active",
  "chats.selectOrCreate": "Select a chat or create a new one",
  "chats.startConversationHint":
    "Start a conversation from the New Chat button above.",
  "chats.startNewChat": "Start a New Chat",
  "chats.searchUsers": "Search users",
  "chats.orCreateManually": "Or create manually",
  "chats.searchUser": "Search user",
  "chats.searchByNameOrPhone": "Search by name or phone number",
  "chats.loadingChats": "Loading chats...",
  "chats.loadingUsers": "Loading users...",
  "chats.noUsersMatch": "No users match your search.",
  "chats.startChat": "Start chat",
  "chats.createNewChat": "Create New Chat",
  "chats.chatName": "Chat name",
  "chats.enterChatName": "Enter chat name",
  "chats.enterGroupName": "Enter group name",
  "chats.makeGroup": "Make this a group chat",
  "chats.addMembers": "Add members",
  "chats.searchUsersByName": "Search users by name or phone",
  "chats.selectedMembers": "{count} member selected",
  "chats.selectedMembersPlural": "{count} members selected",
  "chats.createChat": "Create Chat",
  "chats.creating": "Creating...",
  "chats.directConversation": "Direct conversation",
  "chats.membersCount": "{count} members",
  "chats.loadingChat": "Loading chat...",

  "conversation.noMessages": "No messages yet. Start the conversation.",
  "conversation.loadingMessages": "Loading messages...",
  "conversation.activeNow": "Active now",
  "conversation.offline": "Offline",
  "conversation.writeMessage": "Write a message...",
  "conversation.send": "Send",
  "conversation.sending": "Sending...",
  "conversation.sent": "Sent",
  "conversation.seen": "Seen",
  "conversation.typing": "{name} is typing...",

  "avatar.uploadFailed": "Upload failed.",
  "avatar.userNotFound": "User not found.",
};

const POLISH_DICTIONARY: Partial<Dictionary> = {
  "common.profile": "Profil",
  "common.settings": "Ustawienia",
  "common.logout": "Wyloguj",
  "common.newChat": "Nowy czat",
  "common.close": "Zamknij",
  "common.loading": "Ładowanie...",
  "common.uploading": "Przesyłanie...",
  "common.changeAvatar": "Zmień awatar",
  "auth.verifyStepInfo":
    "Ten ekran działa obecnie jako kolejny krok po logowaniu lub rejestracji.",
};

const RUSSIAN_DICTIONARY: Partial<Dictionary> = {
  "common.profile": "Профиль",
  "common.settings": "Настройки",
  "common.logout": "Выйти",
  "common.newChat": "Новый чат",
  "common.close": "Закрыть",
  "common.loading": "Загрузка...",
  "common.uploading": "Загрузка...",
  "common.changeAvatar": "Сменить аватар",
  "auth.verifyStepInfo":
    "Этот экран сейчас служит следующим шагом после входа или регистрации.",
};

const HEBREW_DICTIONARY: Partial<Dictionary> = {
  "common.profile": "פרופיל",
  "common.settings": "הגדרות",
  "common.logout": "התנתקות",
  "common.newChat": "צ׳אט חדש",
  "common.close": "סגור",
  "common.loading": "טוען...",
  "common.uploading": "מעלה...",
  "common.changeAvatar": "שנה תמונת פרופיל",
  "auth.verifyStepInfo":
    "המסך הזה משמש כרגע כשלב הבא לאחר התחברות או הרשמה.",
};

const DICTIONARIES: Record<string, Partial<Dictionary>> = {
  en: ENGLISH_DICTIONARY,
  pl: POLISH_DICTIONARY,
  ru: RUSSIAN_DICTIONARY,
  he: HEBREW_DICTIONARY,
};

type I18nContextValue = {
  languageCode: string;
  t: (key: string, params?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

type Props = {
  children: ReactNode;
};

export default function I18nProvider({ children }: Props) {
  const { settings } = useAppSettings();
  const languageCode = settings.languageCode || "en";

  const dictionary = useMemo(() => {
    return {
      ...ENGLISH_DICTIONARY,
      ...(DICTIONARIES[languageCode] ?? {}),
    };
  }, [languageCode]);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      let value = dictionary[key] ?? ENGLISH_DICTIONARY[key] ?? key;

      if (params) {
        for (const [paramKey, paramValue] of Object.entries(params)) {
          value = value.replaceAll(`{${paramKey}}`, String(paramValue));
        }
      }

      return value;
    },
    [dictionary],
  );

  const value = useMemo(
    () => ({
      languageCode,
      t,
    }),
    [languageCode, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);

  if (!context) {
    throw new Error("useI18n must be used inside I18nProvider");
  }

  return context;
}
