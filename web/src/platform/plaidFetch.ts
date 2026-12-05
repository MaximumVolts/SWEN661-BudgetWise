import { SANDBOX_HOST, type Fetch } from '../../../src/repositories/sandboxPlaidApi';
import { keyValueStore } from './keyValueStore';

/**
 * Where Plaid requests go (VITE_PLAID_PROXY, see web/vite.config.ts): by default this site's own
 * /plaid route, which forwards them to Plaid's sandbox; empty when this copy of the site can't
 * forward them (GitHub Pages only serves files).
 */
const configured = import.meta.env.VITE_PLAID_PROXY;
const PROXY = (configured ?? `${import.meta.env.BASE_URL}plaid`).replace(/\/+$/, '');

/**
 * Plaid's answer when bank linking is off: an error in Plaid's own shape, so the app shows its
 * message where it shows any other Plaid error (instead of "check your connection").
 */
const LINKING_OFF = JSON.stringify({
  error_code: 'PACE_LINKING_UNAVAILABLE',
  error_message: 'No Plaid forwarding service is set for this site (VITE_PLAID_PROXY)',
  display_message:
    "Connecting a bank isn’t available on this copy of Pace. Everything else works: add accounts, budgets and bills yourself.",
});

/**
 * Plaid requests that only *read* bank data. Their last answer is kept so the app still shows
 * balances and transactions with no connection. Requests that create or exchange tokens are never
 * kept (their answers hold access tokens, which only the encrypted vault stores).
 */
const READS = new Set(['/accounts/get', '/accounts/balance/get', '/transactions/sync', '/transactions/recurring/get']);

/** A cache entry's key: a hash of the request, so the sandbox secret in its body isn't stored. */
async function cacheKey(path: string, body: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${path}\n${body}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * [Fetch] for the Plaid sandbox client in the browser. Plaid doesn't take requests from web pages,
 * so they go to a forwarding service (by default this site's own /plaid route). Offline (or
 * when the request fails to get through), a read is answered from the last copy of its answer.
 */
export const browserPlaidFetch: Fetch = async (url, init) => {
  const target = new URL(url);
  // The sandbox client only ever calls the sandbox host; anything else is refused here too.
  if (target.protocol !== 'https:' || target.host !== SANDBOX_HOST) throw new Error('Only Plaid sandbox requests are allowed');
  const path = target.pathname;
  const cacheable = READS.has(path);
  const key = cacheable ? await cacheKey(path, init.body) : undefined;

  const fromCache = async () => {
    const text = key && (await keyValueStore.get<string>('bankCache', key));
    return text ? { status: 200, text: async () => text } : undefined;
  };

  if (!PROXY) return { status: 503, text: async () => LINKING_OFF };
  if (navigator.onLine === false) {
    const cached = await fromCache();
    if (cached) return cached;
  }
  try {
    const response = await fetch(`${PROXY}${path}`,{ method: init.method, headers: init.headers, body: init.body });
    const text = await response.text();
    if (key && response.status === 200) await keyValueStore.set('bankCache', key, text).catch(() => {});
    return { status: response.status, text: async () => text };
  } catch (e) {
    const cached = await fromCache();
    if (cached) return cached;
    throw e;
  }
};
