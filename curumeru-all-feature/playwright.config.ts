import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';

// Mỗi project = 1 loại account Curumeru (khớp cột case1 / case2 của sheet 全機能テスト)
export default defineConfig({
  testDir: './tests',
  timeout: 5 * 60_000,
  expect: { timeout: 15_000 },
  workers: 1, // 2 account chạy tuần tự
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    ignoreHTTPSErrors: true, // VM dev dùng cert tự ký
    viewport: { width: 1400, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'CuruDBLess', metadata: { account: 'DBLESS' }, testIgnore: /06-admin/ },
    // 07-api = tab「7.API(DBレス)」: chỉ có case1 (DBレス) → không chạy trên CuruDB
    { name: 'CuruDB', metadata: { account: 'DB' }, testIgnore: /06-admin|07-api/ },
    // システム管理 – không theo case1/case2, chạy 1 lần
    { name: 'Admin', testMatch: /06-admin\/.*\.spec\.ts/ },
  ],
});
