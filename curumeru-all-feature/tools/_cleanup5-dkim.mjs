// Dọn dữ liệu nhóm DKIM: trả DKIM署名 của From về「署名なし」, xoá DKIM署名 e2e5*
import { chromium } from '@playwright/test';
import 'dotenv/config';
const base = process.env.CURU_HOST.replace(/\/?$/, '/') + process.env.CURU_DB_PATH;
const b = await chromium.launch(); const c = await b.newContext({ ignoreHTTPSErrors: true }); const p = await c.newPage();
p.setDefaultTimeout(20000);
await p.goto(base + 'index.php'); await p.fill('#loginid', process.env.CURU_DB_ID); await p.fill('#password', process.env.CURU_DB_PW); await p.click('input[name=login]'); await p.waitForLoadState();
await p.goto(base + 'index.php?action=FromAddrList&offset=0');
await p.locator('a', { hasText: '署名の設定' }).first().click();
const fr = p.frameLocator('iframe[name^=TB_iframeContent]');
await fr.locator('input[name=dkim_key][value="0"]').check();
await fr.locator('button[name=check][value="登録"], input[name=check][value="登録"]').first().click();
await p.locator('iframe[name^=TB_iframeContent]').waitFor({ state: 'hidden' });
await p.goto(base + 'index.php?action=FromAddrList&offset=0');
console.log('From:', (await p.locator('tr', { has: p.locator('#from_dim_setting_1') }).last().innerText()).replace(/\s+/g, ' '));
await p.goto(base + 'index.php?action=DkimKeyList');
const hrefs = await p.locator('tr', { hasText: /e2e5[am]/ }).evaluateAll(rs => [...new Set(rs.filter(r => !r.querySelector('tr')).map(r => r.querySelector('a[href*=ViewDkimKey]')?.getAttribute('href')).filter(Boolean))]);
console.log('xoá', hrefs);
for (const h of hrefs) {
  await p.goto(base + 'index.php' + h.replace(/^.*?\?/, '?'));
  p.once('dialog', d => { console.log('dialog:', d.message()); d.accept(); });
  await p.locator('a', { hasText: '削除' }).first().click();
  await p.waitForTimeout(2000);
  console.log('sau 削除:', p.url(), (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(150, 350));
  const fr2 = p.frameLocator('iframe[name^=TB_iframeContent]');
  if (await p.locator('iframe[name^=TB_iframeContent]').count()) {
    console.log('popup:', (await fr2.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200));
    await fr2.locator('input[value="削除"], button', { hasText: '削除' }).first().click().catch(e => console.log('popup click', e.message));
    await p.waitForTimeout(2000);
  }
}
await p.goto(base + 'index.php?action=DkimKeyList');
console.log('Keys:', (await p.locator('tr', { hasText: '_domainkey' }).allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).filter(t => t.length < 200));
await b.close();
