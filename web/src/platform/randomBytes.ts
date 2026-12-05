/**
 * The one expo-crypto function the shared code uses (PasswordHasher's salts), from the browser's
 * own cryptographically secure generator. web/vite.config.ts points `expo-crypto` here.
 */
export function getRandomBytes(byteCount: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(byteCount));
}
