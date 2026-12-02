// The web app's browser repositories (web/src/platform): the IndexedDB store, SQLite saved in it,
// the encrypted vault, notifications, statements and the Plaid fetch. They only store and fetch;
// these tests check they do that faithfully.
import { setImportMetaEnv } from '../test/browser';
import { BrowserSqlDatabase, browserDatabase } from '../src/platform/browserDatabase';
import { BrowserNotifications } from '../src/platform/browserNotifications';
import { BrowserStatementSaver } from '../src/platform/browserStatementSaver';
import { BrowserVault } from '../src/platform/browserVault';
import { keyValueStore } from '../src/platform/keyValueStore';
import { getRandomBytes } from '../src/platform/randomBytes';

const flushTimers = () => new Promise((r) => setTimeout(r, 300));

describe('keyValueStore (IndexedDB)', () => {
  test('keeps values by store and key, and deletes them', async () => {
    expect(await keyValueStore.get('files', 'nothing')).toBeUndefined();
    await keyValueStore.set('files', 'a', new Uint8Array([1, 2, 3]));
    await keyValueStore.set('bankCache', 'a', 'other store');
    expect(Array.from((await keyValueStore.get<Uint8Array>('files', 'a'))!)).toEqual([1, 2, 3]);
    expect(await keyValueStore.get('bankCache', 'a')).toBe('other store');
    await keyValueStore.delete('files', 'a');
    expect(await keyValueStore.get('files', 'a')).toBeUndefined();
  });
});

describe('BrowserSqlDatabase (SQLite in WebAssembly)', () => {
  const open = async () => {
    const initSqlJs = (await import('sql.js')).default;
    const SQL = await initSqlJs();
    const saved: Uint8Array[] = [];
    const db = new BrowserSqlDatabase(new SQL.Database(), async (file) => void saved.push(file));
    await db.execAsync('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT)');
    return { db, saved, SQL };
  };

  test('runs SQL: inserts report their row id and changes; reads return rows or null', async () => {
    const { db } = await open();
    expect(await db.runAsync('INSERT INTO t (name) VALUES (?)', ['a'])).toEqual({ lastInsertRowId: 1, changes: 1 });
    await db.runAsync('INSERT INTO t (name) VALUES (?)', ['b']);
    expect(await db.getAllAsync('SELECT name FROM t ORDER BY id')).toEqual([{ name: 'a' }, { name: 'b' }]);
    expect(await db.getFirstAsync('SELECT name FROM t WHERE id = ?', [2])).toEqual({ name: 'b' });
    expect(await db.getFirstAsync('SELECT name FROM t WHERE id = 99')).toBeNull();
    expect((await db.runAsync('UPDATE t SET name = ? WHERE id = 99', ['x'])).changes).toBe(0);
  });

  test('saves shortly after changes, once for a burst of them; flush saves now', async () => {
    const { db, saved, SQL } = await open();
    await flushTimers();
    saved.length = 0;
    await db.runAsync('INSERT INTO t (name) VALUES (?)', ['a']);
    await db.runAsync('INSERT INTO t (name) VALUES (?)', ['b']);
    expect(saved).toHaveLength(0);
    await flushTimers();
    expect(saved).toHaveLength(1);
    // The saved file is the whole database.
    const copy = new SQL.Database(saved[0]);
    expect(copy.exec('SELECT COUNT(*) FROM t')[0].values[0][0]).toBe(2);

    await db.flush(); // nothing changed: nothing to save
    expect(saved).toHaveLength(1);
    await db.runAsync('DELETE FROM t');
    await db.flush();
    expect(saved).toHaveLength(2);
    // Saving reopens SQLite; foreign keys are switched back on.
    expect(await db.getFirstAsync('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
  });

  test('transactions run one at a time, and a failed one is rolled back', async () => {
    const { db } = await open();
    const order: string[] = [];
    await Promise.all([
      db.withTransactionAsync(async () => {
        order.push('first start');
        await db.runAsync('INSERT INTO t (name) VALUES (?)', ['one']);
        await new Promise((r) => setTimeout(r, 20));
        order.push('first end');
      }),
      db.withTransactionAsync(async () => {
        order.push('second');
        await db.runAsync('INSERT INTO t (name) VALUES (?)', ['two']);
      }),
    ]);
    expect(order).toEqual(['first start', 'first end', 'second']);

    await expect(
      db.withTransactionAsync(async () => {
        await db.runAsync('INSERT INTO t (name) VALUES (?)', ['three']);
        throw new Error('no');
      }),
    ).rejects.toThrow('no');
    expect(await db.getAllAsync('SELECT name FROM t ORDER BY id')).toEqual([{ name: 'one' }, { name: 'two' }]);
    // The queue keeps going after a failure.
    await db.withTransactionAsync(async () => void (await db.runAsync('INSERT INTO t (name) VALUES (?)', ['four'])));
    expect(await db.getAllAsync('SELECT COUNT(*) AS n FROM t')).toEqual([{ n: 3 }]);
  });

  test('a failed save is tried again on the next one', async () => {
    const initSqlJs = (await import('sql.js')).default;
    const SQL = await initSqlJs();
    let fail = true;
    const saved: Uint8Array[] = [];
    const db = new BrowserSqlDatabase(new SQL.Database(), async (file) => {
      if (fail) throw new Error('quota');
      saved.push(file);
    });
    await db.execAsync('CREATE TABLE t (x)');
    await expect(db.flush()).rejects.toThrow('quota');
    fail = false;
    await db.flush().catch(() => {});
    await db.flush();
    expect(saved.length).toBeGreaterThan(0);
  });

  test('browserDatabase(): the app database, migrated, kept in IndexedDB and loaded again', async () => {
    const first = browserDatabase();
    const conn = await first.connection;
    const tables = await conn.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    expect(tables.length).toBeGreaterThan(3);
    await conn.execAsync('CREATE TABLE web_test (x)');
    // The page being hidden saves it.
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
    await flushTimers();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });

    const again = await browserDatabase().connection;
    expect(await again.getAllAsync("SELECT name FROM sqlite_master WHERE name = 'web_test'")).toHaveLength(1);
  });
});

