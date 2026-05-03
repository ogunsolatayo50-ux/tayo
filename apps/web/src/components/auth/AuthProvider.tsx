"use client";

import {
  createContext,
  FormEvent,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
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
import { apiFetch } from "@/lib/api";
import {
  createIdentityKeyBackup,
  ensureIdentityKeyPair,
  getStoredPublicIdentityKey,
  hasStoredIdentityKeyPair,
  restoreIdentityKeyBackup,
} from "@/lib/e2ee";

type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  isReady: boolean;
  login: (user: AuthUser, accessToken: string) => void;
  logout: () => void;
  updateUser: (user: AuthUser) => void;
};

type IdentityKeyBackupResponse = {
  hasBackup: boolean;
  publicIdentityKey?: string | null;
  encryptedPrivateIdentityKeyBackup?: string | null;
  identityKeyBackupSalt?: string | null;
  identityKeyBackupKdf?: string | null;
  identityKeyBackupVersion?: number | null;
  identityKeyBackupCreatedAt?: string | null;
};

type IdentityModalState =
  | {
      mode: "setup";
      backup?: undefined;
    }
  | {
      mode: "restore";
      backup: IdentityKeyBackupResponse;
    };

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

type AuthProviderProps = {
  children: ReactNode;
};

function subscribe() {
  return () => {};
}

