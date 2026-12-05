// Keyboard-only use, and focus management: after the first page load, these tests use only the
// keyboard (Tab, Shift+Tab, Enter, Space, arrows, Esc, typing). They check the skip link, a visible
// focus indicator on every stop, a whole journey with no mouse, focus kept inside dialogs and
// drawers (and returned when they close), and the dropdown-style widgets.
import { expect, type Page, test } from '@playwright/test';
import { heading, isoInDays, newUser, PLAID_CLIENT_ID, PLAID_SECRET } from './support';

test.setTimeout(120_000);

/** What has focus: its role-ish tag, name and whether it shows a focus indicator. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    // A focus indicator on it, or on the box it's drawn in (text fields, the search box).
    const shows = (n: Element | null) => {
      if (!n) return false;
      const st = getComputedStyle(n);
      return (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 2) || (st.boxShadow !== 'none' && st.boxShadow !== '');
    };
    const ring = shows(el) || shows(el.closest('.field__box, .search'));
    // Its accessible name, roughly as assistive technology computes it (aria-hidden parts left out).
    const text = (n: Element | null) => {
      if (!n) return '';
      const copy = n.cloneNode(true) as Element;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((x) => x.remove());
      return copy.textContent ?? '';
    };
    const labelledBy = el.getAttribute('aria-labelledby');
    const labels = (el as HTMLInputElement).labels;
    const name = (
      el.getAttribute('aria-label') ||
      (labelledBy ? labelledBy.split(' ').map((id) => text(document.getElementById(id))).join(' ') : '') ||
      (labels?.length ? text(labels[0]) : '') ||
      text(el) ||
      el.getAttribute('placeholder') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim();
    return { tag: el.tagName.toLowerCase(), name, ring, inDialog: !!el.closest('dialog[open]'), id: el.id };
  });

/**
 * The key that moves focus to every control. Safari's Tab skips links and buttons unless "Press Tab
 * to highlight each item" is on; Option+Tab (Alt+Tab in Playwright's WebKit) always reaches them.
 */
const TAB = (page: Page) => (page.context().browser()?.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');

/** Presses Tab until [match] has focus (fails after [max] presses). */
async function tabTo(page: Page, match: (f: NonNullable<Awaited<ReturnType<typeof focused>>>) => boolean, { max = 80, back = false } = {}) {
  const visited: string[] = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press(back ? `Shift+${TAB(page)}` : TAB(page));
    const f = await focused(page);
    if (f && match(f)) return f;
    visited.push(f ? `${f.tag} "${f.name.slice(0, 30)}"` : '(browser)');
  }
  throw new Error(`Tab never reached the element (after ${max} presses). Stops: ${[...new Set(visited)].join(' | ')}`);
}
const named = (name: string | RegExp) => (f: { name: string }) => (typeof name === 'string' ? f.name === name : name.test(f.name));

/** Fills the field that has focus. */
const type = (page: Page, text: string) => page.keyboard.type(text);

/** Signs up using only the keyboard; ends on Home. */
async function keyboardSignUp(page: Page) {
  const user = newUser();
  await page.goto('/create-account');
  await expect(heading(page)).toHaveText('Start your Pace account');
  await tabTo(page, (f) => f.tag === 'input' && /Name/.test(f.name));
  await type(page, user.name);
  await page.keyboard.press(TAB(page));
  await type(page, user.username);
  await page.keyboard.press(TAB(page));
  await type(page, user.password);
  await page.keyboard.press(TAB(page));
  await type(page, user.password);
  await page.keyboard.press(TAB(page)); // the security question: a select, chosen with the arrow keys
  expect((await focused(page))?.tag).toBe('select');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press(TAB(page));
  await type(page, 'babbage');
  await page.keyboard.press(TAB(page));
  await type(page, PLAID_CLIENT_ID);
  await page.keyboard.press(TAB(page));
  await type(page, PLAID_SECRET);
  await page.keyboard.press('Enter'); // Enter submits the form
  await expect(page).toHaveURL(/\/onboarding$/);
  await tabTo(page, named('Skip for now'));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/connect-bank$/);
  await tabTo(page, named('Not now'));
  await page.keyboard.press('Space');
  await expect(heading(page)).toHaveText('Home');
  return user;
}