describe('BrowserVault (AES-GCM, non-extractable key)', () => {
  test('stores secrets encrypted, reads them back, and deletes them', async () => {
    const vault = new BrowserVault();
    expect(await vault.get('plaid/token')).toBeUndefined();
    await vault.set('plaid/token', 'access-sandbox-123');
    expect(await vault.get('plaid/token')).toBe('access-sandbox-123');
    // What IndexedDB holds is not the secret.
    const stored = await keyValueStore.get<{ iv: Uint8Array; data: ArrayBuffer }>('secrets', 'pace.plaid_token');
    expect(stored).toBeDefined();
    expect(new TextDecoder().decode(stored!.data)).not.toContain('access-sandbox');
    // Another vault (the next visit) uses the same key.
    expect(await new BrowserVault().get('plaid/token')).toBe('access-sandbox-123');
    await vault.delete('plaid/token');
    expect(await vault.get('plaid/token')).toBeUndefined();
  });

  test('a secret whose key is gone (site data partly cleared) reads as missing', async () => {
    await new BrowserVault().set('lost', 'value');
    await keyValueStore.delete('keys', 'vault');
    expect(await new BrowserVault().get('lost')).toBeUndefined();
  });
});

describe('BrowserNotifications', () => {
  const shown: { title: string; options?: NotificationOptions }[] = [];
  class FakeNotification {
    static permission: NotificationPermission = 'default';
    static requestPermission = jest.fn(async () => FakeNotification.permission);
    constructor(title: string, options?: NotificationOptions) {
      shown.push({ title, options });
    }
  }
  beforeEach(() => {
    shown.length = 0;
    (globalThis as { Notification?: unknown }).Notification = FakeNotification;
  });
  afterEach(() => {
    delete (globalThis as { Notification?: unknown }).Notification;
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  });

  test('asks for permission only when it has not been given or refused', async () => {
    const n = new BrowserNotifications();
    FakeNotification.permission = 'granted';
    expect(await n.requestPermission()).toBe(true);
    FakeNotification.permission = 'denied';
    expect(await n.requestPermission()).toBe(false);
    FakeNotification.permission = 'default';
    FakeNotification.requestPermission.mockResolvedValueOnce('granted');
    expect(await n.requestPermission()).toBe(true);
    delete (globalThis as { Notification?: unknown }).Notification;
    expect(await n.requestPermission()).toBe(false);
  });

  test('shows through the service worker when there is one, else directly; never without permission', async () => {
    const n = new BrowserNotifications();
    FakeNotification.permission = 'denied';
    await n.show({ id: 1, title: 'Rent', body: 'Due tomorrow' });
    expect(shown).toHaveLength(0);

    FakeNotification.permission = 'granted';
    await n.show({ id: 1, title: 'Rent', body: 'Due tomorrow' });
    expect(shown[0]).toEqual({ title: 'Rent', options: expect.objectContaining({ body: 'Due tomorrow', tag: 'pace-1', icon: '/icons/icon-192.png' }) });

    const showNotification = jest.fn(async () => {});
    Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => ({ showNotification }) }, configurable: true });
    await n.show({ id: 2, title: 'Phone', body: 'Due today' });
    expect(showNotification).toHaveBeenCalledWith('Phone', expect.objectContaining({ tag: 'pace-2' }));
  });

  test('schedules reminders while open, replaces one with the same id, and cancels them all', async () => {
    jest.useFakeTimers({ now: new Date(2026, 9, 12, 9) });
    try {
      FakeNotification.permission = 'granted';
      const n = new BrowserNotifications();
      await n.schedule({ id: 1, title: 'Rent', body: 'a', at: new Date(2026, 9, 12, 10) });
      await n.schedule({ id: 1, title: 'Rent (moved)', body: 'b', at: new Date(2026, 9, 12, 11) });
      await n.schedule({ id: 2, title: 'Phone', body: 'c', at: new Date(2026, 9, 12, 9, 30) });
      // Too far ahead for a timer: scheduled again the next time Pace opens.
      await n.schedule({ id: 3, title: 'Later', body: 'd', at: new Date(2027, 9, 12) });
      await jest.advanceTimersByTimeAsync(60 * 60 * 1000);
      expect(shown.map((s) => s.title)).toEqual(['Phone']);
      await n.cancelAll();
      await jest.advanceTimersByTimeAsync(3 * 60 * 60 * 1000);
      expect(shown.map((s) => s.title)).toEqual(['Phone']);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('BrowserStatementSaver', () => {
  test('a CSV is downloaded under its name', async () => {
    const createObjectURL = jest.fn(() => 'blob:statement');
    const revokeObjectURL = jest.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const clicked: HTMLAnchorElement[] = [];
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    jest.useFakeTimers();
    try {
      const ok = await new BrowserStatementSaver().save({ format: 'csv', fileName: 'pace-2026-09.csv', mimeType: 'text/csv', content: 'a,b' } as never);
      expect(ok).toBe(true);
      expect(clicked[0].download).toBe('pace-2026-09.csv');
      expect(clicked[0].isConnected).toBe(false);
      jest.advanceTimersByTime(10_000);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:statement');
    } finally {
      jest.useRealTimers();
      click.mockRestore();
    }
  });

  test('a PDF opens the print dialog on the statement, from a hidden frame', async () => {
    const saving = new BrowserStatementSaver().save({ format: 'pdf', fileName: 'pace-2026-09.pdf', mimeType: 'application/pdf', content: '<h1>Statement</h1>' } as never);
    const frame = document.querySelector('iframe')!;
    expect(frame.getAttribute('aria-hidden')).toBe('true');
    const print = jest.fn();
    Object.defineProperty(frame, 'contentWindow', { value: { document: { title: '' }, addEventListener: (_: string, f: () => void) => f(), focus: jest.fn(), print }, configurable: true });
    frame.onload!(new Event('load'));
    expect(await saving).toBe(true);
    expect(print).toHaveBeenCalled();
    await flushTimers();
    expect(document.querySelector('iframe')).toBeNull();
  });

  test('a PDF frame with no window: not saved', async () => {
    const saving = new BrowserStatementSaver().save({ format: 'pdf', fileName: 'x.pdf', mimeType: 'application/pdf', content: '' } as never);
    const frame = document.querySelector('iframe')!;
    Object.defineProperty(frame, 'contentWindow', { value: null, configurable: true });
    frame.onload!(new Event('load'));
    expect(await saving).toBe(false);
  });
});

test('getRandomBytes: the browser’s secure random bytes, as many as asked', () => {
  const a = getRandomBytes(16);
  expect(a).toHaveLength(16);
  expect(Array.from(a)).not.toEqual(Array.from(getRandomBytes(16)));
});

describe('browserPlaidFetch', () => {
  const SANDBOX = 'https://sandbox.plaid.com';
  const load = () => {
    let mod!: typeof import('../src/platform/plaidFetch');
    jest.isolateModules(() => {
      mod = require('../src/platform/plaidFetch');
    });
    return mod.browserPlaidFetch;
  };
  const init = (body: object) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn(async () => ({ status: 200, text: async () => '{"accounts":[1]}' }));
    globalThis.fetch = fetchMock as never;
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  test('sends requests to this site’s /plaid route (under the base path), never elsewhere', async () => {
    setImportMetaEnv({ BASE_URL: '/SWEN661-BudgetWise/' });
    const plaid = load();
    const r = await plaid(`${SANDBOX}/link/token/create`, init({ a: 1 }));
    expect(r.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith('/SWEN661-BudgetWise/plaid/link/token/create', expect.objectContaining({ method: 'POST' }));
    await expect(plaid('https://production.plaid.com/accounts/get', init({}))).rejects.toThrow(/sandbox/);
    await expect(plaid(`http://sandbox.plaid.com/accounts/get`, init({}))).rejects.toThrow(/sandbox/);
  });

  test('or to a forwarding service set for the build', async () => {
    setImportMetaEnv({ VITE_PLAID_PROXY: 'https://proxy.example.com/plaid/' });
    await load()(`${SANDBOX}/accounts/get`, init({}));
    expect(fetchMock).toHaveBeenCalledWith('https://proxy.example.com/plaid/accounts/get', expect.anything());
  });

  test('with linking turned off (GitHub Pages): a Plaid-style error saying so, and nothing sent', async () => {
    setImportMetaEnv({ VITE_PLAID_PROXY: '' });
    const r = await load()(`${SANDBOX}/link/token/create`, init({}));
    expect(r.status).toBe(503);
    expect(JSON.parse(await r.text())).toEqual(expect.objectContaining({ error_code: 'PACE_LINKING_UNAVAILABLE', display_message: expect.stringContaining('isn’t available') }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('keeps the last answer to reads, for when there is no connection; never to token requests', async () => {
    const plaid = load();
    await plaid(`${SANDBOX}/accounts/get`, init({ access_token: 'a' }));
    await plaid(`${SANDBOX}/item/public_token/exchange`, init({ public_token: 'p' }));

    // Offline: the read is answered from the copy without asking.
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    fetchMock.mockClear();
    const cached = await plaid(`${SANDBOX}/accounts/get`, init({ access_token: 'a' }));
    expect(await cached.text()).toBe('{"accounts":[1]}');
    expect(fetchMock).not.toHaveBeenCalled();

    // A request that fails to get through: the copy too, for reads; the error otherwise.
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await (await plaid(`${SANDBOX}/accounts/get`, init({ access_token: 'a' }))).text()).toBe('{"accounts":[1]}');
    await expect(plaid(`${SANDBOX}/item/public_token/exchange`, init({ public_token: 'p' }))).rejects.toThrow('Failed to fetch');
    // A read never answered before has no copy to fall back on.
    await expect(plaid(`${SANDBOX}/transactions/sync`, init({ access_token: 'b' }))).rejects.toThrow('Failed to fetch');
  });

  test('the copy is keyed by a hash of the request, so the secret in it is not stored', async () => {
    await load()(`${SANDBOX}/accounts/balance/get`, init({ secret: 'top-secret-value' }));
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('pace', 1);
      req.onsuccess = () => resolve(req.result);
    });
    const keys = await new Promise<IDBValidKey[]>((resolve) => {
      const req = db.transaction('bankCache').objectStore('bankCache').getAllKeys();
      req.onsuccess = () => resolve(req.result);
    });
    expect(keys.some((k) => /^[0-9a-f]{64}$/.test(String(k)))).toBe(true);
    expect(keys.some((k) => String(k).includes('top-secret'))).toBe(false);
  });
});
