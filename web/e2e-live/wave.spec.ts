import { test } from '@playwright/test';
test('wave', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('https://wave.webaim.org/report#/https://maximumvolts.github.io/SWEN661-BudgetWise/sign-in');
  await page.waitForTimeout(20000);
  const summary = await page.locator('#summary, #numbers, .summary').first().innerText().catch(() => 'no summary');
  console.log('SUMMARY', summary.replace(/\s+/g, ' ').slice(0, 400));
  await page.screenshot({ path: process.env.SHOT! });
});
