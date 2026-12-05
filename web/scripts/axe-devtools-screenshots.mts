// Runs the axe DevTools browser extension (Deque) on the live site's pages, signed in with replayed
// Plaid sandbox data, and saves a screenshot of its results panel for each, to
// docs/accessibility/axe-devtools/. DevTools is opened with the page, switched to the axe panel, and
// "Scan full page" (the free scan) pressed, through the DevTools protocol on DevTools' own window.
//
//   node web/scripts/axe-devtools-screenshots.mts <unpacked axe DevTools extension folder> <ffmpeg bin folder> <folder with Keys.exe> [profile folder]
//
// Each screenshot is the browser window as it is on screen (ffmpeg), so it shows the page and the
// axe panel together; Keys.exe (web/scripts/a11y-video) brings the window to the front first.
//
// The first run stops at axe DevTools' welcome (a role, and Deque's terms) for you to answer in the
// window; the profile keeps your answer, so later runs go straight to scanning.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openLiveSession, SIGNED_IN_PAGES } from './live-session.mts';

const OUT = path.resolve(import.meta.dirname, '../../docs/accessibility/axe-devtools');
const PORT = 9333;
const FFMPEG = path.join(path.resolve(process.argv[3]), 'ffmpeg.exe');
const KEYS = path.join(path.resolve(process.argv[4]), 'Keys.exe');
const WINDOW = { w: 1700, h: 1050 };
mkdirSync(OUT, { recursive: true });

const session = await openLiveSession(process.argv[2], {
  // Kept between runs: axe DevTools' one-time welcome (a role, and its terms) is the user's to answer.
  profile: process.argv[5] ?? path.join(tmpdir(), 'pace-axe-devtools-profile'),
  viewport: null,
  args: ['--auto-open-devtools-for-tabs', `--remote-debugging-port=${PORT}`, `--window-size=${WINDOW.w},${WINDOW.h}`, '--hide-crash-restore-bubble'],
});
const { context, page } = session;

/** A DevTools-protocol connection to a target (DevTools' window, or the axe panel inside it). */
async function connect(match: (t: { type: string; url: string; title: string }) => boolean) {
  for (let i = 0; i < 40; i++) {
    const list = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()) as { type: string; url: string; title: string; webSocketDebuggerUrl: string }[];
    const target = list.find(match);
    if (target) {
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((r) => ws.addEventListener('open', r, { once: true }));
      let id = 0;
      const pending = new Map<number, (v: { result?: { result?: { value?: unknown }; data?: string } }) => void>();
      ws.addEventListener('message', (e) => {
        const m = JSON.parse(String(e.data));
        if (m.id) pending.get(m.id)?.(m);
      });
      const send = (method: string, params: object = {}) =>
        new Promise<{ result?: { result?: { value?: unknown }; data?: string } }>((r) => {
          pending.set(++id, r);
          ws.send(JSON.stringify({ id, method, params }));
        });
      const evaluate = async <T,>(expression: string) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value as T;
      return { send, evaluate, close: () => ws.close() };
    }
    await page.waitForTimeout(500);
  }
  const all = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()) as { type: string; title: string; url: string }[];
  throw new Error(`DevTools target not found among: ${all.map((t) => `${t.type} ${t.title.slice(0, 50)} ${t.url.slice(0, 60)}`).join(' | ')}`);
}

// The site first (DevTools' window is then titled with it), then switch DevTools to the axe panel.
await session.open('/sign-in');
// axe DevTools opens its "installed" page in a tab of its own on a first run: close it.
for (const other of context.pages()) if (other !== page) await other.close();
const devtools = await connect((t) => t.type === 'page' && t.url.startsWith('devtools://') && t.title.includes('github.io'));
await devtools.evaluate(`(async () => {
  const L = await import('./ui/legacy/legacy.js');
  const iv = L.InspectorView.InspectorView.instance();
  await iv.showPanel(iv.tabbedPane.tabIds().find((t) => t.includes('axeDevTools')));
})()`);
const panel = await connect((t) => t.url.endsWith('/panel.html'));

