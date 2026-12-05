import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests for the web app (web/e2e): Pace's critical user flows in Chrome (Chromium),
 * Firefox and Safari (WebKit), against the production build served by `vite preview` (the service
 * worker and offline support only run in a production build).
 *
 *   npm run test:e2e:install   # once: the three browsers
 *   npm run test:e2e           # build, serve, and run every flow in every browser
 *   npx playwright show-report # the HTML report of the last run
 */
const PORT = 4173;

export default defineConfig({
  testDir: 'web/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: `npm run web:build && npm run web:preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
