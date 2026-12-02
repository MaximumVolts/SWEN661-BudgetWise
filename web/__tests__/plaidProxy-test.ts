// The Plaid forwarder (web/plaid-proxy/worker.js), which lets the GitHub Pages site reach Plaid's
// sandbox: what it forwards, the CORS headers it adds, and everything it refuses.
import worker, { ENDPOINTS } from '../plaid-proxy/worker.js';

const SITE = 'https://maximumvolts.github.io';
const env = { ALLOWED_ORIGINS: `${SITE}, http://localhost:4173` };
const PROXY = 'https://pace-plaid-proxy.example.workers.dev';

const call = (path: string, init: { method?: string; origin?: string | null; body?: string } = {}) => {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (init.origin !== null) headers.set('Origin', init.origin ?? SITE);
  return worker.fetch(new Request(`${PROXY}${path}`, { method: init.method ?? 'POST', headers, body: init.method === 'OPTIONS' || init.method === 'GET' ? undefined : (init.body ?? '{"client_id":"x"}') }), env);
};

let upstream: jest.Mock;
beforeEach(() => {
  upstream = jest.fn(async () => new Response('{"accounts":[]}', { status: 200, headers: { 'Set-Cookie': 'x=1' } }));
  globalThis.fetch = upstream as never;
});

test('forwards the app’s requests to Plaid’s sandbox, with CORS headers for the site', async () => {
  const res = await call('/accounts/get', { body: '{"client_id":"id","secret":"s","access_token":"access-sandbox-1"}' });
  expect(res.status).toBe(200);
  expect(await res.text()).toBe('{"accounts":[]}');
  expect(upstream).toHaveBeenCalledWith('https://sandbox.plaid.com/accounts/get', expect.objectContaining({ method: 'POST', body: '{"client_id":"id","secret":"s","access_token":"access-sandbox-1"}' }));
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
  expect(res.headers.get('Cache-Control')).toBe('no-store');
  // Nothing of Plaid's response headers is passed on but the JSON.
  expect(res.headers.get('Set-Cookie')).toBeNull();
});

test('every endpoint the app uses is allowed, and its errors come back as they are', async () => {
  expect(ENDPOINTS.size).toBe(7);
  upstream.mockImplementation(async () => new Response('{"error_code":"INVALID_API_KEYS"}', { status: 400 }));
  for (const path of ENDPOINTS) {
    const res = await call(path);
    expect(res.status).toBe(400);
    expect(JSON.parse(await res.text()).error_code).toBe('INVALID_API_KEYS');
  }
});

test('answers the browser’s preflight', async () => {
  const res = await call('/transactions/sync', { method: 'OPTIONS' });
  expect(res.status).toBe(204);
  expect(res.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
  expect(res.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
  expect(upstream).not.toHaveBeenCalled();
});

test('refuses other sites, other paths, other methods and oversized bodies; never forwards them', async () => {
  expect((await call('/accounts/get', { origin: 'https://evil.example' })).status).toBe(403);
  expect((await call('/accounts/get', { origin: null })).status).toBe(403);
  expect((await call('/link/token/create')).status).toBe(404); // not one Pace uses
  expect((await call('/../production/accounts/get')).status).toBe(404);
  const get = await call('/accounts/get', { method: 'GET' });
  expect(get.status).toBe(405);
  expect(get.headers.get('Allow')).toBe('POST, OPTIONS');
  expect((await call('/accounts/get', { body: `{"x":"${'a'.repeat(70 * 1024)}"}` })).status).toBe(413);
  expect(upstream).not.toHaveBeenCalled();
});

test('Plaid unreachable: a Plaid-style error the app can show', async () => {
  upstream.mockRejectedValue(new TypeError('network'));
  const res = await call('/accounts/get');
  expect(res.status).toBe(502);
  expect(JSON.parse(await res.text()).error_code).toBe('PLAID_UNREACHABLE');
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
});

test('with no allowed sites set, nothing is allowed', async () => {
  const res = await worker.fetch(new Request(`${PROXY}/accounts/get`, { method: 'POST', headers: { Origin: SITE }, body: '{}' }), {});
  expect(res.status).toBe(403);
});