const isWebKit = (page: Page) => page.context().browser()?.browserType().name() === 'webkit';

/** The sections Ctrl/⌘ + 1…9 open (and ⌘/Ctrl + , for Settings), as in the app's shortcuts. */
const SECTION_KEYS: Record<string, string> = {
  Home: '1', Transactions: '2', Spending: '3', Budgets: '4', Bills: '5', 'Monthly Comparison': '6', 'Savings goals': '7', 'Cash flow': '8', Trends: '9', Settings: ',',
};

/** The shortcut modifier, chosen as the app chooses it: ⌘ on a Mac, Ctrl elsewhere. */
const mod = async (page: Page) => ((await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent))) ? 'Meta' : 'Control');

/**
 * Opens a section by keyboard: Shift+Tab back to its sidebar link (the sidebar comes before the
 * page in the Tab order) and Enter. WebKit here never Tabs to links (see TAB), so there it uses the
 * app's shortcut instead (Ctrl/⌘ + number).
 */
async function openSection(page: Page, name: string) {
  if (isWebKit(page)) await page.keyboard.press(`${await mod(page)}+${SECTION_KEYS[name]}`);
  else {
    await tabTo(page, (f) => f.tag === 'a' && f.name === name, { back: true });
    await page.keyboard.press('Enter');
  }
  await expect(heading(page)).toHaveText(name === 'Monthly Comparison' ? 'Monthly Comparison' : name === 'Cash flow' ? 'Cash flow projection' : name);
}

test('the skip link is the first stop, and takes focus to the page content', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', "Playwright's WebKit never Tabs to links (real Safari does with Option+Tab).");
  await keyboardSignUp(page);
  // Back from the page to the skip link: it shows when focused, and Enter takes focus to the content.
  const skip = await tabTo(page, named('Skip to main content'), { back: true, max: 120 });
  expect(skip.tag).toBe('a');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeInViewport();
  await page.keyboard.press('Enter');
  expect((await focused(page))?.id).toBe('main');
  // And it's the first stop: before it there's only the browser's own toolbar.
  await tabTo(page, named('Skip to main content'), { back: true, max: 120 });
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page), 'nothing comes before the skip link').toBeNull();
});

test('every stop on every main page shows where focus is; nothing jumps the order', async ({ page }) => {
  await keyboardSignUp(page);
  for (const name of ['Home', 'Transactions', 'Spending', 'Budgets', 'Bills', 'Savings goals', 'Settings']) {
    await openSection(page, name);
    expect(await page.locator('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])').count(), 'positive tabindex').toBe(0);
    // Forward from the page's start to its end: every stop shows a focus indicator.
    await page.locator('#main').focus();
    const missing: string[] = [];
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press(TAB(page));
      const f = await focused(page);
      if (!f) break; // past the last stop: the browser's toolbar
      if (!f.ring) missing.push(`${f.tag} "${f.name.slice(0, 40)}"`);
    }
    expect(missing, `no focus indicator on ${name}`).toEqual([]);
  }
});

test('a whole journey with no mouse: add a bill, open its menu, delete it after confirming', async ({ page }) => {
  await keyboardSignUp(page);
  await openSection(page, 'Bills');
  // The Upcoming / Recurring control: in a radio group only the chosen option is a Tab stop; the
  // arrow keys choose another.
  await tabTo(page, (f) => f.tag === 'input' && /Upcoming/.test(f.name));
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/view=recurring/);

  await tabTo(page, named('Add bill'), { back: true });
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Add a recurring expense');
  await tabTo(page, (f) => f.tag === 'input' && f.name === 'Name');
  await type(page, 'Rent');
  await page.keyboard.press(TAB(page));
  await type(page, '1250');
  await page.keyboard.press(TAB(page)); // Kind: a radio group; Space chooses
  await page.keyboard.press('Space');
  await tabTo(page, (f) => f.tag === 'input' && /Next payment/.test(f.name));
  await page.evaluate((d) => {
    // Date fields take typed digits differently in each browser (and locale); this sets the value as
    // typing it would. Focus stays on the field.
    const el = document.querySelector<HTMLInputElement>('input[name="firstDue"]')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, d);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, isoInDays(5));
  await tabTo(page, (f) => f.tag === 'select' && /Category/.test(f.name));
  await page.keyboard.press('ArrowDown');
  await tabTo(page, named('Add'));
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL(/bill-form/);

  await openSection(page, 'Bills');
  await tabTo(page, (f) => f.tag === 'input' && /Upcoming/.test(f.name));
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.list-row__title', { hasText: 'Rent' })).toBeVisible();

  // Its menu: Enter opens it, focus goes inside; Esc closes it and focus returns to the button.
  await tabTo(page, named('Actions for Rent'));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await focused(page))?.inDialog).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await focused(page))?.name).toBe('Actions for Rent');

  // Again: Delete, then confirm in the alert dialog.
  await page.keyboard.press('Enter');
  await tabTo(page, (f) => f.inDialog && f.name === 'Delete');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await tabTo(page, (f) => f.inDialog && f.name === 'Delete');
  await page.keyboard.press('Enter');
  await expect(page.getByText('No recurring expenses yet')).toBeVisible();
});

