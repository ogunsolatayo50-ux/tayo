import { create } from 'zustand';
import { getToken, setToken, clearToken, getCurrentUser, setCurrentUser, clearCurrentUser } from '../lib/api';

export interface AuthUser {
  id: string;
  fullName: string;
  phoneNumber: string;
  username?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  initialize: () => Promise<void>;
  login: (user: AuthUser, token: string, refreshToken?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (partial: Partial<AuthUser>) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,

  initialize: async () => {
    try {
      const [token, user] = await Promise.all([getToken(), getCurrentUser()]);
      if (token && user) {
        set({ user: user as AuthUser, token, isAuthenticated: true });
      }
    } finally {
      set({ isLoading: false });
    }
  },

  login: async (user, token) => {
    await Promise.all([setToken(token), setCurrentUser(user as Record<string, unknown>)]);
    set({ user, token, isAuthenticated: true });
  },

  logout: async () => {
    await Promise.all([clearToken(), clearCurrentUser()]);
    set({ user: null, token: null, isAuthenticated: false });
  },

  updateUser: async (partial) => {
    const current = get().user;
    if (!current) return;
    const updated = { ...current, ...partial };
    await setCurrentUser(updated as Record<string, unknown>);
    set({ user: updated });
  },
}));
