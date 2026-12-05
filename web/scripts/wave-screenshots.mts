// Runs the WAVE browser extension (WebAIM) on the live site's pages, signed in with replayed Plaid
// sandbox data, and saves a screenshot of each with WAVE's summary, to docs/accessibility/wave/.
// WAVE is started the way its toolbar button starts it (its service worker's runWave), and its own
// counts are read back from its sidebar.
//
//   node web/scripts/wave-screenshots.mts <unpacked WAVE extension folder>
import type { Frame, Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openLiveSession, SIGNED_IN_PAGES } from './live-session.mts';

const OUT = path.resolve(import.meta.dirname, '../../docs/accessibility/wave');
mkdirSync(OUT, { recursive: true });

const session = await openLiveSession(process.argv[2]);
const { context, page } = session;
const worker = context.serviceWorkers().find((w) => w.url().includes('service_worker')) ?? (await context.waitForEvent('serviceworker'));

async function waitForSidebar(p: Page): Promise<Frame> {
  for (let i = 0; i < 60; i++) {
    const frame = p.frames().find((f) => f.url().includes('sidebar.html'));
    if (frame) return frame;
    await p.waitForTimeout(250);
  }
  throw new Error('WAVE sidebar never appeared');
}

/** Runs WAVE on the page as it is now (as its toolbar button does), and reads WAVE's summary. */
async function wave(name: string, file: string) {
  await page.waitForTimeout(600);
  const toggleWave = () =>
    worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      // @ts-expect-error WAVE's own service worker object
      await serviceworker.func.runWave(tab.id, tab.url);
    });
  await toggleWave();
  const sidebar = await waitForSidebar(page);
  await sidebar.locator('#numbers, #summary').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2500); // WAVE draws its icons on the page
  const summary = await sidebar.evaluate(() => document.querySelector('#numbers')?.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  await page.screenshot({ path: path.join(OUT, `${file}.png`) });
  console.log(`${name.padEnd(24)} ${summary}`);
  await toggleWave(); // off again (WAVE resets the page)
  await page.waitForTimeout(500);
  return { name, file, summary };
}

const results = [];
await session.open('/sign-in');
results.push(await wave('Sign in', '01-sign-in'));
await session.open('/create-account');
results.push(await wave('Create account', '02-create-account'));
await session.signUpWithData();
for (const [route, name, file] of SIGNED_IN_PAGES) {
  await session.visit(route);
  results.push(await wave(name, file));
}
await session.visit('/bills?view=recurring');
await page.getByRole('button', { name: 'Actions for Rent' }).click();
await page.getByRole('dialog').waitFor();
results.push(await wave('Dialog: bill actions', '13-dialog'));

writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
await context.close();
