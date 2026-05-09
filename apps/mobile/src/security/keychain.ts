/**
 * Secure credential storage using the platform keychain/keystore.
 *
 * iOS: Keychain Services (via react-native-keychain)
 * Android: Android Keystore System (via react-native-keychain)
 *
 * Required package: react-native-keychain
 * Install: npm install react-native-keychain
 */
import * as Keychain from "react-native-keychain";
import { Platform } from "react-native";

const SERVICE_NAME = "com.babble.app";
const ACCESS_TOKEN_KEY = "babble.access_token";
const REFRESH_TOKEN_KEY = "babble.refresh_token";
const IDENTITY_KEY_KEY = "babble.identity_key";

const KEYCHAIN_OPTIONS: Keychain.Options = {
  service: SERVICE_NAME,
  accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  // Biometric protection for sensitive keys only
  securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE,
};

// ─── Auth Tokens ────────────────────────────────────────────────────────────

export async function storeAccessToken(token: string): Promise<void> {
  await Keychain.setGenericPassword(ACCESS_TOKEN_KEY, token, {
    ...KEYCHAIN_OPTIONS,
    service: `${SERVICE_NAME}.access_token`,
  });
}

export async function getAccessToken(): Promise<string | null> {
  const result = await Keychain.getGenericPassword({
    service: `${SERVICE_NAME}.access_token`,
  });
  return result ? result.password : null;
}

export async function storeRefreshToken(token: string): Promise<void> {
  await Keychain.setGenericPassword(REFRESH_TOKEN_KEY, token, {
    ...KEYCHAIN_OPTIONS,
    service: `${SERVICE_NAME}.refresh_token`,
  });
}

export async function getRefreshToken(): Promise<string | null> {
  const result = await Keychain.getGenericPassword({
    service: `${SERVICE_NAME}.refresh_token`,
  });
  return result ? result.password : null;
}

export async function clearAuthTokens(): Promise<void> {
  await Promise.all([
    Keychain.resetGenericPassword({ service: `${SERVICE_NAME}.access_token` }),
    Keychain.resetGenericPassword({ service: `${SERVICE_NAME}.refresh_token` }),
  ]);
}

// ─── E2E Identity Key (biometric-protected) ─────────────────────────────────

export async function storeIdentityKey(
  privateKeyB64: string,
  promptMessage = "Authenticate to access your identity key",
): Promise<void> {
  const opts: Keychain.Options = {
    ...KEYCHAIN_OPTIONS,
    service: `${SERVICE_NAME}.identity_key`,
    accessControl:
      Platform.OS === "ios"
        ? Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE
        : Keychain.ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE,
    authenticationPrompt: { title: promptMessage },
  };
  await Keychain.setGenericPassword(IDENTITY_KEY_KEY, privateKeyB64, opts);
}

export async function getIdentityKey(
  promptMessage = "Authenticate to use your identity key",
): Promise<string | null> {
  const result = await Keychain.getGenericPassword({
    service: `${SERVICE_NAME}.identity_key`,
    authenticationPrompt: { title: promptMessage },
  });
  return result ? result.password : null;
}

export async function clearIdentityKey(): Promise<void> {
  await Keychain.resetGenericPassword({ service: `${SERVICE_NAME}.identity_key` });
}

// ─── Check Hardware Security ─────────────────────────────────────────────────

export async function getSecurityLevel(): Promise<Keychain.SECURITY_LEVEL | null> {
  return Keychain.getSecurityLevel(KEYCHAIN_OPTIONS);
}

export async function isBiometricAvailable(): Promise<boolean> {
  const level = await Keychain.getSupportedBiometryType();
  return level !== null;
}
