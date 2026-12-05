// A visible Chromium window on the live site with a browser extension loaded, signed in with
// replayed Plaid sandbox data (a linked bank, a budget, a bill and a goal): the setting for running
// accessibility extensions (WAVE, axe DevTools) on real pages. Used by wave-screenshots.mts and
// axe-devtools-screenshots.mts.
import { type BrowserContext, chromium, type Page } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { replayPlaid } from '../e2e/plaidReplay.ts';
import { fillCreateAccount, isoInDays, newUser } from '../e2e/support.ts';

export const SITE = 'https://maximumvolts.github.io/SWEN661-BudgetWise/';
const FORWARDER = 'https://pace-plaid-proxy.budgetwisepace.workers.dev';

export interface LiveSession {
  context: BrowserContext;
  page: Page;
  /** Opens a page of the app the way its links do (a full page load would sign out). */
  visit(route: string): Promise<void>;
  /** Opens a page by URL (signed out). */
  open(route: string): Promise<void>;
  /** Signs up, links the replayed bank, and adds a budget, a bill and a goal; ends on Home. */
  signUpWithData(): Promise<void>;
}

export async function openLiveSession(
  extension: string,
  { args = [], viewport = { width: 1440, height: 900 }, profile }: { args?: string[]; viewport?: { width: number; height: number } | null; profile?: string } = {},
): Promise<LiveSession> {
  const ext = path.resolve(extension);
  // A kept profile (an extension's one-time setup survives), or a fresh one; with the password
  // manager off, so its "Save password?" bubble doesn't cover the screenshots.
  const dir = profile ? path.resolve(profile) : mkdtempSync(path.join(tmpdir(), 'pace-ext-'));
  const prefsFile = path.join(dir, 'Default', 'Preferences');
  const prefs = existsSync(prefsFile) ? JSON.parse(readFileSync(prefsFile, 'utf8')) : {};
  prefs.credentials_enable_service = false;
  prefs.profile = { ...prefs.profile, password_manager_enabled: false, exit_type: 'Normal', exited_cleanly: true };
  mkdirSync(path.dirname(prefsFile), { recursive: true });
  writeFileSync(prefsFile, JSON.stringify(prefs));
  const context = await chromium.launchPersistentContext(dir, {
    headless: false,
    viewport,
    serviceWorkers: 'block', // so Playwright sees (and replays) the Plaid requests
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--window-position=0,0', ...args],
  });
  // A tab of our own (an extension may open its own welcome tab as the browser starts).
  const page = await context.newPage();
  await page.waitForTimeout(1500);
  for (const other of context.pages()) if (other !== page) await other.close();
  await replayPlaid(page, FORWARDER);
  const heading = () => page.getByRole('heading', { level: 1 });
  const settled = () => page.waitForFunction(() => !document.querySelector('[aria-busy="true"], .route-loading'));

  const visit = async (route: string) => {
    const url = new URL(route.replace(/^\//, ''), SITE);
    await page.evaluate((p) => {
      history.pushState({ idx: (history.state?.idx ?? 0) + 1 }, '', p);
      dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    }, url.pathname + url.search);
    await heading().waitFor();
    await settled();
  };
  const open = async (route: string) => {
    await page.goto(new URL(route.replace(/^\//, ''), SITE).href);
    await heading().waitFor();
    await settled();
  };
  const signUpWithData = async () => {
    await open('/create-account');
    // Unique: a kept browser profile still has the accounts from earlier runs.
    await fillCreateAccount(page, { ...newUser(), username: `ada${Date.now().toString(36)}` });
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Connect test bank' }).click();
    await page.getByRole('heading', { name: 'Home', level: 1 }).waitFor();
    await visit('/budget-form');
    await page.getByLabel('Category').selectOption({ index: 1 });
    await page.getByLabel('Monthly limit').fill('400');
    await page.getByRole('button', { name: 'Create budget' }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('budget-form'));
    await visit('/bill-form');
    await page.getByLabel('Name').fill('Rent');
    await page.getByLabel('Amount').fill('1250');
    await page.locator('input[name="kind"]').first().check();
    await page.getByLabel('Next payment').fill(isoInDays(5));
    await page.getByLabel('Category').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('bill-form'));
    await visit('/goal-form');
    await page.getByLabel('Name').fill('Emergency fund');
    await page.getByLabel('Target', { exact: true }).fill('5000');
    await page.getByLabel('Saved so far').fill('900');
    await page.getByRole('button', { name: 'Create goal' }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('goal-form'));
    await visit('/');
  };
  return { context, page, visit, open, signUpWithData };
}

/** The pages (and states) the extension audits cover, after signing up. */
export const SIGNED_IN_PAGES = [
  ['/', 'Home', '03-home'],
  ['/transactions', 'Transactions', '04-transactions'],
  ['/spending', 'Spending', '05-spending'],
  ['/budgets', 'Budgets', '06-budgets'],
  ['/bills?view=recurring', 'Bills (recurring)', '07-bills'],
  ['/comparison', 'Monthly Comparison', '08-comparison'],
  ['/goals', 'Savings goals', '09-goals'],
  ['/cash-flow', 'Cash flow', '10-cash-flow'],
  ['/settings', 'Settings', '11-settings'],
  ['/profile', 'Profile', '12-profile'],
] as const;