async function readJsonSafely(response: Response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export default function AuthProvider({ children }: AuthProviderProps) {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  const [authVersion, setAuthVersion] = useState(0);
  const [identityModal, setIdentityModal] =
    useState<IdentityModalState | null>(null);
  const [recoveryPassphrase, setRecoveryPassphrase] = useState("");
  const [identityErrorMessage, setIdentityErrorMessage] = useState("");
  const [isIdentitySubmitting, setIsIdentitySubmitting] = useState(false);
  const [skippedSetupBackupUserId, setSkippedSetupBackupUserId] = useState<
    string | null
  >(null);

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
    setIdentityModal(null);
    setRecoveryPassphrase("");
    setIdentityErrorMessage("");
    setSkippedSetupBackupUserId(null);
    setAuthVersion((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!isClient || !user || !accessToken) return;

    let isActive = true;

    async function prepareIdentityKeys() {
      try {
        const response = await apiFetch("/users/me/identity-key-backup", {
          auth: true,
        });
        const backup = (await readJsonSafely(
          response,
        )) as IdentityKeyBackupResponse | null;

        if (!isActive || !response.ok) return;

        const hasLocalIdentityKeys = hasStoredIdentityKeyPair(user.id);

        if (hasLocalIdentityKeys) {
          const localPublicKey = getStoredPublicIdentityKey(user.id);

          if (localPublicKey && backup?.publicIdentityKey !== localPublicKey) {
            await apiFetch("/users/me/identity-key", {
              method: "PATCH",
              auth: true,
              body: JSON.stringify({
                publicIdentityKey: localPublicKey,
              }),
            });
          }

          if (
            !backup?.hasBackup &&
            skippedSetupBackupUserId !== user.id &&
            isActive
          ) {
            setIdentityModal({ mode: "setup" });
          }

          return;
        }

        if (
          backup?.hasBackup &&
          backup.encryptedPrivateIdentityKeyBackup &&
          backup.identityKeyBackupSalt
        ) {
          setIdentityModal({
            mode: "restore",
            backup,
          });
          return;
        }

        const { publicKey } = await ensureIdentityKeyPair(user.id);

        await apiFetch("/users/me/identity-key", {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({
            publicIdentityKey: publicKey,
          }),
        });

        if (skippedSetupBackupUserId !== user.id && isActive) {
          setIdentityModal({ mode: "setup" });
        }
      } catch (error) {
        console.error("Could not prepare identity keys.", error);
      }
    }

    void prepareIdentityKeys();

    return () => {
      isActive = false;
    };
  }, [accessToken, isClient, skippedSetupBackupUserId, user]);

  async function handleIdentitySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !identityModal) return;

    try {
      setIsIdentitySubmitting(true);
      setIdentityErrorMessage("");

      if (identityModal.mode === "setup") {
        const backupPayload = await createIdentityKeyBackup(
          user.id,
          recoveryPassphrase,
        );

        const response = await apiFetch("/users/me/identity-key-backup", {
          method: "PUT",
          auth: true,
          body: JSON.stringify(backupPayload),
        });

        const updatedUser = (await readJsonSafely(response)) as AuthUser | null;

        if (!response.ok || !updatedUser) {
          throw new Error("Could not save identity key backup.");
        }

        updateUser(updatedUser);
        setIdentityModal(null);
        setRecoveryPassphrase("");
        return;
      }

      const restored = await restoreIdentityKeyBackup({
        userId: user.id,
        passphrase: recoveryPassphrase,
        encryptedPrivateIdentityKeyBackup:
          identityModal.backup.encryptedPrivateIdentityKeyBackup ?? "",
        identityKeyBackupSalt: identityModal.backup.identityKeyBackupSalt ?? "",
      });

      const response = await apiFetch("/users/me/identity-key", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          publicIdentityKey: restored.publicKey,
        }),
      });

      const updatedUser = (await readJsonSafely(response)) as AuthUser | null;

      if (response.ok && updatedUser) {
        updateUser(updatedUser);
      }

      setIdentityModal(null);
      setRecoveryPassphrase("");
    } catch (error) {
      console.error(error);
      setIdentityErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not update encryption recovery.",
      );
    } finally {
      setIsIdentitySubmitting(false);
    }
  }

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

  return (
    <AuthContext.Provider value={value}>
      {children}

      {identityModal ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 px-4 py-6">
          <form
            onSubmit={handleIdentitySubmit}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <p className="text-sm font-semibold uppercase tracking-wide text-[#2A9FD6]">
              End-to-end encryption
            </p>

            <h2 className="mt-2 text-2xl font-black text-[#1F2937]">
              {identityModal.mode === "restore"
                ? "Restore this device"
                : "Set up recovery"}
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#6B7280]">
              {identityModal.mode === "restore"
                ? "Enter your recovery passphrase to restore your private encryption key on this browser. This lets old chats decrypt here without the server seeing your key."
                : "Create a recovery passphrase. Your private encryption key will be encrypted in this browser before backup, so the server cannot read it."}
            </p>

            <label className="mt-5 block text-sm font-medium text-[#374151]">
              Recovery passphrase
            </label>
            <input
              type="password"
              value={recoveryPassphrase}
              onChange={(event) => setRecoveryPassphrase(event.target.value)}
              placeholder="At least 12 characters"
              className="mt-2 w-full rounded-2xl border border-[#D1D5DB] px-4 py-3 text-[#1F2937] outline-none transition focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#81D8D0]/20"
            />

            {identityErrorMessage ? (
              <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                {identityErrorMessage}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              {identityModal.mode === "setup" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSkippedSetupBackupUserId(user?.id ?? null);
                    setIdentityModal(null);
                    setRecoveryPassphrase("");
                    setIdentityErrorMessage("");
                  }}
                  className="rounded-2xl px-4 py-3 text-sm font-semibold text-[#6B7280] transition hover:bg-[#F3F4F6]"
                >
                  Later
                </button>
              ) : (
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-2xl px-4 py-3 text-sm font-semibold text-[#6B7280] transition hover:bg-[#F3F4F6]"
                >
                  Log out
                </button>
              )}

              <button
                type="submit"
                disabled={isIdentitySubmitting}
                className="rounded-2xl bg-[#2A9FD6] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#238fc1] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isIdentitySubmitting
                  ? "Working..."
                  : identityModal.mode === "restore"
                    ? "Restore device"
                    : "Save recovery"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
