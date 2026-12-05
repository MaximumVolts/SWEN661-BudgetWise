import { defineConfig, devices } from '@playwright/test';
export default defineConfig({ testDir: 'web/e2e-live', projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }] });
