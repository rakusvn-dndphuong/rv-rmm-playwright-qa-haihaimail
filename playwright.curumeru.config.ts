// Must stay the first import: it picks `.env.curumeru` before `@config/env` is evaluated.
import './src/config/product-curumeru';

import { defineConfig, devices } from '@playwright/test';

import { STORAGE_STATE } from './src/config/env';
import type { TestOptions } from './src/fixtures/options';

/**
 * クルメル (Curumeru) profile. Never shares a project, env file or session with the 配配メール suite
 * in `playwright.config.ts`: its host, tenant and credentials come from `.env.curumeru`, and its
 * session is `playwright/.auth/curumeru.json`.
 *
 *   npm run setup:curumeru     log in once and save the session
 *   npm run test:curumeru      run tests/curumeru
 */
const runId = process.env.E2E_RUN_ID ?? new Date().toISOString().replace(/\D/g, '').slice(0, 14);

export default defineConfig<TestOptions>({
  testDir: './tests',
  outputDir: './test-results/curumeru',

  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,

  timeout: 60_000,
  expect: { timeout: 10_000 },

  reporter: [['list'], ['html', { outputFolder: 'playwright-report/curumeru', open: 'never' }]],

  use: {
    runId,
    ignoreHTTPSErrors: true,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    // One tenant, one session, one worker — same reason as the 配配メール suite (Ethna keeps the
    // double-submit token in the session).
    {
      name: 'curumeru',
      testMatch: /tests[\\/]curumeru[\\/].*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], storageState: STORAGE_STATE },
      dependencies: ['setup'],
      workers: 1,
    },
  ],
});
