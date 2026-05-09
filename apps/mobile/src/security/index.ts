/**
 * Mobile security layer — public API.
 *
 * Platform coverage:
 *   iOS   — Keychain Services, Face ID/Touch ID, SSL pinning
 *   Android — Keystore System, BiometricPrompt, SSL pinning
 *
 * Required native modules:
 *   npm install react-native-keychain react-native-biometrics react-native-mmkv react-native-ssl-pinning
 *
 * After install: npx pod-install (iOS) / ./gradlew build (Android)
 */

export * from "./keychain";
export * from "./biometric";
export * from "./ssl-pinning";
export * from "./secure-storage";

/**
 * Call on logout to wipe all locally cached secure data.
 */
export async function wipeSecureSession(): Promise<void> {
  const { clearAuthTokens, clearIdentityKey } = await import("./keychain");
  const { clearSecureStorage } = await import("./secure-storage");
  const { deleteBiometricKeys } = await import("./biometric");

  await Promise.allSettled([
    clearAuthTokens(),
    clearIdentityKey(),
    clearSecureStorage(),
    deleteBiometricKeys(),
  ]);
}
