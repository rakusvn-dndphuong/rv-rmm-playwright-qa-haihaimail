import { defineConfig, devices } from '@playwright/test';

import { STORAGE_STATE } from './src/config/env';
import type { TestOptions } from './src/fixtures/options';

// Computed once in the main process and passed down through `use`, so every worker in a run
// shares the same data prefix.
const runId = process.env.E2E_RUN_ID ?? new Date().toISOString().replace(/\D/g, '').slice(0, 14);

const CURUMERU_SPECS = /tests[\\/]curumeru[\\/]/;

export default defineConfig<TestOptions>({
  testDir: './tests',
  outputDir: './test-results',

  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,

  timeout: 60_000,
  expect: { timeout: 10_000 },

  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],

  use: {
    runId,

    // The test host serves a self-signed certificate. Without this flag every navigation dies
    // with ERR_CERT_AUTHORITY_INVALID. The e2e_core suite in haihai-dev sets it too.
    ignoreHTTPSErrors: true,

    // 配配メール runs in Japanese here, and delivery scheduling is computed in JST.
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',

    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',

    // Playwright defaults both of these to 0, meaning wait forever. Finite ceilings make a
    // hung app fail at the action that caused it instead of burning the full 60s test timeout.
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    // Pure helpers, no browser and no session. Kept as its own project so a broken environment
    // never stops us from checking the parsing and formatting code.
    {
      name: 'unit',
      testMatch: /tests[\\/]unit[\\/].*\.spec\.ts/,
    },
    // One worker, and the reason is the app rather than the tests.
    //
    // Every browser project shares one tenant session, and the app keeps its double-submit token
    // (Ethna's `uniqid`) in that session. Concurrent tabs overwrite each other's token, so posts
    // start coming back as the login screen and failures land on whichever test was unlucky.
    // Measured when the suite was 33 tests: 6 workers gave 16 failures, 1 worker gave 33 passes.
    // The suite is 66 chromium tests now; the ratio was never re-measured, and re-measuring it
    // costs a deliberately broken run on a shared tenant. The reason above is what holds, not
    // the numbers.
    //
    // Raising this needs one login per worker, which needs more tenant accounts than we have.
    {
      name: 'chromium',
      // クルメル specs run only under playwright.curumeru.config.ts, with their own env and session.
      testIgnore: CURUMERU_SPECS,
      use: { ...devices['Desktop Chrome'], storageState: STORAGE_STATE },
      dependencies: ['setup'],
      workers: 1,
    },
    // The two below stand ready for cross-browser regression runs; `npm test` skips them.
    {
      name: 'firefox',
      testIgnore: CURUMERU_SPECS,
      use: { ...devices['Desktop Firefox'], storageState: STORAGE_STATE },
      dependencies: ['setup'],
      workers: 1,
    },
    {
      name: 'webkit',
      testIgnore: CURUMERU_SPECS,
      use: { ...devices['Desktop Safari'], storageState: STORAGE_STATE },
      dependencies: ['setup'],
      workers: 1,
    },
  ],
});
