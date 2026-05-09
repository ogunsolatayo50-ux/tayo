/**
 * Encrypted local storage for non-credential data (draft messages, pending state, etc.)
 *
 * Uses react-native-mmkv with AES-256 encryption via a key stored in the keychain.
 * Install: npm install react-native-mmkv
 *
 * Sensitive auth credentials (tokens, identity key) live in keychain.ts — not here.
 */
import { MMKV } from "react-native-mmkv";
import { getAccessToken } from "./keychain";

let _storage: MMKV | null = null;

// Lazy-initialised with an encryption key derived from the access token.
// Wiped on logout via clearSecureStorage().
async function getStorage(): Promise<MMKV> {
  if (_storage) return _storage;

  const token = await getAccessToken();
  // Use first 32 chars of the access token as MMKV key (token is already high-entropy)
  const encryptionKey = token ? token.slice(0, 32) : "babble-unauth-key";

  _storage = new MMKV({ id: "babble-secure", encryptionKey });
  return _storage;
}

// ─── Generic helpers ─────────────────────────────────────────────────────────

export async function secureSet(key: string, value: string): Promise<void> {
  const storage = await getStorage();
  storage.set(key, value);
}

export async function secureGet(key: string): Promise<string | undefined> {
  const storage = await getStorage();
  return storage.getString(key);
}

export async function secureDelete(key: string): Promise<void> {
  const storage = await getStorage();
  storage.delete(key);
}

export async function clearSecureStorage(): Promise<void> {
  if (_storage) {
    _storage.clearAll();
    _storage = null;
  }
}

// ─── Typed helpers for common app state ─────────────────────────────────────

const KEYS = {
  DRAFT_PREFIX: "draft:",
  PENDING_SENDS: "pending_sends",
  LAST_SYNC: "last_sync",
} as const;

export async function setDraftMessage(chatId: string, text: string): Promise<void> {
  if (text.trim()) {
    await secureSet(`${KEYS.DRAFT_PREFIX}${chatId}`, text);
  } else {
    await secureDelete(`${KEYS.DRAFT_PREFIX}${chatId}`);
  }
}

export async function getDraftMessage(chatId: string): Promise<string> {
  return (await secureGet(`${KEYS.DRAFT_PREFIX}${chatId}`)) ?? "";
}

export async function setLastSyncTimestamp(timestamp: number): Promise<void> {
  await secureSet(KEYS.LAST_SYNC, String(timestamp));
}

export async function getLastSyncTimestamp(): Promise<number> {
  const raw = await secureGet(KEYS.LAST_SYNC);
  return raw ? Number(raw) : 0;
}
