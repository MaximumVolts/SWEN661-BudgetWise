// Records the accessibility demo video: the live site used with the keyboard only, with NVDA
// reading it. Keystrokes go through Windows (Keys.exe, SendInput) so NVDA handles them as it does a
// person's; Playwright only opens the browser and checks where focus is before each step. The
// screen (Chromium beside NVDA's Speech Viewer) is captured by ffmpeg, NVDA's voice by
// LoopbackRecorder.exe, and the two are joined into docs/accessibility/nvda-keyboard-demo.mp4.
//
//   node web/scripts/a11y-video/record.mts <folder with Keys.exe and LoopbackRecorder.exe> <ffmpeg bin folder>
//
// NVDA runs with a copy of your settings (no welcome dialog, Speech Viewer and focus highlight on);
// your own NVDA settings aren't changed. Don't touch the keyboard or mouse while it records.
import { chromium, type Page } from '@playwright/test';
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { replayPlaid } from '../../e2e/plaidReplay.ts';
import { PLAID_CLIENT_ID, PLAID_SECRET } from '../../e2e/support.ts';

const [toolsDir, ffmpegDir] = process.argv.slice(2).map((p) => path.resolve(p));
const KEYS = path.join(toolsDir, 'Keys.exe');
const RECORDER = path.join(toolsDir, 'LoopbackRecorder.exe');
const FFMPEG = path.join(ffmpegDir, 'ffmpeg.exe');
// NVDA's own build without UI Access: the same screen reader, but its windows (the Speech Viewer)
// can be arranged by this script. (It can't read elevated windows, which the video doesn't use.)
const NVDA = 'C:\\Program Files\\NVDA\\nvda_noUIAccess.exe';
const SITE = 'https://maximumvolts.github.io/SWEN661-BudgetWise/';
const FORWARDER = 'https://pace-plaid-proxy.budgetwisepace.workers.dev';
const OUT = path.resolve(import.meta.dirname, '../../../docs/accessibility');
const work = mkdtempSync(path.join(tmpdir(), 'pace-video-'));
const AREA = { x: 0, y: 0, w: 1920, h: 1080 }; // what's recorded: Chromium (1400 px) and the Speech Viewer
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const keys = (...commands: string[]) => execFileSync(KEYS, commands, { timeout: 30000 });
const log = (m: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);

// ── NVDA, with a copy of the user's settings ─────────────────────────────────────────────────────
const nvdaConfig = path.join(work, 'nvda-config');
mkdirSync(nvdaConfig);
const userIni = path.join(process.env.APPDATA!, 'nvda', 'nvda.ini');
let ini = existsSync(userIni) ? readFileSync(userIni, 'utf8') : 'schemaVersion = 24\n';
ini = ini.replace(/showWelcomeDialogAtStartup = True/, 'showWelcomeDialogAtStartup = False');
if (!/^\[general\]/m.test(ini)) ini += '[general]\n\tshowWelcomeDialogAtStartup = False\n';
ini = ini.replace(/highlightFocus = False/, 'highlightFocus = True');
ini = /^\[update\]/m.test(ini) ? ini.replace(/^\[update\]\r?\n/m, '[update]\n\tautoCheck = False\n') : `${ini}[update]\n\tautoCheck = False\n`;
ini += '[speechViewer]\n\tshowSpeechViewerAtStartup = True\n';
writeFileSync(path.join(nvdaConfig, 'nvda.ini'), ini);

// ── The browser ─────────────────────────────────────────────────────────────────────────────────
// Its password manager off: a "Save password?" bubble after signing up would take the keyboard.
mkdirSync(path.join(work, 'chromium', 'Default'), { recursive: true });
writeFileSync(path.join(work, 'chromium', 'Default', 'Preferences'), JSON.stringify({ credentials_enable_service: false, profile: { password_manager_enabled: false } }));
const context = await chromium.launchPersistentContext(path.join(work, 'chromium'), {
  headless: false,
  viewport: null,
  serviceWorkers: 'block',
  ignoreDefaultArgs: ['--enable-automation'], // no "controlled by automated software" bar
  args: ['--window-position=0,0', '--window-size=1400,1080', '--force-renderer-accessibility'],
});
const page = context.pages()[0] ?? (await context.newPage());
await replayPlaid(page, FORWARDER);
await page.goto(new URL('sign-in', SITE).href);
await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
await page.evaluate(() => document.fonts.ready);
// NVDA starts once the browser has focus, so the first thing it reads is Pace.
keys('focus:Chrome for Testing', 'wait:500');
// (The build without UI Access can be started directly; NVDA itself needs the shell.)
const startNvda = (...args: string[]) => spawn(NVDA, args, { stdio: 'ignore', detached: true }).unref();
log('starting NVDA');
startNvda('-r', `--config-path=${nvdaConfig}`);
await sleep(9000);
log(`NVDA windows: ${execFileSync(KEYS, ['list:NVDA']).toString().trim().split(/\r?\n/).join(' | ')}`);
keys('move:NVDA Speech Viewer,1400,0,520,1080');
keys('focus:Chrome for Testing', 'wait:2500');

