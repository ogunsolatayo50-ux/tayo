/**
 * Babble API client.
 *
 * Reads JWT tokens from localStorage; handles 401 by attempting one refresh
 * and clearing tokens on failure. All requests are JSON.
 */

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const ACCESS_KEY = 'babble.access_token';
const REFRESH_KEY = 'babble.refresh_token';
const USER_KEY = 'babble.user';

export interface ApiUser {
  id: string;
  username: string;
  phone_number: string;
  first_name?: string;
  last_name?: string;
  bio?: string;
  avatar_url?: string;
  status: string;
  is_verified: boolean;
  last_seen_at?: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: ApiUser;
}

export class ApiError extends Error {
  status: number;
  body?: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const tokenStorage = {
  getAccess: (): string | null =>
    typeof window === 'undefined' ? null : localStorage.getItem(ACCESS_KEY),
  getRefresh: (): string | null =>
    typeof window === 'undefined' ? null : localStorage.getItem(REFRESH_KEY),
  setTokens: (access: string, refresh: string) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  setUser: (user: ApiUser) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  getUser: (): ApiUser | null => {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  clear: () => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

let refreshInFlight: Promise<string | null> | null = null;

async function tryRefresh(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return null;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!res.ok) {
        tokenStorage.clear();
        return null;
      }
      const data: AuthResponse = await res.json();
      tokenStorage.setTokens(data.access_token, data.refresh_token);
      tokenStorage.setUser(data.user);
      return data.access_token;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

interface RequestOpts {
  method?: string;
  body?: unknown;
  /** Skip the auth header entirely. Used for /auth/login and /auth/register. */
  noAuth?: boolean;
  /** Internal: don't retry on 401 (prevents refresh loop) */
  _retried?: boolean;
}

export async function api<T = unknown>(
  path: string,
  opts: RequestOpts = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (!opts.noAuth) {
    const token = tokenStorage.getAccess();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });

  if (res.status === 401 && !opts.noAuth && !opts._retried) {
    const newToken = await tryRefresh();
    if (newToken) {
      return api<T>(path, { ...opts, _retried: true });
    }
    // Refresh failed → clear and surface
    tokenStorage.clear();
  }

  if (!res.ok) {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // ignore
    }
    const message =
      (typeof body === 'object' && body && 'message' in body
        ? String((body as { message: unknown }).message)
        : null) ?? `HTTP ${res.status}`;
    throw new ApiError(res.status, message, body);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const auth = {
  register: (data: {
    username: string;
    phone_number: string;
    password: string;
    first_name?: string;
    last_name?: string;
  }) =>
    api<AuthResponse>('/auth/register', {
      method: 'POST',
      body: data,
      noAuth: true,
    }),
  login: (data: { identifier: string; password: string }) =>
    api<AuthResponse>('/auth/login', {
      method: 'POST',
      body: data,
      noAuth: true,
    }),
  me: () => api<{ id: string; username: string; phone_number: string }>('/auth/me'),
  logout: () => {
    tokenStorage.clear();
  },
};

export interface Chat {
  id: string;
  chat_type: 'direct' | 'group' | 'channel';
  name: string | null;
  description: string | null;
  avatar_url: string | null;
  created_by_id: string | null;
  is_encrypted: boolean;
  message_count: number;
  last_message_at: string | null;
  last_message_preview: string | null;
  is_archived: boolean;
  is_muted: boolean;
  created_at: string;
  updated_at: string;
  /** Computed by API on chat list responses */
  unread_count?: number;
}

export interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  message_type: string;
  content: string;
  is_encrypted: boolean;
  media_url: string | null;
  status: string;
  reply_to_id: string | null;
  reaction_count: number;
  reply_count: number;
  created_at: string;
  updated_at: string;
}

export const chats = {
  list: () => api<Chat[]>('/chats'),
  get: (id: string) => api<Chat>(`/chats/${id}`),
  createDirect: (otherUserId: string) =>
    api<Chat>('/chats', {
      method: 'POST',
      body: { chat_type: 'direct', member_ids: [otherUserId] },
    }),
  createGroup: (name: string, memberIds: string[]) =>
    api<Chat>('/chats', {
      method: 'POST',
      body: { chat_type: 'group', name, member_ids: memberIds },
    }),
  members: (chatId: string) =>
    api<Array<{ id: string; user_id: string; role: string; user: ApiUser }>>(
      `/chats/${chatId}/members`,
    ),
  markRead: (chatId: string, messageId?: string) =>
    api(`/chats/${chatId}/read`, {
      method: 'POST',
      body: messageId ? { message_id: messageId } : {},
    }),
};

export interface Reaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
  user?: ApiUser;
}

export const messages = {
  list: (chatId: string, opts: { limit?: number; before?: string } = {}) => {
    const qs = new URLSearchParams();
    if (opts.limit) qs.set('limit', String(opts.limit));
    if (opts.before) qs.set('before', opts.before);
    const q = qs.toString();
    return api<Message[]>(
      `/chats/${chatId}/messages${q ? `?${q}` : ''}`,
    );
  },
  send: (chatId: string, content: string) =>
    api<Message>(`/chats/${chatId}/messages`, {
      method: 'POST',
      body: { content },
    }),
  listReactions: (messageId: string) =>
    api<Reaction[]>(`/messages/${messageId}/reactions`),
  react: (messageId: string, emoji: string) =>
    api<Reaction>(`/messages/${messageId}/reactions`, {
      method: 'POST',
      body: { emoji },
    }),
  unreact: (messageId: string, emoji: string) =>
    api(`/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`, {
      method: 'DELETE',
    }),
};

export interface UpdateProfile {
  first_name?: string;
  last_name?: string;
  bio?: string;
  avatar_url?: string;
}

export const users = {
  list: () => api<ApiUser[]>('/users'),
  get: (id: string) => api<ApiUser>(`/users/${id}`),
  search: (q: string) =>
    api<ApiUser[]>(`/users/search?q=${encodeURIComponent(q)}`),
  me: () => api<ApiUser>('/users/me'),
  updateMe: (data: UpdateProfile) =>
    api<ApiUser>('/users/me', { method: 'PUT', body: data }),
};

export { API_BASE };
