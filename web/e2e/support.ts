// Shared steps for the end-to-end flows. Each test starts in a fresh browser profile (no data), so
// most begin by signing up.
import { expect, type Page } from '@playwright/test';

export interface TestUser {
  name: string;
  username: string;
  password: string;
}

let count = 0;
/** A new user for this test (usernames are unique per browser profile, but readable). */
export const newUser = (): TestUser => ({ name: 'Ada Lovelace', username: `ada${++count}`, password: 'analytical1' });

/** Plaid sandbox keys in Plaid's format (nothing is sent to Plaid in these flows). */
export const PLAID_CLIENT_ID = '0123456789abcdef01234567';
export const PLAID_SECRET = '0123456789abcdef0123456789abcd';

/** The level-1 heading: every page has exactly one, its title. */
export const heading = (page: Page) => page.getByRole('heading', { level: 1 });

/** Fills in the create-account form (on screen) for [user]. */
export async function fillCreateAccount(page: Page, user: TestUser) {
  await page.getByLabel('Name', { exact: true }).fill(user.name);
  await page.getByLabel('Username').fill(user.username);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByLabel('Confirm password').fill(user.password);
  await page.getByLabel('Question').selectOption({ index: 1 });
  await page.getByLabel('Answer').fill('babbage');
  await page.getByLabel('Client ID').fill(PLAID_CLIENT_ID);
  await page.getByLabel('Sandbox secret').fill(PLAID_SECRET);
}

/** Signs up as [user] and skips setup (no bank), ending on Home. */
export async function signUp(page: Page, user = newUser()): Promise<TestUser> {
  await page.goto('/create-account');
  await expect(heading(page)).toHaveText('Start your Pace account');
  await fillCreateAccount(page, user);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page).toHaveURL(/\/connect-bank$/);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(heading(page)).toHaveText('Home');
  // Kept on the device before a test reloads (a reload signs out; the account must be there).
  await savedOnDevice(page, user.username);
  return user;
}

/** Signs in as [user] from the sign-in page. */
export async function signIn(page: Page, user: TestUser) {
  await expect(heading(page)).toHaveText('Welcome back');
  await page.getByLabel('Username').fill(user.username);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** A date [days] from today, as the date inputs take it (YYYY-MM-DD). */
export function isoInDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Waits until [text] is in the database file saved on the device (IndexedDB), so a reload or going
 * offline finds it. (The app saves a moment after each change; a test is quicker than a person.)
 */
export async function savedOnDevice(page: Page, text: string) {
  await expect
    .poll(
      () =>
        page.evaluate(
          (needle) =>
            new Promise<boolean>((resolve) => {
              const open = indexedDB.open('pace');
              open.onerror = () => resolve(false);
              open.onsuccess = () => {
                const db = open.result;
                if (!db.objectStoreNames.contains('files')) return resolve(false);
                const get = db.transaction('files').objectStore('files').get('pace.db');
                get.onsuccess = () => {
                  const file = get.result as Uint8Array | undefined;
                  resolve(!!file && new TextDecoder('latin1').decode(file).includes(needle));
                };
                get.onerror = () => resolve(false);
              };
            }),
          text,
        ),
      { timeout: 10_000 },
    )
    .toBe(true);
}

/** Collects console errors and warnings, and uncaught page errors, for a test to check. */
export function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}
