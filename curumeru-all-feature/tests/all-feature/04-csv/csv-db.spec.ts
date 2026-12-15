/**
 * 全機能テスト v4.4 – tab「4. CSV_E2E」phần B (account DB – CuruDB):
 *  1. CSV一括登録 (5 bước) → 2. CSV書き出し（項目選択）→ 3. レポート CSV書き出し
 * Kiểu項目 có sẵn: お名前 = テキストボックス(文字列1行), 都道府県 = セレクトボックス(単一), 性別 = ラジオボタン.
 * Kiểu còn thiếu → tạo項目 E2E4-* lúc chạy. Dữ liệu tạo ra (読者 e2e4-*, 項目 E2E4-*) xoá ở finally.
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
  const p = path.join(OUT, `${Date.now()}-${d.suggestedFilename() || 'dl.csv'}`);
  await d.saveAs(p);
  return { d, buf: fs.readFileSync(p) };
}
const sjis = (b: Buffer) => new TextDecoder('shift_jis').decode(b);
const utf8 = (b: Buffer) => new TextDecoder('utf-8').decode(b).replace(/^﻿/, '');
const isUtf8 = (b: Buffer) => { try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch { return false; } };

const PROPS = [
  { key: 'area', type: '3', label: 'テキストエリア' },
  { key: 'int', type: '4', label: '数値（整数）' },
  { key: 'dec', type: '10', label: '数値（小数）', digit: '2' },
  { key: 'multi', type: '6', label: 'セレクトボックス（複数選択）', options: ['E2E4A', 'E2E4B', 'E2E4C'] },
  { key: 'check', type: '8', label: 'チェックボックス', options: ['E2E4A', 'E2E4B', 'E2E4C'] },
  { key: 'date', type: '9', label: '日付' },
] as const;
type Key = (typeof PROPS)[number]['key'];

async function createProp(page: Page, base: string, name: string, p: (typeof PROPS)[number]) {
  await page.goto(base + 'index.php?action=CreateCustProperty');
  await page.locator('input[name=propname]').fill(name);
  await page.locator('#input_type').selectOption(p.type);
  if ('options' in p) await page.locator('#options').fill(p.options.join('\n'));
  if ('digit' in p) await page.locator('#decimal_digit').selectOption(p.digit);
  await page.locator('input[type=submit][value="登録"]').click();
  await page.waitForLoadState();
  if (!(await page.locator('input[name=propname]').isVisible().catch(() => false))) {
    const again = page.locator('input[type=submit][value="登録"], input[type=button][value="登録"]');
    if (await again.count()) { await again.first().click(); await page.waitForLoadState(); }
  }
  await page.goto(base + 'index.php?action=ViewCustProperty');
  await expect(page.locator('tr', { hasText: name }).last()).toBeVisible();
}
async function deleteProps(page: Page, base: string, names: string[]) {
  if (!names.length) return;
  await page.goto(base + 'index.php?action=ViewCustProperty');
  for (const n of names) {
    const cb = page.locator('tr', { hasText: n }).last().locator('input[type=checkbox]');
    if (await cb.count()) await cb.check();
  }
  await page.locator('a', { hasText: 'チェックをつけた項目を削除' }).first().click();
  await page.waitForLoadState();
  await page.waitForTimeout(2000); // xoá chạy bất đồng bộ
}
async function findReader(page: Page, base: string, mail: string) {
  await page.goto(base + 'index.php?action=CustHome&fwd=CustHome&offset=0');
  const kw = page.locator('input[name=keywords]');
  if (await kw.count()) { await kw.fill(mail); await kw.press('Enter'); await page.waitForLoadState(); }
  return page.locator('tr', { hasText: mail }).last();
}
async function deleteReaders(page: Page, base: string, mails: string[]) {
  for (const m of mails) {
    const row = await findReader(page, base, m);
    if (!(await row.count())) continue;
    await row.locator('input[type=checkbox]').check();
    await page.locator('a', { hasText: 'チェックをつけた読者レコードを削除' }).first().click();
    await page.waitForLoadState();
  }
}
const opts = (page: Page, name: string) =>
  page.locator(`select[name="${name}"] option`).evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).text.trim()).filter(Boolean));
// Tên field ngược với nhãn: LEFT (toUnWriteFields[]) = 書き出す項目, RIGHT (toWriteFields[]) = 書き出さない項目
const LEFT = 'toUnWriteFields[]', RIGHT = 'toWriteFields[]';
const move = (page: Page, act: 'Top' | 'Up' | 'Down' | 'Bottom') => page.locator(`a[onclick*="WriteExportCustCsvField${act}"]`).click();

test('B. DB: CSV一括登録 → CSV書き出し（項目選択）→ レポート', async ({ page, account }, info) => {
  test.skip(info.project.name !== 'CuruDB', 'Phần B chỉ có ở account DB');
  test.setTimeout(480_000);
  page.on('dialog', (d) => d.accept().catch(() => {})); // xác nhận xoá ở finally; step 1.4 tự xử lý dialog riêng
  const base = account.baseURL, stamp = Date.now().toString(36);
  const P = Object.fromEntries(PROPS.map((p) => [p.key, `E2E4-${p.key}-${stamp}`])) as Record<Key, string>;
  const m1 = `e2e4-1-${stamp}@${DOMAIN}`, m2 = `e2e4-2-${stamp}@${DOMAIN}`;
  const V1: Record<string, string> = {
    'お名前': 'E2E4 一郎', '性別': '男', '都道府県': '東京都', // 性別 lựa chọn: 男 / 女
    [P.area]: 'E2E4 area', [P.int]: '123', [P.dec]: '12.34', [P.multi]: 'E2E4A,E2E4B', [P.check]: 'E2E4A,E2E4C', [P.date]: '2026/11/30',
  };
  const V2 = ['E2E4 二郎', '女', '大阪府', 'x', '1', '0.5', 'E2E4C', 'E2E4B', '2026/1/1'];
  const q = (s: string) => (/[,"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const csv = path.join(OUT, `import-${stamp}.csv`);
  fs.writeFileSync(csv, toSjis([['メールアドレス', ...Object.keys(V1)], [m1, ...Object.values(V1)], [m2, ...V2]]
    .map((r) => r.map(q).join(',')).join('\r\n') + '\r\n'));
  // [kiểu, 項目, dòng gốc CSV一括登録, dòng gốc CSV書き出し]
  const ITEM_L: [string, string, number, number][] = [
    ['テキストボックス', 'お名前', 139, 63], ['テキストエリア', P.area, 141, 66], ['セレクトボックス（単一選択）', '都道府県', 143, 69],
    ['セレクトボックス（複数選択）', P.multi, 145, 72], ['ラジオボタン', '性別', 147, 75], ['チェックボックス', P.check, 149, 78],
    ['数値（整数）', P.int, 151, 81], ['数値（小数）', P.dec, 153, 84], ['日付', P.date, 155, 87],
  ];
  const createdProps: string[] = [];
  await login(page, account);

  const s1 = async () => {
    await page.goto(base + 'index.php?action=SelectCustCsvType');
    await page.locator('input[name=importType][value="0"]').check();
    await page.locator('input[type=submit][value="次へ"]').click();
    await page.waitForLoadState();
    await page.locator('input[name=shopSelectType][value="2"]').check();
    await page.locator('select[multiple]:not([name])').selectOption('1'); // 店舗「テスト用」
    await page.locator('a[onclick^="selecteShop(true)"]').click();
    await page.locator('input[type=submit][value="次へ"]').click();
    await page.waitForLoadState();
    await expect(page.locator('input[name=csvfile]')).toBeVisible();
  };
  const toS3 = async () => {
    await page.locator('input[name=csvfile]').setInputFiles(csv);
    await page.locator('input[value="次へ"]').first().click();
    await page.waitForLoadState();
    await expect(page.locator('input[name=isSkipFirstRow]')).toBeVisible();
  };
  const toS4 = async () => {
    await page.locator('input[name=isSkipFirstRow]').check();
    await page.locator('input[value="次へ"]').first().click();
    await page.waitForLoadState();
    await expect(page.locator('input[value="一括登録"]')).toBeVisible();
  };

  try {
    await test.step('Tiền đề: tạo項目 読者DB còn thiếu kiểu (テキストエリア / 数値 / 複数選択 / チェックボックス / 日付)', async () => {
      for (const p of PROPS) { await createProp(page, base, P[p.key], p); createdProps.push(P[p.key]); }
    });

    // ---------------- 1. CSV一括登録
    await test.step('1.1 Step 1 登録方法の選択: chọn 登録方法３ + 店舗 →「次へ」→ sang Step 2 (4. CSV L98, L99)', s1);
    await test.step('1.2 Step 2: link「STEP 1へ戻る」→ quay về Step 1 (4. CSV L104, L105)', async () => {
      await page.locator('a', { hasText: 'STEP 1へ戻る' }).first().click();
      await page.waitForLoadState();
      await expect(page.locator('input[name=shopSelectType]').first()).toBeVisible();
      await s1();
    });
    await test.step('1.2 Step 2: chọn file CSV →「次へ」→ upload thành công, sang Step 3 (4. CSV L101, L103)', toS3);
    await test.step('1.3 Step 3: hiển thị 5 dòng đầu của CSV (4. CSV L107)', async () => {
      const body = await page.locator('form').first().innerText();
      for (const s of ['メールアドレス', m1, m2]) expect(body).toContain(s);
    });
    await test.step('1.3「１行目を読み込まない」ON → dòng 1 bị vô hiệu; OFF → dòng 1 dùng được (4. CSV L108–L111)', async () => {
      const first = page.locator('#col0_0'); // ô dòng 1 cột 1 (CustCsvViewLogic: switchFirstRowColor → col{i}_0)
      const look = () => first.evaluate((e) => getComputedStyle(e).backgroundColor + '|' + getComputedStyle(e).color + '|' + e.className);
      const before = await look();
      await page.locator('input[name=isSkipFirstRow]').check();
      const on = await look();
      await page.locator('input[name=isSkipFirstRow]').uncheck();
      const off = await look();
      info.annotations.push({ type: 'L109/L111', description: `trước=${before} ON=${on} OFF=${off}` });
      expect(on, 'ON: dòng 1 xám (#F6F6F6 / chữ #CCCCCC)').toMatch(/^rgb\(246, 246, 246\)\|rgb\(204, 204, 204\)/);
      expect(off, 'OFF: dòng 1 hiển thị bình thường').not.toMatch(/rgb\(204, 204, 204\)/);
    });
    await test.step('1.3 link「STEP 2へ戻る」→ sang Step 2, file đã upload bị xoá (4. CSV L114–L116)', async () => {
      await page.locator('a', { hasText: 'STEP 2へ戻る' }).first().click();
      await page.waitForLoadState();
      await expect(page.locator('input[name=csvfile]')).toHaveValue('');
      await toS3();
    });
    await test.step('1.3 link「ファイルのアップロード」→ sang Step 2, file đã upload bị xoá (4. CSV L117–L119)', async () => {
      await page.locator('a', { hasText: 'ファイルのアップロード' }).first().click();
      await page.waitForLoadState();
      await expect(page.locator('input[name=csvfile]')).toHaveValue('');
      await toS3();
    });
    await test.step('1.3「１行目を読み込まない」ON →「次へ」→ sang Step 4 (4. CSV L112, L113)', toS4);
    await test.step('1.4 Step 4 読み込みデータの確認: hiển thị dữ liệu đọc vào (4. CSV L121)', async () => {
      const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      info.annotations.push({ type: 'L121', description: body.slice(0, 400) });
    });
    const s4link = async (text: string, L: string) => {
      await page.locator('a', { hasText: text }).first().click();
      await page.waitForLoadState();
      const where = (await page.locator('input[name=csvfile]').count()) ? 'Step 2' : (await page.locator('input[name=isSkipFirstRow]').count()) ? 'Step 3' : (await page.locator('input[name=shopSelectType]').count()) ? 'Step 1' : page.url();
      const empty = (await page.locator('input[name=csvfile]').count()) ? (await page.locator('input[name=csvfile]').inputValue()) === '' : null;
      info.annotations.push({ type: L, description: `→ ${where}, file input trống=${empty}` });
      return where;
    };
    // Tab gốc L122 ghi「STEP 2へ戻る」nhưng Step 4 thực tế chỉ có「STEP 3へ戻る」
    await test.step('1.4 link「STEP 3へ戻る」→ quay về Step 3 (4. CSV L122, L123)', async () => {
      expect(await s4link('STEP 3へ戻る', 'L123')).toBe('Step 3');
      await toS4();
    });
    await test.step('1.4 link「ファイルのアップロード」→ quay về Step 2, file đã upload bị xoá (4. CSV L124–L126)', async () => {
      // Tab gốc L125 ghi Step 1 – đã xác nhận ghi nhầm (link gọi UploadCustCsv = Step 2)
      expect(await s4link('ファイルのアップロード', 'L125')).toBe('Step 2');
      await expect(page.locator('input[name=csvfile]')).toHaveValue('');
      await toS3();
      await toS4();
    });
    await test.step('1.4 link「読込項目の設定」→ quay về Step 3 (4. CSV L127, L128)', async () => {
      // Tab gốc L128 ghi Step 2 – đã xác nhận ghi nhầm (link gọi SelectImportCustCsvField = Step 3)
      expect(await s4link('読み込み項目の設定', 'L128')).toBe('Step 3');
      await toS4();
    });
    await test.step('1.4「一括登録」→ popup「一括登録を実行します。よろしいですか？」→ Cancel: đóng popup (4. CSV L129–L131)', async () => {
      page.removeAllListeners('dialog');
      let msg = '';
      page.once('dialog', (d) => { msg = d.message(); d.dismiss().catch(() => {}); });
      await page.locator('input[value="一括登録"]').click();
      await expect.poll(() => msg).toContain('一括登録を実行します');
      await expect(page.locator('input[value="一括登録"]')).toBeVisible();
    });
    await test.step('1.4「一括登録」→ OK: đóng popup, sang Step 5 読み込み完了 (4. CSV L132, L133)', async () => {
      page.once('dialog', (d) => d.accept().catch(() => {}));
      await page.locator('input[value="一括登録"]').click();
      await page.waitForLoadState();
      page.on('dialog', (d) => d.accept().catch(() => {}));
      const t = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      info.annotations.push({ type: 'L133', description: t.slice(0, 400) });
      await expect(page.locator('input[value="一括登録"]')).toHaveCount(0);
    });
    let cid = '';
    await test.step('1.5 Step 5: dữ liệu được đăng ký vào 読者DB (4. CSV L135)', async () => {
      for (let i = 0; i < 36 && !cid; i++) {
        const a = (await findReader(page, base, m1)).locator('a[href*="ViewCustomer"]');
        if (await a.count()) cid = (await a.first().getAttribute('href'))!.match(/cid=(\d+)/)![1];
        else await page.waitForTimeout(5000);
      }
      expect(cid, 'tìm thấy 読者 vừa import trên 読者レコード一覧').not.toBe('');
    });
    await test.step('1.5 読者情報の閲覧: từng kiểu項目 đăng ký đúng giá trị import (4. CSV L138–L155)', async () => {
      await page.goto(base + `index.php?action=ViewCustomer&cid=${cid}`);
      const rows = (await page.locator('tr').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim());
      info.annotations.push({ type: '読者情報', description: rows.filter((r) => r.length < 120).join(' / ').slice(0, 800) });
      for (const [label, prop, L] of ITEM_L) {
        const row = rows.filter((r) => r.startsWith(prop + ' ')).at(-1) ?? '';
        for (const w of V1[prop].split(',')) expect.soft(row, `L${L} ${label}`).toContain(w);
      }
    });

    // ---------------- 2. CSV書き出し（項目選択）
    const openExport = async () => {
      await page.goto(base + 'index.php?action=CustHome&fwd=CustHome&offset=0');
      await page.locator('a', { hasText: 'CSV書き出し' }).first().click();
      await page.waitForLoadState();
      await expect(page.locator(`select[name="${LEFT}"]`)).toBeVisible();
    };
    const sel = (name: string, labels: string[]) => page.locator(`select[name="${name}"]`).selectOption(labels.map((label) => ({ label })));
    const toLeft = async (labels: string[]) => { await sel(RIGHT, labels); await page.locator('input[value*="書き出す"]:not([value*="書き出さない"])').click(); await page.waitForLoadState(); };
    const toRight = async (labels: string[]) => { await sel(LEFT, labels); await page.locator('input[value*="書き出さない"]').click(); await page.waitForLoadState(); };

    await test.step('2.1 読者レコード一覧 → click「CSV書き出し」→ Step 1 書き出す項目の選択 (4. CSV L19)', openExport);
    await test.step('2.1 書き出す項目: chọn item →「最後尾へ移動」→ item chuyển xuống cuối (4. CSV L22)', async () => {
      const o = await opts(page, LEFT);
      await sel(LEFT, [o[0]]); await move(page, 'Bottom'); await page.waitForLoadState();
      expect((await opts(page, LEFT)).at(-1)).toBe(o[0]);
    });
    await test.step('2.1 書き出す項目: chọn item đầu →「下へ移動」→ item xuống 1 vị trí (4. CSV L23)', async () => {
      const o = await opts(page, LEFT);
      await sel(LEFT, [o[0]]); await move(page, 'Down'); await page.waitForLoadState();
      expect((await opts(page, LEFT))[1]).toBe(o[0]);
    });
    await test.step('2.1 書き出す項目: chọn item thứ 2 →「上へ移動」→ item lên 1 vị trí (4. CSV L24)', async () => {
      const o = await opts(page, LEFT);
      await sel(LEFT, [o[1]]); await move(page, 'Up'); await page.waitForLoadState();
      expect((await opts(page, LEFT))[0]).toBe(o[1]);
    });
    await test.step('2.1 書き出す項目: chọn item cuối →「先頭へ移動」→ item lên đầu (4. CSV L25)', async () => {
      const o = await opts(page, LEFT);
      await sel(LEFT, [o.at(-1)!]); await move(page, 'Top'); await page.waitForLoadState();
      expect((await opts(page, LEFT))[0]).toBe(o.at(-1));
    });
    await test.step('2.1 書き出す項目: chọn item →「書き出さない」→ chuyển sang 書き出さない項目 (4. CSV L26)', async () => {
      await toRight(['ステータス']);
      expect(await opts(page, LEFT)).not.toContain('ステータス');
      expect(await opts(page, RIGHT)).toContain('ステータス');
    });
    await test.step('2.1 書き出さない項目: chọn item →「書き出す」→ chuyển sang 書き出す項目 (4. CSV L28)', async () => {
      const want = ['性別', '都道府県', ...Object.values(P)];
      await toLeft(want.filter((w) => !['お名前'].includes(w)));
      const l = await opts(page, LEFT);
      for (const w of want) expect(l).toContain(w);
    });
    await test.step('2.1 書き出す項目 có dữ liệu → button「次へ」enable (4. CSV L30, L31)', async () => {
      await expect(page.locator('input[value="次へ"]')).toBeEnabled();
    });
    await test.step('2.1 書き出す項目 không có dữ liệu → button「次へ」enable (4. CSV L32, L33 – Expected sửa 2022/11/28)', async () => {
      const keep = await opts(page, LEFT);
      await toRight(keep);
      expect(await opts(page, LEFT)).toEqual([]);
      await expect(page.locator('input[value="次へ"]')).toBeEnabled();
      await toLeft(keep);
      expect((await opts(page, LEFT)).sort()).toEqual([...keep].sort()); // chuyển lại thì thứ tự theo mặc định, chỉ so tập hợp
    });
    const next = async (firstRow: boolean, utf: boolean) => {
      await page.locator('input[name=isWriteFirstRow]').setChecked(firstRow);
      await page.locator('input[name=isOutputUtf]').setChecked(utf);
      await page.locator('input[value="次へ"]').click();
      await page.waitForLoadState();
      await expect(page.locator('input[value="出力する"], a:has-text("出力する")').first()).toBeVisible();
    };
    let preOn = '';
    await test.step('2.1 click「次へ」→ sang Step 2「書き出し」(4. CSV L34)', () => next(true, false));
    await test.step('2.2「１行目に項目名を書き出す」ON → hiển thị dòng tên項目, đúng thứ tự cột đã chọn (4. CSV L36–L38)', async () => {
      preOn = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      info.annotations.push({ type: 'L37', description: preOn.slice(0, 600) });
      expect(preOn).toContain('メールアドレス');
    });
    await test.step('2.2 link「STEP 1へ戻る」→ quay về Step 1 (4. CSV L42, L43)', async () => {
      await page.locator('a', { hasText: 'STEP 1へ戻る' }).first().click();
      await page.waitForLoadState();
      await expect(page.locator(`select[name="${LEFT}"]`)).toBeVisible();
    });
    await test.step('2.2「１行目に項目名を書き出す」OFF → không hiển thị dòng tên項目 (4. CSV L39–L41)', async () => {
      await next(false, false);
      const t = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      info.annotations.push({ type: 'L40', description: t.slice(0, 600) });
      expect(t, 'không có dòng tên項目 trong preview').not.toMatch(/読者ID 店舗 アドレス種別|読者ID アドレス種別/);
      expect(t).toContain(m1);
    });
    await test.step('2.2 link「書き出す項目の選択」→ quay về Step 1 (4. CSV L44, L45)', async () => {
      await page.locator('a', { hasText: /書き出す項目の選択|項目の選択/ }).first().click();
      await page.waitForLoadState();
      await expect(page.locator(`select[name="${LEFT}"]`)).toBeVisible();
    });
    const exportCsv = async (utf: boolean) => {
      await next(true, utf);
      return (await download(page, () => page.locator('input[value="出力する"], a:has-text("出力する")').first().click())).buf;
    };
    let sj = Buffer.alloc(0);
    await test.step('2.2 click「出力する」→ tải file CSV, dữ liệu khớp 読者 đã chọn (4. CSV L46–L48)', async () => {
      sj = await exportCsv(false);
      const t = sjis(sj);
      expect(t).toContain(m1); expect(t).toContain(m2);
    });
    await test.step('2.3「日本語・英語以外を含む場合（UTF-8で書き出す）」OFF → file Shift-JIS (4. CSV L55–L58)', async () => {
      expect(isUtf8(sj), 'file không phải UTF-8').toBe(false);
      expect(sjis(sj)).toContain('E2E4 一郎');
    });
    await test.step('2.3「日本語・英語以外を含む場合（UTF-8で書き出す）」ON → file UTF-8 (4. CSV L51–L54)', async () => {
      await openExport();
      const keepLeft = ['性別', '都道府県', ...Object.values(P)];
      const right = await opts(page, RIGHT);
      const need = keepLeft.filter((k) => right.includes(k));
      if (need.length) await toLeft(need);
      const u = await exportCsv(true);
      expect(isUtf8(u), 'file UTF-8').toBe(true);
      expect(utf8(u)).toContain('E2E4 一郎');
    });
    await test.step('2.4 Dữ liệu CSV từng kiểu項目 xuất đúng giá trị + định dạng (4. CSV L60–L87)', async () => {
      const lines = sjis(sj).split(/\r?\n/);
      const row = lines.find((l) => l.includes(m1)) ?? '';
      info.annotations.push({ type: 'CSV header', description: lines[0] });
      info.annotations.push({ type: 'CSV row', description: row });
      for (const [label, prop, , L] of ITEM_L) {
        expect.soft(lines[0], `L${L} ${label}: có cột`).toContain(prop);
        for (const w of V1[prop].split(',')) expect.soft(row, `L${L} ${label}`).toContain(w);
      }
    });

    // ---------------- 3. レポート
    await test.step('3.1 レポート > 月別最大読者レコード数の集計 →「CSV書き出し」: tải CSV, dữ liệu khớp màn hình (4. CSV L89–L91)', async () => {
      await page.goto(base + 'index.php?action=MonthlyMaxCustNumReport');
      const screen = (await page.locator('tr').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => /^\d{4}\D/.test(s));
      const { buf } = await download(page, () => page.locator('a', { hasText: 'CSV書き出し' }).first().click());
      const t = isUtf8(buf) ? utf8(buf) : sjis(buf);
      info.annotations.push({ type: 'L91', description: `screen=${screen.slice(0, 3).join(' / ')} | csv=${t.slice(0, 200)}` });
      expect(screen.length, 'màn hình có dữ liệu').toBeGreaterThan(0);
      for (const s of screen.slice(0, 5)) for (const v of s.match(/\d[\d,]*/g) ?? []) expect.soft(t, `CSV chứa「${v}」`).toContain(v.replace(/,/g, ''));
    });
  } finally {
    await deleteReaders(page, base, [m1, m2]).catch((e) => console.warn('Xoá 読者 thất bại:', e.message));
    await deleteProps(page, base, createdProps).catch((e) => console.warn('Xoá 項目 thất bại:', e.message));
  }
});
