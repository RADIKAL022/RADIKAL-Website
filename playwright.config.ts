import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets the tests run beside a site already running on the default port.
const PORT = Number(process.env.E2E_PORT ?? 8787);
const baseURL = `http://127.0.0.1:${PORT}`;

/**
 * E2E runs against the OpenNext Worker preview with Wrangler's isolated local D1/R2 state.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // The first page loads on a fresh server wait for next/image to resize every picture once.
  timeout: 60_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testIgnore: /admin\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'npm run start',
      url: baseURL,
      reuseExistingServer: false,
      // The web server builds both the Next app and the Worker before listening.
      timeout: 180_000,
    },
  ],
});
