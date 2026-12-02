/**
 * Playwright E2E configuration for Forge.
 *
 * PREREQUISITE (one-time manual setup):
 *   npx playwright install chromium
 *
 * Run E2E tests:
 *   npm run e2e         — headless, all journeys
 *   npm run e2e:ui      — interactive UI mode
 *   npm run e2e:pwa     — PWA/offline tests (placeholder; no specs yet)
 */

import { defineConfig, devices } from '@playwright/test';

const port = process.env['E2E_PORT'] ?? '4200';
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  testIgnore: ['**/pwa/**', '**/visual/**'],
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium-mobile',
      use: { ...devices['Pixel 5'] },
    },
  ],
  webServer: {
    command: `npm start -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});
