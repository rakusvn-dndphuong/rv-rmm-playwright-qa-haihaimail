/**
 * 全機能テスト v4.4 – tab「4. CSV_E2E」(sinh từ tab gốc「4. CSV」).
 *  A. DBレス (CuruDBLess): 配信リストのアップロード với「アドレス重複チェック」ON/OFF → 配信リストの閲覧「ダウンロード」
 *  B. DB (CuruDB): CSV一括登録 (5 bước) → CSV書き出し (2 bước) → レポート CSV書き出し
 * Dữ liệu tạo ra: 配信リスト E2E4-*, 読者 e2e4-*@domain, 読者DB項目 E2E4-* → xoá ở finally.
 * Setting đổi: 基本設定「配信リストのアップロード（アドレス重複チェック）」→ trả lại giá trị ban đầu ở finally.
 */
import fs from 'fs';
import path from 'path';
import type { Page, Download } from '@playwright/test';
import { test, expect } from '../../../fixtures/account';
import { login } from '../../../pages/LoginPage';
import { toSjis } from '../../../fixtures/sjis';

const DOMAIN = process.env.E2E_MAIL_DOMAIN || 'user01.haihaivmrv39.hdomain';
const OUT = path.join('test-results', 'e2e4');
fs.mkdirSync(OUT, { recursive: true });

async function download(page: Page, click: () => Promise<unknown>): Promise<{ d: Download; buf: Buffer }> {
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), click()]);
  const p = path.join(OUT, d.suggestedFilename() || `dl-${Date.now()}.csv`);
  await d.saveAs(p);
  return { d, buf: fs.readFileSync(p) };
}
const sjis = (b: Buffer) => new TextDecoder('shift_jis').decode(b);
const utf8 = (b: Buffer) => new TextDecoder('utf-8').decode(b).replace(/^\uFEFF/, '');
const isUtf8 = (b: Buffer) => { try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch { return false; } };

// ---------------------------------------------------------------- A. DBレス
async function setUnique(page: Page, base: string, on: boolean) {
  await page.goto(base + 'index.php?action=EditBasicSetting');
  await page.locator(on ? '#showIsMailAddrUnique' : '#hideIsMailAddrUnique').check();
  await page.locator('#submitButton').click();
  await page.waitForLoadState();
  const again = page.locator('input[type=submit][value="変更"], input[type=button][value="変更"]');
  if (await again.count() && page.url().includes('Confirm')) await again.first().click();
  await page.goto(base + 'index.php?action=ViewBasicSetting');
  await expect(page.locator('tr', { hasText: 'アドレス重複チェック' }).last()).toContainText(on ? 'する' : 'しない');
  if (!on) await expect(page.locator('tr', { hasText: 'アドレス重複チェック' }).last()).not.toContainText(/(?<!し)する$/);
}
async function uploadList(page: Page, base: string, name: string, csv: string) {
  await page.goto(base + 'index.php?action=UploadCsvList');
  await page.locator('#listTargetHdqr').check();
  await page.locator('#csvfile').setInputFiles(csv);
  await page.locator('#list_name').fill(name);
  await page.locator('input[type=submit][value="アップロード"]').click();
  await page.waitForLoadState();
}
/** Dòng 一覧: … 登録先 アドレス数 読み込み失敗数 PC … → lấy アドレス数 */
const addrCount = (t: string) => Number(t.replace(/\s+/g, ' ').match(/(?:本部|エリア|店舗) (\d+) (\d+)/)?.[1] ?? NaN);
async function listRow(page: Page, base: string, name: string) {
  for (let i = 0; i < 20; i++) {
    await page.goto(base + 'index.php?action=CsvListHome');
    const row = page.locator('tr', { has: page.locator('a', { hasText: name }) }).last();
    if (await row.count() && !/読み込み中|処理中|作成中|待ち/.test(await row.innerText())) return row;
    await page.waitForTimeout(3000);
  }
  throw new Error(`配信リスト ${name} chưa xuất hiện / chưa xử lý xong`);
}

test('A. DBレス: 配信リストのアップロード（アドレス重複チェック）→ ダウンロード', async ({ page, account }, info) => {
  test.skip(info.project.name !== 'CuruDBLess', 'Phần A chỉ có ở account DBレス');
  test.setTimeout(240_000);
  page.on('dialog', (d) => d.accept().catch(() => {}));
  const base = account.baseURL, stamp = Date.now().toString(36);
  const a = `e2e4-a-${stamp}@${DOMAIN}`, b = `e2e4-b-${stamp}@${DOMAIN}`;
  const csv = path.join(OUT, `dup-${stamp}.csv`);
  fs.writeFileSync(csv, toSjis(['メールアドレス', a, a, b].join('\r\n') + '\r\n'));
  const created: string[] = [];
  await login(page, account);
  await page.goto(base + 'index.php?action=EditBasicSetting');
  const orig = await page.locator('#showIsMailAddrUnique').isChecked();
  try {
    await test.step('1.1 基本設定 アドレス重複チェック = する (4. CSV L10)', () => setUnique(page, base, true));
    const on = `E2E4-on-${stamp}`;
    await test.step('1.1 Upload CSV có địa chỉ trùng → địa chỉ trùng không được import (4. CSV L11, L12)', async () => {
      await uploadList(page, base, on, csv); created.push(on);
      const row = await listRow(page, base, on);
      info.annotations.push({ type: 'L12 thực tế', description: (await row.innerText()).replace(/\s+/g, ' ') });
      expect(addrCount(await row.innerText()), 'アドレス数').toBe(2);
    });
    await test.step('1.1 配信リストの閲覧 →「ダウンロード」: tải CSV thành công, dữ liệu khớp 配信リスト đã đăng ký (4. CSV L7, L8)', async () => {
      await page.locator('a', { hasText: on }).click();
      const { buf } = await download(page, () => page.locator('a[href*="action=ExportCsvList&"]', { hasText: 'ダウンロード' }).click());
      const t = isUtf8(buf) ? utf8(buf) : sjis(buf);
      info.annotations.push({ type: 'L8 CSV', description: t.slice(0, 300) });
      expect(t).toContain(a); expect(t).toContain(b);
      expect(t.split(a).length - 1, 'địa chỉ trùng chỉ còn 1 dòng').toBe(1);
    });
    await test.step('1.2 基本設定 アドレス重複チェック = しない (4. CSV L13)', () => setUnique(page, base, false));
    const off = `E2E4-off-${stamp}`;
    await test.step('1.2 Upload lại cùng CSV → địa chỉ trùng được import (4. CSV L14, L15)', async () => {
      await uploadList(page, base, off, csv); created.push(off);
      const row = await listRow(page, base, off);
      info.annotations.push({ type: 'L15 thực tế', description: (await row.innerText()).replace(/\s+/g, ' ') });
      expect(addrCount(await row.innerText()), 'アドレス数').toBe(3);
    });
  } finally {
    await setUnique(page, base, orig).catch((e) => console.warn('Trả アドレス重複チェック thất bại:', e.message));
    for (const n of created) {
      try {
        await page.goto(base + 'index.php?action=CsvListHome');
        await page.locator('tr', { has: page.locator('a', { hasText: n }) }).last().locator('input[type=checkbox]').check();
        await page.locator('a', { hasText: 'チェックをつけた配信リストを削除' }).first().click();
        await page.waitForLoadState();
      } catch (e) { console.warn(`Xoá 配信リスト ${n} thất bại:`, (e as Error).message); }
    }
  }
});
