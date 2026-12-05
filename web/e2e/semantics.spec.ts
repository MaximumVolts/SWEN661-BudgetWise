// Semantic HTML and ARIA, page by page: the document's language and title, landmarks (one main, a
// banner, named navigation), one h1 and heading levels that don't skip, real buttons and links
// rather than clickable divs, and ARIA that points at things that exist. Writes the landmarks and
// heading outline of each page to test-results/semantics-<browser>.json for the write-up.
import { expect, type Page, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { replayPlaid } from './plaidReplay';
import { fillCreateAccount, heading, newUser } from './support';

test.use({ serviceWorkers: 'block' });
test.setTimeout(120_000);

/** The page's structure, as assistive technology sees it. */
const structure = (page: Page) =>
  page.evaluate(() => {
    const visible = (el: Element) => !el.closest('[aria-hidden="true"], [hidden], dialog:not([open])') && (el as HTMLElement).checkVisibility?.() !== false;
    const name = (el: Element) => el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') ? document.getElementById(el.getAttribute('aria-labelledby')!)?.textContent : '') || '';
    const landmarks = [...document.querySelectorAll('header, nav, main, aside, footer, [role="search"], [role="region"], section[aria-label], form[aria-label]')]
      .filter(visible)
      .map((el) => {
        const role = el.getAttribute('role') || { header: el.closest('main, section, article, aside, nav') ? '' : 'banner', nav: 'navigation', main: 'main', aside: 'complementary', footer: 'contentinfo', section: 'region', form: 'form' }[el.tagName.toLowerCase()] || '';
        return role ? `${role}${name(el) ? ` "${name(el)}"` : ''}` : '';
      })
      .filter(Boolean);
    const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(visible).map((h) => ({ level: Number(h.tagName[1]), text: (h.textContent ?? '').trim() }));
    // Things people click that aren't buttons or links (a div with a click handler can't be reached
    // by keyboard): anything with role=button that isn't a <button>, or a tabindex'd div/span.
    const fakeControls = [...document.querySelectorAll('div[role="button"], span[role="button"], div[tabindex="0"]:not([role]), span[tabindex="0"]')].filter(visible).map((el) => el.outerHTML.slice(0, 80));
    // ARIA references that point nowhere.
    const broken: string[] = [];
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-activedescendant']) {
      for (const el of document.querySelectorAll(`[${attr}]`)) {
        for (const id of el.getAttribute(attr)!.split(/\s+/).filter(Boolean)) if (!document.getElementById(id)) broken.push(`${attr}="${id}" on <${el.tagName.toLowerCase()}>`);
      }
    }
    const links = [...document.querySelectorAll('a')].filter((a) => !a.getAttribute('href')).length;
    return { lang: document.documentElement.lang, title: document.title, landmarks, headings, fakeControls, broken, linksWithoutHref: links };
  });

test('semantic structure and ARIA on every page', async ({ page, browserName }) => {
  const outline: Record<string, Awaited<ReturnType<typeof structure>>> = {};
  const check = async (label: string) => {
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"], .route-loading'));
    const s = await structure(page);
    outline[label] = s;
    expect.soft(s.lang, `${label}: html lang`).toBe('en');
    expect.soft(s.title, `${label}: a title naming the page`).toMatch(/· Pace$|^Pace$/);
    expect.soft(s.landmarks.filter((l) => l === 'main').length, `${label}: one main`).toBe(1);
    expect.soft(s.landmarks.filter((l) => l.startsWith('navigation') && !l.includes('"')), `${label}: every navigation is named`).toEqual([]);
    expect.soft(s.headings.filter((h) => h.level === 1).length, `${label}: one h1`).toBe(1);
    expect.soft(s.headings[0]?.level, `${label}: the h1 comes first`).toBe(1);
    const skips = s.headings.filter((h, i) => i > 0 && h.level > s.headings[i - 1].level + 1).map((h) => `h${h.level} "${h.text}"`);
    expect.soft(skips, `${label}: heading levels don't skip`).toEqual([]);
    expect.soft(s.fakeControls, `${label}: clickable divs`).toEqual([]);
    expect.soft(s.broken, `${label}: ARIA references`).toEqual([]);
    expect.soft(s.linksWithoutHref, `${label}: links without href`).toBe(0);
  };
  const visit = async (path: string) => {
    await page.evaluate((p) => {
      history.pushState({ idx: (history.state?.idx ?? 0) + 1 }, '', p);
      dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
    }, path);
    await expect(heading(page)).toBeVisible();
  };

  await replayPlaid(page);
  await page.goto('/sign-in');
  await expect(heading(page)).toBeVisible();
  await check('Sign in');
  await page.goto('/create-account');
  await expect(heading(page)).toBeVisible();
  await check('Create account');
  await fillCreateAccount(page, newUser());
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/onboarding/);
  await check('Onboarding');
  await page.getByRole('button', { name: 'Skip for now' }).click();
  await expect(heading(page)).toHaveText('Connect your bank');
  await check('Connect bank');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Connect test bank' }).click();
  await expect(heading(page)).toHaveText('Home');
  for (const [path, label] of [
    ['/', 'Home'], ['/transactions', 'Transactions'], ['/spending', 'Spending'], ['/budgets', 'Budgets'], ['/bills', 'Bills'],
    ['/comparison', 'Monthly Comparison'], ['/goals', 'Savings goals'], ['/cash-flow', 'Cash flow'], ['/trends', 'Trends'],
    ['/notifications', 'Notifications'], ['/settings', 'Settings'], ['/profile', 'Profile'], ['/statements', 'Statements'], ['/accounts', 'Accounts'],
  ] as const) {
    await visit(path);
    await check(label);
  }
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  await check('Keyboard shortcuts dialog');

  mkdirSync('test-results', { recursive: true });
  writeFileSync(`test-results/semantics-${browserName}.json`, JSON.stringify(outline, null, 2));
});
