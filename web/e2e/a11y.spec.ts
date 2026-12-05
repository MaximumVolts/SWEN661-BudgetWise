// Automated accessibility audit: axe-core (the engine of axe DevTools) on every page of the app, in
// every state that changes what's on screen: signed out and in, with real-looking bank data, form
// errors, each kind of dialog, the phone / tablet / desktop layouts, and the high-contrast and
// colorblind palettes. WCAG 2.0, 2.1 and 2.2 at levels A and AA, plus axe's best practices.
//
// Each part runs in a fresh browser profile and writes test-results/a11y/<browser>-<part>.json
// (every state checked, and any violations); `node web/scripts/a11y-report.mjs` turns them into a
// report.
import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { replayPlaid } from './plaidReplay';
import { fillCreateAccount, heading, isoInDays, newUser, type TestUser } from './support';

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];

// Playwright only sees requests from pages a service worker doesn't control (in WebKit), and this
// audit replays Plaid; offline behaviour has its own tests (offline.spec.ts).
test.use({ serviceWorkers: 'block' });
test.setTimeout(180_000);

interface Finding {
  state: string;
  rule: string;
  impact: string | null | undefined;
  help: string;
  targets: string[];
}

/** axe on one page, state by state, collecting what it checked and any violations. */
class Audit {
  readonly checked: { state: string; passes: number; incomplete: number }[] = [];
  readonly findings: Finding[] = [];
  constructor(readonly page: Page) {}

  /** Runs axe on the page as it is now, once it has settled. */
  async scan(state: string) {
    const page = this.page;
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"], .route-loading'));
    await page.evaluate(() => document.fonts.ready);
    // Measure what people see once things have settled: colours mid-fade (a dialog or notice
    // appearing, a tab being selected) aren't what's on screen.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity));
    if (process.env.PACE_NO_AXE) return void this.checked.push({ state, passes: 0, incomplete: 0 });
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    this.checked.push({ state, passes: results.passes.length, incomplete: results.incomplete.length });
    for (const v of results.violations) this.findings.push({ state, rule: v.id, impact: v.impact, help: v.help, targets: v.nodes.map((n) => n.target.join(' ')) });
  }

  /** Opens a page the way a link in the app does (a full page load would sign out). */
  async visit(path: string) {
    await this.page.evaluate((p) => {
      history.pushState({ idx: (history.state?.idx ?? 0) + 1 }, '', p);
      dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    }, path);
    await expect(heading(this.page)).toBeVisible();
    await this.page.waitForFunction(() => !document.querySelector('[aria-busy="true"], .route-loading'));
  }

  async visitAndScan(pages: readonly (readonly [string, string])[], prefix = '') {
    for (const [path, state] of pages) {
      await this.visit(path);
      await this.scan(`${prefix}${state}`);
    }
  }

  async closeDialog() {
    await this.page.keyboard.press('Escape');
    await expect(this.page.locator('dialog[open]')).toHaveCount(0);
  }

  /** Saves the results and fails on any violation. */
  finish(browser: string, part: string) {
    mkdirSync('test-results/a11y', { recursive: true });
    writeFileSync(`test-results/a11y/${browser}-${part}.json`, JSON.stringify({ browser, part, axe: AXE_TAGS, checked: this.checked, findings: this.findings }, null, 2));
    const summary = this.findings.map((f) => `${f.state} | ${f.rule} (${f.impact}) ${f.help} | ${f.targets.slice(0, 3).join(' ; ')}`);
    expect(summary, `axe violations in ${browser}`).toEqual([]);
  }
}

