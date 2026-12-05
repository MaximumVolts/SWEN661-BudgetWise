/**
 * Pace's Plaid forwarder: a Cloudflare Worker that lets the web app talk to Plaid from a static host
 * (GitHub Pages). Plaid's API doesn't accept requests from web pages (no CORS), so the app sends
 * them here and this passes them on to Plaid's sandbox, adding the CORS headers browsers need.
 *
 * It holds no secrets and stores nothing: each request carries the user's own sandbox keys, as it
 * does from the phone app. What it allows is narrow on purpose:
 *  - only Plaid's **sandbox** host, never production;
 *  - only the endpoints Pace uses (src/repositories/sandboxPlaidApi.ts), only by POST;
 *  - only from the sites in ALLOWED_ORIGINS (wrangler.toml), e.g. https://<owner>.github.io;
 *  - small JSON bodies.
 *
 * Deploy: npm run plaid-proxy:deploy (see web/plaid-proxy/README.md).
 */

const PLAID_SANDBOX = 'https://sandbox.plaid.com';

/** The Plaid endpoints the app calls. */
export const ENDPOINTS = new Set([
  '/sandbox/public_token/create',
  '/item/public_token/exchange',
  '/accounts/get',
  '/accounts/balance/get',
  '/transactions/sync',
  '/transactions/recurring/get',
  '/item/remove',
]);

/** Plaid's requests are a few hundred bytes; anything this big isn't one of Pace's. */
const MAX_BODY_BYTES = 64 * 1024;

const allowedOrigins = (env) =>
  String(env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

const corsHeaders = (origin) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
});

/** An error in Plaid's own shape, so the app shows its message like any other Plaid error. */
const plaidError = (status, code, message, headers = {}) =>
  new Response(JSON.stringify({ error_type: 'PROXY_ERROR', error_code: code, error_message: message, display_message: null }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export default {
  /**
   * @param {Request} request
   * @param {{ ALLOWED_ORIGINS?: string }} env
   */
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    if (!allowedOrigins(env).includes(origin)) return plaidError(403, 'ORIGIN_NOT_ALLOWED', 'This site may not use the Pace Plaid forwarder.');
    const cors = corsHeaders(origin);

    const { pathname } = new URL(request.url);
    if (!ENDPOINTS.has(pathname)) return plaidError(404, 'NOT_FOUND', 'Not a Plaid endpoint Pace uses.', cors);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return plaidError(405, 'METHOD_NOT_ALLOWED', 'Plaid requests are POSTs.', { ...cors, Allow: 'POST, OPTIONS' });

    const body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return plaidError(413, 'REQUEST_TOO_LARGE', 'Request too large.', cors);

    let upstream;
    try {
      upstream = await fetch(`${PLAID_SANDBOX}${pathname}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    } catch {
      return plaidError(502, 'PLAID_UNREACHABLE', "Couldn't reach Plaid's sandbox.", cors);
    }
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  },
};