/** Clicks the first button in the axe panel whose text matches. */
const click = (text: string) =>
  panel.evaluate<boolean>(`(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().match(${JSON.stringify(text)}) && !x.disabled);
    if (!b) return false;
    b.click();
    return true;
  })()`);
const panelText = () => panel.evaluate<string>('document.body.innerText');
const wait = async (until: () => Promise<boolean>, ms = 30000) => {
  for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(400)) if (await until()) return;
  throw new Error('axe DevTools panel: timed out');
};

/**
 * axe DevTools' one-time welcome asks for a role and acceptance of Deque's Terms of Service. That's
 * the user's to accept, so the script waits while they do it in the Chrome window; the browser
 * profile is kept, so it's only asked once.
 */
async function getPastWelcome() {
  if (!/Welcome to Axe DevTools/.test(await panelText())) return;
  console.log("axe DevTools' welcome is showing in the Chrome window: choose your role, accept its terms if you agree, and press \"Start using Axe DevTools\". Waiting…");
  await wait(async () => !/Welcome to Axe DevTools/.test(await panelText()), 15 * 60_000);
}

/** The browser window, as it is on screen (the page and DevTools beside it). */
async function captureWindow(file: string) {
  for (const other of context.pages()) if (other !== page) await other.close();
  await page.bringToFront(); // the app's tab, not the extension's welcome page
  execFileSync(KEYS, ['focus:Chrome for Testing', 'wait:700']); // Playwright's Chromium build
  execFileSync(FFMPEG, ['-y', '-f', 'gdigrab', '-offset_x', '0', '-offset_y', '0', '-video_size', `${WINDOW.w}x${WINDOW.h}`, '-draw_mouse', '0', '-i', 'desktop', '-frames:v', '1', file], { stdio: 'ignore' });
}

/** Scans the page as it is now with axe DevTools, and screenshots the window with the results. */
async function scan(name: string, file: string) {
  await page.waitForTimeout(800);
  await getPastWelcome();
  const before = (await panelText()).replace(/\s+/g, ' ');
  if (await click('^Scan full page')) {
    // A first scan.
  } else if (await click('^Re-run scan')) {
    // A re-run asks to confirm ("put the page in the state you want, then Ready").
    await wait(() => click('^Ready'), 10000);
  } else throw new Error(`no scan button: ${before.slice(0, 300)}`);
  // Done when a new result is showing: the results go while it scans, then come back for this page.
  const url = page.url();
  await wait(async () => !/Total issues/i.test(await panelText()) || /Scanning|Analyzing/i.test(await panelText()), 8000).catch(() => {});
  await wait(async () => {
    const t = await panelText();
    return /Total issues/i.test(t) && t.includes(url) && !/Scanning|Analyzing/i.test(t);
  });
  await page.waitForTimeout(2000);
  const text = (await panelText()).replace(/\s+/g, ' ');
  const total = /Total issues\s*:?\s*(\d+)/i.exec(text)?.[1] ?? '?';
  await captureWindow(path.join(OUT, `${file}.png`));
  console.log(`${name.padEnd(24)} total issues: ${total}`);
  return { name, file, url, total, text: text.slice(0, 600) };
}

const results = [];
results.push(await scan('Sign in', '01-sign-in'));
await session.signUpWithData();
for (const [route, name, file] of SIGNED_IN_PAGES) {
  await session.visit(route);
  results.push(await scan(name, file));
}
await session.visit('/bills?view=recurring');
await page.getByRole('button', { name: 'Actions for Rent' }).click();
await page.getByRole('dialog').waitFor();
results.push(await scan('Dialog: bill actions', '13-dialog'));

writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
devtools.close();
panel.close();
await context.close();
