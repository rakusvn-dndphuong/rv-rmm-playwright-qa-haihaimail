// Xoá mọi user có ユーザ名 bắt đầu bằng「E2E5-」trên account DB (testcurudb) – dữ liệu do 05-other tạo ra
import { chromium } from '@playwright/test';
import 'dotenv/config';
const base = process.env.CURU_HOST.replace(/\/?$/, '/') + process.env.CURU_DB_PATH;
const b = await chromium.launch(); const c = await b.newContext({ ignoreHTTPSErrors: true }); const p = await c.newPage();
p.setDefaultTimeout(20000); p.on('dialog', (d) => d.accept());
await p.goto(base + 'index.php'); await p.fill('#loginid', process.env.CURU_DB_ID); await p.fill('#password', process.env.CURU_DB_PW); await p.click('input[name=login]'); await p.waitForLoadState();
await p.goto(base + 'index.php?action=UserList&uid=0&offset=0');
await Promise.all([p.waitForNavigation().catch(() => {}), p.locator('select[name=limit]').first().selectOption({ label: '500件' }).catch(() => {})]);
await p.waitForLoadState();
const rows = p.locator('tr:not(:has(tr))').filter({ hasText: /E2E5-/ });
const n = await rows.count();
console.log('user E2E5-*:', n, await rows.allInnerTexts().then((t) => t.map((x) => x.replace(/\s+/g, ' ').trim())));
if (n) {
  for (let i = 0; i < n; i++) await rows.nth(i).locator('input[type=checkbox]').check();
  await p.locator('a', { hasText: 'チェックをつけたユーザを削除' }).first().click();
  await p.waitForLoadState();
  console.log('còn lại:', await p.locator('tr:not(:has(tr))').filter({ hasText: /E2E5-/ }).count());
}
await b.close();