/** Signs up, links the (replayed) sandbox bank, and adds a budget, a bill, a goal and expected income. */
async function signedInWithData(audit: Audit): Promise<TestUser> {
  const page = audit.page;
  await replayPlaid(page);
  const user = newUser();
  await page.goto('/create-account');
  await fillCreateAccount(page, user);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Connect test bank' }).click();
  await expect(heading(page)).toHaveText('Home');

  await audit.visit('/budget-form');
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByLabel('Monthly limit').fill('400');
  await page.getByRole('button', { name: 'Create budget' }).click();
  await expect(page).not.toHaveURL(/budget-form/);
  await audit.visit('/bill-form');
  await page.getByLabel('Name').fill('Rent');
  await page.getByLabel('Amount').fill('1250');
  await page.locator('input[name="kind"]').first().check();
  await page.getByLabel('Next payment').fill(isoInDays(5));
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page).not.toHaveURL(/bill-form/);
  await audit.visit('/goal-form');
  await page.getByLabel('Name').fill('Emergency fund');
  await page.getByLabel('Target', { exact: true }).fill('5000');
  await page.getByLabel('Saved so far').fill('900');
  await page.getByRole('button', { name: 'Create goal' }).click();
  await expect(page).not.toHaveURL(/goal-form/);
  await audit.visit('/expected-income-form');
  await page.getByLabel('What it is').fill('Tax refund');
  await page.getByLabel('Amount').fill('640');
  await page.getByLabel('Expected on').fill(isoInDays(10));
  await page.getByRole('button', { name: 'Add income' }).click();
  await expect(page).not.toHaveURL(/expected-income-form/);
  return user;
}

test('signed out: sign in, create account, reset password, onboarding, connect bank', async ({ page, browserName }) => {
  const audit = new Audit(page);
  await page.goto('/sign-in');
  await expect(heading(page)).toHaveText('Welcome back');
  await audit.scan('Sign in');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
  await audit.scan('Sign in, with errors');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await audit.scan('Reset password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await audit.scan('Create account');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('.field__error').first()).toBeVisible();
  await audit.scan('Create account, with errors');

  const user = newUser();
  await fillCreateAccount(page, user);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await audit.scan('Onboarding');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(page).toHaveURL(/\/connect-bank$/);
  await audit.scan('Connect bank');
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(heading(page)).toHaveText('Home');

  // Reset password, step 2 (needs an account).
  await audit.visit('/settings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByLabel('Username').fill(user.username);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Answer')).toBeVisible();
  await audit.scan('Reset password: the security question');
  audit.finish(browserName, 'signed-out');
});

