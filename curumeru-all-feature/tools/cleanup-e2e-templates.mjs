// Xoá template do E2E tạo (tên bắt đầu bằng "E2E-"). Mặc định chỉ liệt kê; thêm --delete để xoá thật.
// node tools/cleanup-e2e-templates.mjs DB|DBLESS [--delete]
import 'dotenv/config';
import { chromium } from '@playwright/test';
const k = process.argv[2] || 'DB';
const doDelete = process.argv.includes('--delete');
const base = process.env.CURU_HOST + process.env[`CURU_${k}_PATH`];
const b = await chromium.launch();
const p = await b.newPage({ ignoreHTTPSErrors: true });
p.on('dialog', (d) => d.accept());
await p.goto(base + 'index.php');
await p.fill('#loginid', process.env[`CURU_${k}_ID`]);
await p.fill('#password', process.env[`CURU_${k}_PW`]);
await p.click('input[name=login]');
await p.getByRole('link', { name: '各種設定', exact: true }).waitFor();
const listNames = async () => {
  await p.goto(base + 'index.php?action=TemplateList');
  return (await p.getByRole('link', { name: /^E2E-/ }).allInnerTexts()).map((s) => s.trim());
};
const names = await listNames();
console.log(`[${k}] ${names.length} template E2E:\n` + names.join('\n'));
if (doDelete) {
  // Danh sách phân trang → mỗi vòng liệt kê lại trang 1 và xoá template E2E đầu tiên
  for (let i = 0; i < 100; i++) {
    const cur = await listNames();
    if (!cur.length) break;
    const n = cur[0];
    await p.getByRole('link', { name: n, exact: true }).first().click();
    await p.waitForURL(/ViewTemplate/);
    await p.getByRole('link', { name: '削除', exact: true }).click();
    await p.waitForLoadState();
    // Có thể có màn hình xác nhận
    const confirm = p.locator('input[type=submit][value*="削除"], input[type=button][value*="削除"]');
    if (await confirm.count()) { await confirm.first().click(); await p.waitForLoadState(); }
    console.log('deleted', n);
  }
  console.log(`[${k}] còn lại:`, (await listNames()).length);
}
await b.close();