// ── Recording ───────────────────────────────────────────────────────────────────────────────────
const video = path.join(work, 'screen.mp4');
const audio = path.join(work, 'nvda.wav');
const recorder: ChildProcess = spawn(RECORDER, [audio, `${audio}.stop`], { stdio: 'ignore' });
const screen: ChildProcess = spawn(FFMPEG, ['-y', '-f', 'gdigrab', '-framerate', '30', '-offset_x', String(AREA.x), '-offset_y', String(AREA.y), '-video_size', `${AREA.w}x${AREA.h}`, '-draw_mouse', '0', '-i', 'desktop', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', video], { stdio: ['pipe', 'ignore', openSync(path.join(work, 'ffmpeg.log'), 'w')] });
const recordingStarted = Date.now();
log('recording');
await sleep(1500);

/** What has focus, by its accessible name (roughly as NVDA computes it). */
const focusName = (p: Page) =>
  p.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return '';
    const text = (n: Element | null) => {
      if (!n) return '';
      const c = n.cloneNode(true) as Element;
      c.querySelectorAll('[aria-hidden="true"]').forEach((x) => x.remove());
      return c.textContent ?? '';
    };
    const by = el.getAttribute('aria-labelledby');
    const labels = (el as HTMLInputElement).labels;
    return (el.getAttribute('aria-label') || (by ? text(document.getElementById(by)) : '') || (labels?.length ? text(labels[0]) : '') || text(el)).replace(/\s+/g, ' ').trim();
  });
/** Presses Tab (or Shift+Tab) until focus is on [name], pausing so NVDA reads each stop. */
async function tabTo(name: string | RegExp, { back = false, pause = 350, max = 60 } = {}) {
  for (let i = 0; i < max; i++) {
    keys(`key:${back ? 'shift+tab' : 'tab'}`);
    await sleep(pause);
    const n = await focusName(page);
    if (typeof name === 'string' ? n === name : name.test(n)) return;
  }
  throw new Error(`never reached "${name}"`);
}
const heading = (text: string) => page.getByRole('heading', { level: 1, name: text }).waitFor({ timeout: 20000 });
const say = (ms: number) => sleep(ms); // time for NVDA to finish speaking

