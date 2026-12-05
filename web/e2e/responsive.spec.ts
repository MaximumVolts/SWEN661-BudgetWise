// Flow 4: the same app on a phone, a tablet and a desktop. Navigation changes with the width (a
// bottom tab bar with a More drawer; a rail; a full sidebar with search and keyboard shortcuts), no
// page scrolls sideways, and every control is big enough to hit.
import { expect, type Page, test } from '@playwright/test';
import { heading, signUp } from './support';

const PAGES = ['Home', 'Transactions', 'Spending', 'Budgets', 'Bills'];

/** Interactive elements smaller than [min] px, and how far the page overflows sideways. */
async function layoutProblems(page: Page, min: number) {
  return page.evaluate((minSize) => {
    const small: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('a[href], button, input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select, [role=switch], .segmented__option, .radio-card')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.closest('.visually-hidden') || el.classList.contains('skip-link')) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      if (el.classList.contains('btn--link') && el.closest('p')) continue; // a link in a sentence (WCAG 2.5.8)
      if (r.width < minSize || r.height < minSize) small.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return { small, overflow: document.documentElement.scrollWidth - window.innerWidth };
  }, min);
}

test.describe('phone (375 px)', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test('a bottom tab bar, a More drawer for the rest, and nothing too small or too wide', async ({ page }) => {
    await signUp(page);
    const tabs = page.locator('.tabbar');
    await expect(tabs).toBeVisible();
    await expect(page.locator('.sidebar')).toHaveCount(0);
    await expect(tabs.getByRole('link')).toHaveCount(5);
    // Each tab in turn (Activity, Spending, Budgets, Bills, then back Home).
    for (const i of [1, 2, 3, 4, 0]) {
      await tabs.getByRole('link').nth(i).click();
      await expect(heading(page)).toBeVisible();
      const { small, overflow } = await layoutProblems(page, 24);
      expect(overflow, `sideways scroll on ${await heading(page).textContent()}`).toBeLessThanOrEqual(0);
      expect(small).toEqual([]);
    }

    await tabs.getByRole('button', { name: 'More' }).click();
    const drawer = page.getByRole('dialog', { name: 'More' });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('link', { name: 'Savings goals' }).click();
    await expect(drawer).toHaveCount(0);
    await expect(heading(page)).toHaveText('Savings goals');
  });

  test('touch screens get 44 px targets or more (Chromium emulates a touch pointer)', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can emulate a touch-only (coarse) pointer.');
    const context = await page.context().browser()!.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    const phone = await context.newPage();
    await signUp(phone);
    expect(await phone.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    for (const name of ['Budgets', 'Bills']) {
      await phone.locator('.tabbar').getByRole('link', { name }).click();
      await expect(heading(phone)).toHaveText(name);
      expect((await layoutProblems(phone, 44)).small).toEqual([]);
    }
    await context.close();
  });
});

test.describe('tablet (768 px)', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('a navigation rail with short labels', async ({ page }) => {
    await signUp(page);
    const rail = page.getByRole('navigation', { name: 'Main' });
    await expect(page.locator('.shell--tablet')).toBeVisible();
    await expect(rail).toContainText('Activity');
    await expect(page.locator('.tabbar')).toHaveCount(0);
    await rail.getByRole('link', { name: 'Bills' }).click();
    await expect(heading(page)).toHaveText('Bills');
    const { small, overflow } = await layoutProblems(page, 24);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(small).toEqual([]);
  });
});

test.describe('desktop (1440 px)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the full sidebar, search box and keyboard shortcuts', async ({ page }) => {
    await signUp(page);
    const sidebar = page.getByRole('navigation', { name: 'Main' });
    for (const name of PAGES) await expect(sidebar.getByRole('link', { name })).toBeVisible();
    await expect(sidebar.getByText('Tools')).toBeVisible();

    // Ctrl + 2: Transactions. Ctrl + K: the search box, whose results go to pages.
    await page.locator('#main').focus();
    await page.keyboard.press('Control+2');
    await expect(heading(page)).toHaveText('Transactions');
    // After moving to a page, focus goes to it (for screen readers); then the next key.
    await expect(page.locator('#main')).toBeFocused();
    await page.keyboard.press('Control+k');
    const search = page.getByRole('combobox', { name: 'Search transactions or go to a page' });
    await expect(search).toBeFocused();
    await search.fill('bills');
    await page.getByRole('option', { name: /Go to Bills/ }).click();
    await expect(heading(page)).toHaveText('Bills');

    // ? lists the shortcuts.
    await page.locator('#main').focus();
    await page.keyboard.press('Shift+?');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const { small, overflow } = await layoutProblems(page, 24);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(small).toEqual([]);
  });

  test('resizing the window changes the navigation as it goes', async ({ page }) => {
    await signUp(page);
    await expect(page.locator('.sidebar')).toBeVisible();
    await page.setViewportSize({ width: 800, height: 900 });
    await expect(page.locator('.shell--tablet')).toBeVisible();
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(page.locator('.tabbar')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.locator('.shell--desktop')).toBeVisible();
  });
});
