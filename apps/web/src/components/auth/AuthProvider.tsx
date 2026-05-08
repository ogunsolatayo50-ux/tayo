"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  AuthUser,
  clearStoredAuth,
  getStoredAuthSession,
  getStoredAuthSnapshot,
  setStoredAuthUser,
  setStoredAuthSession,
  subscribeToAuthSessionChanges,
} from "@/lib/auth-storage";

type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  isReady: boolean;
  login: (user: AuthUser, accessToken: string) => void;
  logout: () => void;
  updateUser: (user: AuthUser) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

type AuthProviderProps = {
  children: ReactNode;
};

export default function AuthProvider({ children }: AuthProviderProps) {
  const authSnapshot = useSyncExternalStore(
    subscribeToAuthSessionChanges,
    getStoredAuthSnapshot,
    () => "server",
  );
  const isReady = authSnapshot !== "server";
  const session = isReady ? getStoredAuthSession() : null;
  const user = session?.user ?? null;
  const accessToken = session?.accessToken ?? null;

  const updateUser = useCallback((nextUser: AuthUser) => {
    setStoredAuthUser(nextUser);
  }, []);

  const login = useCallback((nextUser: AuthUser, nextAccessToken: string) => {
    setStoredAuthSession(nextUser, nextAccessToken);
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isReady,
      login,
      logout,
      updateUser,
    }),
    [user, accessToken, isReady, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
