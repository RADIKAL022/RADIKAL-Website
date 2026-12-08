import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets the tests run beside a site already running on the default port.
const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${PORT}`;

/**
 * Smoke tests run against the production build (`npm run build` first), plus the Decap
 * local backend so the /admin editing flow can be exercised without GitHub credentials.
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
      command: `npm run start -- --port ${PORT}`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run cms:server',
      // decap-server has no GET health route; wait for the port instead.
      port: 8081,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
