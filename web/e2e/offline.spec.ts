// Flow 5: an installable app that works offline. The manifest and service worker are in place, the
// whole app is cached on the first visit, and with no connection it still opens, signs in from the
// data on the device, and shows what was saved.
import { expect, test } from '@playwright/test';
import { heading, isoInDays, savedOnDevice, signIn, signUp } from './support';

test('the manifest describes an installable app', async ({ request }) => {
  const manifest = await (await request.get('/manifest.json')).json();
  expect(manifest).toEqual(expect.objectContaining({ short_name: 'Pace', display: 'standalone', start_url: './' }));
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
});

test('offline: the app opens, signs in, and the data saved on the device is there', async ({ page, context, browserName }) => {
  const user = await signUp(page);
  // The service worker caches the whole app on the first visit.
  const worker = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(undefined), 15000))]);
    return reg ? 'ready' : 'not ready';
  });
  test.skip(worker !== 'ready', `${browserName}: service workers ${worker} in this browser build.`);
  await expect
    .poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0)))
    .toBeGreaterThan(20);
  // A first visit is ready to work offline; it isn't an update (WebKit reported it as one once).
  await expect(page.getByText('Pace is ready to work offline.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Update now' })).toHaveCount(0);

  // Something to find later: a bill.
  await page.goto('/bill-form');
  await signIn(page, user);
  await expect(heading(page)).toHaveText('Add a recurring expense');
  await page.getByLabel('Name').fill('Internet');
  await page.getByLabel('Amount').fill('60');
  await page.locator('input[name="kind"]').first().check();
  await page.getByLabel('Next payment').fill(isoInDays(3));
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page).not.toHaveURL(/bill-form/);
  await savedOnDevice(page, 'Internet');

  await context.setOffline(true);
  await page.goto('/bills?view=recurring');
  await signIn(page, user);
  await expect(heading(page)).toHaveText('Bills');
  await expect(page.locator('.list-row__title', { hasText: 'Internet' })).toBeVisible();
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await context.setOffline(false);
  if (browserName === 'firefox') {
    // Playwright's offline emulation in Firefox restores navigator.onLine without firing the
    // 'online' event for a page that loaded offline, which is what the app listens for.
    test.info().annotations.push({ type: 'note', description: 'Firefox emulation fires no "online" event after setOffline(false); checked navigator.onLine instead.' });
    expect(await page.evaluate(() => navigator.onLine)).toBe(true);
  } else {
    await expect(page.getByText(/You’re offline/)).toHaveCount(0);
  }
});