test('every page, signed in with bank data (desktop)', async ({ page, browserName }) => {
  const audit = new Audit(page);
  await signedInWithData(audit);
  await audit.visitAndScan([
    ['/', 'Home'],
    ['/accounts', 'Accounts'],
    ['/add-account', 'Add account'],
    ['/transactions', 'Transactions'],
    ['/spending', 'Spending'],
    ['/budgets', 'Budgets'],
    ['/manage-budgets', 'Budget categories'],
    ['/budget-form', 'New budget'],
    ['/bills', 'Bills: upcoming'],
    ['/bills?view=recurring', 'Bills: recurring'],
    ['/bill-form', 'Add a recurring expense'],
    ['/comparison', 'Monthly Comparison'],
    ['/goals', 'Savings goals'],
    ['/goal-form', 'New goal'],
    ['/cash-flow', 'Cash flow'],
    ['/expected-income-form', 'Add expected income'],
    ['/trends', 'Trends'],
    ['/notifications', 'Notifications'],
    ['/settings', 'Settings'],
    ['/profile', 'Profile'],
    ['/statements', 'Statements'],
    ['/no-such-page', 'Page not found'],
  ]);

  // Pages reached from others: a transaction, a spending category, a budget category, a bill.
  await audit.visit('/transactions');
  await page.locator('.day-group button').first().click();
  await expect(page).toHaveURL(/\/transaction\//);
  await audit.scan('A transaction');
  await audit.visit('/spending');
  // The recorded bank data ends in October: the longest period has spending in it.
  await page.getByRole('radiogroup', { name: 'Period' }).locator('label').last().click();
  await page.locator('.category-row').first().click();
  await expect(page).toHaveURL(/\/spending-category\//);
  await audit.scan('A spending category');
  await audit.visit('/budgets');
  await page.getByRole('list', { name: 'Budgets' }).getByRole('button').first().click();
  await expect(page).toHaveURL(/\/budget-category\//);
  await audit.scan('A budget category');
  await audit.visit('/bills?view=recurring');
  await page.locator('.list-row__link').first().click();
  await expect(page).toHaveURL(/\/bill\//);
  await audit.scan('A bill');
  audit.finish(browserName, 'pages');
});

test('dialogs, panels, search and notices', async ({ page, browserName }) => {
  const audit = new Audit(page);
  await signedInWithData(audit);
  await audit.visit('/bills?view=recurring');
  await page.getByRole('button', { name: 'Actions for Rent' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await audit.scan('Dialog: a choice sheet (bill actions)');
  await audit.closeDialog();
  await audit.visit('/manage-budgets');
  await page.getByRole('button', { name: /^Delete .* budget$/ }).first().click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await audit.scan('Dialog: a confirmation (delete budget)');
  await audit.closeDialog();
  await audit.visit('/goals');
  await page.getByRole('button', { name: 'Add money' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await audit.scan('Dialog: a text prompt (add money)');
  await audit.closeDialog();
  await audit.visit('/comparison');
  await page.getByRole('button', { name: 'Customize' }).click();
  await expect(page.getByRole('dialog', { name: 'Customize' })).toBeVisible();
  await audit.scan('Panel: Customize, Data');
  await page.getByRole('dialog').getByText('Visual', { exact: true }).click();
  await audit.scan('Panel: Customize, Visual');
  await audit.closeDialog();
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await audit.scan('Dialog: keyboard shortcuts');
  await audit.closeDialog();
  await page.getByRole('combobox', { name: /Search/ }).fill('bud');
  await expect(page.getByRole('listbox')).toBeVisible();
  await audit.scan('Search box with results');
  await page.keyboard.press('Escape');
  await audit.visit('/spending');
  await page.getByRole('button', { name: 'Custom range' }).click();
  await expect(page.locator('.notice')).toBeVisible();
  await audit.scan('A notice (message)');
  audit.finish(browserName, 'dialogs');
});

// Each palette in a test of its own, chosen before any scan. (Playwright's build of Firefox crashes
// when the palette changes after axe has run in the page; Pace isn't involved: without axe, the
// same steps never crash. See docs/accessibility-testing.md.)
const PALETTE_PAGES = [['/', 'Home'], ['/budgets', 'Budgets'], ['/bills', 'Bills'], ['/cash-flow', 'Cash flow'], ['/settings', 'Settings']] as const;
for (const [part, switches] of [
  ['high-contrast', ['High contrast']],
  ['colorblind', ['Colorblind mode']],
  ['high-contrast-colorblind', ['High contrast', 'Colorblind mode']],
] as const) {
  test(`palette: ${switches.join(' + ')}`, async ({ page, browserName }) => {
    const audit = new Audit(page);
    await signedInWithData(audit);
    await audit.visit('/settings');
    for (const name of switches) {
      await page.getByRole('switch', { name }).click();
      await expect(page.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'true');
    }
    await audit.visitAndScan(PALETTE_PAGES, `${switches.join(' + ')}: `);
    audit.finish(browserName, part);
  });
}

test('tablet (768 px) and phone (375 px) layouts', async ({ page, browserName }) => {
  const audit = new Audit(page);
  await signedInWithData(audit);
  await page.setViewportSize({ width: 768, height: 1024 });
  await audit.visitAndScan([['/', 'Home'], ['/transactions', 'Transactions'], ['/comparison', 'Monthly Comparison'], ['/settings', 'Settings']], 'Tablet (768 px): ');
  await page.setViewportSize({ width: 375, height: 812 });
  await audit.visitAndScan([['/', 'Home'], ['/transactions', 'Transactions'], ['/bills?view=recurring', 'Bills'], ['/comparison', 'Monthly Comparison'], ['/settings', 'Settings']], 'Phone (375 px): ');
  await page.locator('.tabbar').getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
  await audit.scan('Phone (375 px): the More drawer');
  audit.finish(browserName, 'layouts');
});
