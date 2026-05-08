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
  avatarUrl?: string | null;
  createdAt: string;
  settings?: AuthUserSettings | null;
};

const AUTH_USER_KEY = "babbleCurrentUser";
const AUTH_TOKEN_KEY = "babbleAccessToken";

export function getStoredAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;

  const raw = localStorage.getItem(AUTH_USER_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setStoredAuthUser(user: AuthUser) {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

export function clearStoredAuthUser() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_USER_KEY);
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setStoredAccessToken(token: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearStoredAccessToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function clearStoredAuth() {
  clearStoredAuthUser();
  clearStoredAccessToken();
}
