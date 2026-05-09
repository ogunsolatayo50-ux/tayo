/**
 * Biometric authentication layer.
 *
 * iOS: Face ID / Touch ID via LocalAuthentication
 * Android: Fingerprint / Face unlock via BiometricPrompt
 *
 * Uses react-native-biometrics for a unified API.
 * Install: npm install react-native-biometrics
 */
import ReactNativeBiometrics, { BiometryTypes } from "react-native-biometrics";

const rnBiometrics = new ReactNativeBiometrics({ allowDeviceCredentials: true });

export type BiometricResult =
  | { success: true }
  | { success: false; error: string };

// ─── Check availability ──────────────────────────────────────────────────────

export async function getBiometricType(): Promise<BiometryTypes | null> {
  const { available, biometryType } = await rnBiometrics.isSensorAvailable();
  return available ? biometryType ?? null : null;
}

export async function isBiometricEnrolled(): Promise<boolean> {
  const { available } = await rnBiometrics.isSensorAvailable();
  return available;
}

// ─── Authenticate ────────────────────────────────────────────────────────────

export async function authenticate(
  reason = "Authenticate to access Babble",
): Promise<BiometricResult> {
  const available = await isBiometricEnrolled();
  if (!available) {
    return { success: false, error: "Biometric authentication not available" };
  }

  const { success, error } = await rnBiometrics.simplePrompt({ promptMessage: reason });

  if (success) return { success: true };
  return { success: false, error: error ?? "Authentication failed" };
}

// ─── Cryptographic signature (for key-confirmation flows) ───────────────────

export async function createBiometricKeyPair(): Promise<{ publicKey: string }> {
  const { publicKey } = await rnBiometrics.createKeys();
  return { publicKey };
}

export async function signWithBiometricKey(
  payload: string,
  promptMessage = "Sign in to Babble",
): Promise<{ signature: string } | null> {
  const result = await rnBiometrics.createSignature({
    promptMessage,
    payload,
  });

  if (!result.success) return null;
  return { signature: result.signature! };
}

export async function deleteBiometricKeys(): Promise<void> {
  await rnBiometrics.deleteKeys();
}