test('focus stays inside dialogs, sheets, drawers and panels, and returns when they close', async ({ page }) => {
  await keyboardSignUp(page);
  /** Tab and Shift+Tab round the open dialog: focus never leaves it. */
  const trapped = async (label: string) => {
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press(i % 3 === 2 ? `Shift+${TAB(page)}` : TAB(page));
      const f = await focused(page);
      expect(f?.inDialog, `${label}: focus left the dialog after ${i + 1} presses (on ${f?.tag ?? 'the browser'} "${f?.name ?? ''}")`).toBe(true);
    }
  };

  // The keyboard shortcuts list (? opens it).
  await page.locator('#main').focus();
  await page.keyboard.press('Shift+?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await trapped('Keyboard shortcuts');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // A confirmation: Cancel by keyboard returns focus to the button that asked.
  await openSection(page, 'Settings');
  const deleteAccount = await tabTo(page, named('Delete account'));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await trapped('Delete account?');
  await tabTo(page, (f) => f.inDialog && f.name === 'Cancel');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect((await focused(page))?.name).toBe(deleteAccount.name);

  // The Customize panel on Monthly Comparison.
  await openSection(page, 'Monthly Comparison');
  await tabTo(page, named('Customize'));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Customize' })).toBeVisible();
  await trapped('Customize');
  await page.keyboard.press('Escape');
  expect((await focused(page))?.name).toBe('Customize');

  // The phone layout's More drawer (its tab bar comes after the page).
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator('#main').focus();
  await tabTo(page, (f) => f.name === 'More');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
  await trapped('More');
  await page.keyboard.press('Escape');
  expect((await focused(page))?.name).toBe('More');
});

test('dropdown-style widgets: the search combobox, switches and segmented controls', async ({ page }) => {
  await keyboardSignUp(page);
  // Ctrl/⌘ + K to the search box; ↓ ↑ move through the results (aria-activedescendant); Enter opens one.
  await page.keyboard.press(`${await mod(page)}+k`);
  const box = page.getByRole('combobox', { name: /Search/ });
  await expect(box).toBeFocused();
  await type(page, 'goal');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const active = await box.getAttribute('aria-activedescendant');
  expect(active).toBeTruthy();
  await expect(page.locator(`[id="${active}"]`)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Savings goals');

  // A switch: Tab to it, Space toggles it.
  await openSection(page, 'Settings');
  await tabTo(page, (f) => f.name === 'High contrast');
  const contrast = page.getByRole('switch', { name: 'High contrast' });
  await page.keyboard.press('Space');
  await expect(contrast).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Space');
  await expect(contrast).toHaveAttribute('aria-checked', 'false');

  // A segmented control: the arrow keys move the choice, like a radio group.
  await openSection(page, 'Spending');
  const period = page.getByRole('radiogroup', { name: 'Period' });
  const chosen = () => period.locator('input:checked').evaluate((el) => (el as HTMLInputElement).labels?.[0]?.textContent);
  const before = await chosen();
  await tabTo(page, (f) => f.tag === 'input' && f.name === before);
  await page.keyboard.press('ArrowRight');
  expect(await chosen()).not.toBe(before);
});
