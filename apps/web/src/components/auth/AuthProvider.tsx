"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AuthUser,
  clearStoredAuth,
  getStoredAccessToken,
  getStoredAuthUser,
  setStoredAccessToken,
  setStoredAuthUser,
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

function subscribe() {
  return () => {};
}

export default function AuthProvider({ children }: AuthProviderProps) {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  const [authVersion, setAuthVersion] = useState(0);

  const user = useMemo(() => {
    void authVersion;
    return isClient ? getStoredAuthUser() : null;
  }, [isClient, authVersion]);

  const accessToken = useMemo(() => {
    void authVersion;
    return isClient ? getStoredAccessToken() : null;
  }, [isClient, authVersion]);

  const isReady = isClient;

  const updateUser = useCallback((nextUser: AuthUser) => {
    setStoredAuthUser(nextUser);
    setAuthVersion((value) => value + 1);
  }, []);

  const login = useCallback((nextUser: AuthUser, nextAccessToken: string) => {
    setStoredAuthUser(nextUser);
    setStoredAccessToken(nextAccessToken);
    setAuthVersion((value) => value + 1);
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setAuthVersion((value) => value + 1);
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
