import type { SecretVault } from '../../../src/repositories/secretVault';
import { keyValueStore } from './keyValueStore';

const KEY_ID = 'vault';

/**
 * [SecretVault] for the browser (Plaid access tokens). Each secret is encrypted with AES-GCM under
 * a key that WebCrypto generates as *non-extractable*: the key is kept in IndexedDB, but its bytes
 * can't be read back by any script, so a copy of the stored data alone doesn't reveal the tokens.
 */
export class BrowserVault implements SecretVault {
  private key?: Promise<CryptoKey>;
  private static id = (k: string) => `pace.${k.replace(/[^A-Za-z0-9._-]/g, '_')}`;

  async get(key: string) {
    const stored = await keyValueStore.get<{ iv: Uint8Array; data: ArrayBuffer }>('secrets', BrowserVault.id(key));
    if (!stored) return undefined;
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: stored.iv as BufferSource }, await this.cryptoKey(), stored.data);
      return new TextDecoder().decode(plain);
    } catch {
      return undefined; // the key was replaced (site data partly cleared): the secret can't be read
    }
  }

  async set(key: string, value: string) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.cryptoKey(), new TextEncoder().encode(value));
    await keyValueStore.set('secrets', BrowserVault.id(key), { iv, data });
  }

  delete(key: string) {
    return keyValueStore.delete('secrets', BrowserVault.id(key));
  }

  private cryptoKey(): Promise<CryptoKey> {
    return (this.key ??= (async () => {
      const existing = await keyValueStore.get<CryptoKey>('keys', KEY_ID);
      if (existing) return existing;
      const created = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await keyValueStore.set('keys', KEY_ID, created);
      return created;
    })());
  }
}
