import { clearCallHandoffStorage } from "@/lib/call-handoff-storage";

export type AuthUserSettings = {
  languageCode: string;
  themeCode: string;
  profileFrameStyle?: string;
  chatBackgroundTheme?: string;
  notificationsEnabled?: boolean;
  messagePreviewEnabled?: boolean;
  notificationSound?: boolean;
  lastSeenPrivacy?: string;
  profilePhotoPrivacy?: string;
  readReceiptsEnabled?: boolean;
};

export type AuthUser = {
  id: string;
  fullName: string;
  phoneNumber: string;
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
  settings?: AuthUserSettings | null;
};

const AUTH_USER_KEY = "babbleCurrentUser";
const AUTH_TOKEN_KEY = "babbleAccessToken";
const AUTH_SESSION_CHANGED_EVENT = "babble:auth-session-changed";

type AuthSessionChangeReason =
  | "login"
  | "logout"
  | "session-expired"
  | "user-updated";

function notifyAuthSessionChanged(reason: AuthSessionChangeReason) {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent(AUTH_SESSION_CHANGED_EVENT, {
      detail: { reason },
    }),
  );
}

function getRawStoredAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;

  const raw = localStorage.getItem(AUTH_USER_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

function getRawStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getStoredAuthSession() {
  const user = getRawStoredAuthUser();
  const accessToken = getRawStoredAccessToken();

  if (!user || !accessToken) {
    return null;
  }

  return { user, accessToken };
}

export function getStoredAuthSnapshot() {
  if (typeof window === "undefined") {
    return "server";
  }

  return JSON.stringify({
    user: localStorage.getItem(AUTH_USER_KEY),
    accessToken: localStorage.getItem(AUTH_TOKEN_KEY),
  });
}

export function getStoredAuthUser(): AuthUser | null {
  return getStoredAuthSession()?.user ?? null;
}

export function setStoredAuthUser(user: AuthUser) {
  if (typeof window === "undefined") return;

  if (!getRawStoredAccessToken()) {
    clearStoredAuth("logout");
    return;
  }

  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  notifyAuthSessionChanged("user-updated");
}

export function clearStoredAuthUser() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_USER_KEY);
  notifyAuthSessionChanged("logout");
}

export function getStoredAccessToken(): string | null {
  return getStoredAuthSession()?.accessToken ?? null;
}

export function setStoredAccessToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  notifyAuthSessionChanged("login");
}

export function setStoredAuthSession(user: AuthUser, accessToken: string) {
  if (typeof window === "undefined") return;

  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
  notifyAuthSessionChanged("login");
}

export function clearStoredAccessToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  notifyAuthSessionChanged("logout");
}

export function clearStoredAuth(reason: AuthSessionChangeReason = "logout") {
  if (typeof window === "undefined") return;

  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  clearCallHandoffStorage();
  notifyAuthSessionChanged(reason);
}

export function expireStoredAuthSession() {
  clearStoredAuth("session-expired");
}

export function subscribeToAuthSessionChanges(callback: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  function handleStorage(event: StorageEvent) {
    if (
      event.key === AUTH_USER_KEY ||
      event.key === AUTH_TOKEN_KEY ||
      event.key === null
    ) {
      callback();
    }
  }

  function handleSameTabChange() {
    callback();
  }

  window.addEventListener("storage", handleStorage);
  window.addEventListener(AUTH_SESSION_CHANGED_EVENT, handleSameTabChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, handleSameTabChange);
  };
}

export function isAuthSessionError(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const normalizedMessage = message.toLowerCase();

  return (
    normalizedMessage.includes("unauthorized") ||
    normalizedMessage.includes("auth") ||
    normalizedMessage.includes("token") ||
    normalizedMessage.includes("jwt") ||
    normalizedMessage.includes("expired") ||
    normalizedMessage.includes("invalid")
  );
}