try {
  // 1. Sign in page: the skip-free journey layout. Create an account.
  await say(2500);
  await tabTo('Create an account');
  keys('key:enter');
  await heading('Start your Pace account');
  await say(3000);

  // 2. Submit it empty: NVDA reads the error notice, and focus goes to the first field.
  await tabTo('Create account');
  keys('key:enter');
  await say(6000);

  // 3. Fill it in.
  keys('text:Ada Lovelace', 'key:tab', `text:ada${Date.now() % 10000}`, 'key:tab', 'text:analytical1', 'key:tab', 'text:analytical1', 'key:tab');
  await say(1500);
  keys('key:down');
  await say(2500);
  keys('key:tab', 'text:babbage', 'key:tab', `text:${PLAID_CLIENT_ID}`, 'key:tab', `text:${PLAID_SECRET}`, 'key:enter');
  await heading('What should Pace help with?');
  await say(4000);

  // 4. Onboarding: a priority (toggle button), how you're paid (radios), Continue.
  await tabTo(/money|subscriptions|goal|bills|budget/i);
  keys('key:space');
  await say(2500);
  await tabTo(/paycheck|month to month/i);
  keys('key:down');
  await say(2500);
  await tabTo('Continue');
  keys('key:enter');
  await heading('Connect your bank');
  await say(3500);

  // 5. Connect the (sandbox) bank: the checkbox, then Connect.
  await tabTo(/I agree/);
  keys('key:space');
  await say(2000);
  await tabTo('Connect test bank');
  keys('key:enter');
  await heading('Home');
  await say(4000);

  // 6. Home: NVDA's browse mode: D moves by landmark, H by heading.
  for (let i = 0; i < 5; i++) {
    keys('key:d');
    await say(1800);
  }
  for (let i = 0; i < 4; i++) {
    keys('key:h');
    await say(1500);
  }

  // 7. Bills (Ctrl+5): Upcoming / Recurring with the arrow keys.
  keys('key:ctrl+5');
  await heading('Bills');
  await say(2500);
  await tabTo(/^Upcoming/);
  keys('key:right');
  await say(3000);

  // 8. Add a bill, by keyboard.
  await tabTo('Add bill', { back: true });
  keys('key:enter');
  await heading('Add a recurring expense');
  await say(2500);
  await tabTo('Name');
  keys('text:Rent', 'key:tab', 'text:1250', 'key:tab', 'key:space');
  await say(2000);
  const due = new Date(Date.now() + 5 * 86_400_000);
  await tabTo('Next payment');
  // Month and day typed; the year by ↑ (an empty year takes this year's). Typing the year with NVDA
  // running scrambles it in Chrome's date field.
  const digits = `${String(due.getMonth() + 1).padStart(2, '0')}${String(due.getDate()).padStart(2, '0')}`;
  keys(...[...digits].flatMap((d) => [`key:${d}`, 'wait:300']), 'key:up');
  await say(1500);
  await tabTo('Category');
  keys('key:down');
  await say(1500);
  await tabTo('Add');
  keys('key:enter');
  await page.waitForURL((u) => !u.pathname.endsWith('bill-form'));
  await say(2500);

  // 9. Its menu: a dialog. Tab goes round inside it; Esc closes it and focus returns.
  keys('key:ctrl+5');
  await heading('Bills');
  await tabTo(/^Upcoming/);
  keys('key:right');
  await say(1500);
  await tabTo('Actions for Rent');
  keys('key:enter');
  await say(3000);
  for (let i = 0; i < 4; i++) {
    keys('key:tab');
    await say(1200);
  }
  keys('key:esc');
  await say(2500);

  // 10. Delete it: the confirmation is an alert dialog.
  keys('key:enter');
  await say(2000);
  await tabTo('Delete');
  keys('key:enter');
  await say(3500);
  await tabTo('Delete');
  keys('key:enter');
  await say(3000);

  // 10b. Transactions (Ctrl+2): each row is read with its amount, spent or received.
  keys('key:ctrl+2');
  await heading('Transactions');
  await say(3000);
  await tabTo(/^Uber|Spent|Received/);
  await say(3500);
  keys('key:tab');
  await say(3500);

  // 11. Settings (Ctrl+,): a switch.
  keys('key:ctrl+,');
  await heading('Settings');
  await say(2000);
  await tabTo('High contrast');
  await say(1500);
  keys('key:space');
  await say(3000);
  keys('key:space');
  await say(2500);

  // 12. Search (Ctrl+K): a combobox; arrows read the results; Enter opens one.
  keys('key:ctrl+k');
  await say(2000);
  keys('text:bud');
  await say(1500);
  keys('key:down');
  await say(2000);
  keys('key:down');
  await say(2000);
  keys('key:enter');
  await heading('Budgets');
  await say(3000);

  // 13. The keyboard shortcuts list: a dialog with a scrollable list.
  await tabTo('Keyboard shortcuts', { back: true });
  keys('key:enter');
  await say(3000);
  keys('key:tab');
  await say(1500);
  keys('key:tab');
  await say(1500);
  keys('key:down', 'key:down', 'key:down');
  await say(1500);
  keys('key:esc');
  await say(2500);
  // 14. The phone layout: a narrow window gets a bottom tab bar, and More opens a drawer that keeps focus.
  // (A phone-sized screen emulated in the same window, so nothing behind it shows.)
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 420, height: 960, deviceScaleFactor: 0, mobile: false });
  await say(2500);
  await tabTo('More');
  await say(1500);
  keys('key:enter');
  await say(3000);
  for (let i = 0; i < 4; i++) {
    keys('key:tab');
    await say(1300);
  }
  keys('key:esc');
  await say(2500);
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await say(2000);
} finally {
  // ── Stop, and join the screen and NVDA's voice ───────────────────────────────────────────────
  // Wait for each to finish (not for one that already has), then make sure it's gone.
  const exited = (p: ChildProcess) => (p.exitCode !== null ? Promise.resolve() : Promise.race([new Promise((r) => p.once('exit', r)), sleep(15000).then(() => p.kill())]));
  screen.stdin?.write('q');
  writeFileSync(`${audio}.stop`, '');
  await exited(screen);
  await exited(recorder);
  console.log(`recorded ${((Date.now() - recordingStarted) / 1000).toFixed(0)} s`);
  await context.close();
  startNvda('-q');
}

if (!existsSync(video)) {
  console.error(`no screen recording; ffmpeg said:
${readFileSync(path.join(work, 'ffmpeg.log'), 'utf8').slice(-2000)}`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
const final = path.join(OUT, 'nvda-keyboard-demo.mp4');
execFileSync(FFMPEG, ['-y', '-i', video, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-pix_fmt', 'yuv420p', '-ac', '2', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', final], { stdio: 'ignore' });
console.log(`video: ${final}`);
rmSync(work, { recursive: true, force: true });
