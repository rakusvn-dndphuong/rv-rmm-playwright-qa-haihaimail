/**
 * 全機能テスト v4.4 – tab「5. その他_E2E」(gid 675316601), dịch từ tab gốc「5. その他」(gid 2025277052)
 * Sheet: 1UmqwX_CwaqjCr2s5r9g-Zh-zLywiOdQKcESusId_mJQ
 *
 * Mỗi test = 1 nhóm của tab E2E (giữ thứ tự tab gốc); tên step ghi dòng gốc「5. その他 Lxx」.
 *  1. 多言語配信 / 5. CSV排他制御: thủ công → skip có lý do
 *  2. DKIM (CuruDB): đổi setting thật → trả về như cũ ở finally, xoá DKIM署名 đã tạo
 *  3. エラー解析 (CuruDB): cần mail đã gửi có địa chỉ lỗi – không có thì skip
 *  4. サポートユーザ: 4.1 chạy ở CuruDBLess, 4.2 chạy ở CuruDB (đăng nhập qua システム管理 →「サポート」)
 *  6. 本部/エリア/店舗 user (CuruDB): tạo user E2E5-* → kiểm tra → xoá user
 */
import crypto from 'crypto';
import { test, expect } from '../../../fixtures/account';
import type { Page, BrowserContext } from '@playwright/test';
import { login } from '../../../pages/LoginPage';
import { adminCred } from '../../../pages/AdminPage';

const isDB = (name: string) => name === 'CuruDB';

// ---------------------------------------------------------------- サポートユーザ
/** Đăng nhập システム管理, click「サポート」ở dòng account → trang (cửa sổ mới) của サポートユーザ */
async function openSupport(context: BrowserContext, boxLabel: string): Promise<Page> {
  const cred = adminCred();
  const p = await context.newPage();
  await p.goto(cred.baseURL);
  await p.locator('#loginid').fill(cred.id);
  await p.locator('#password').fill(cred.pw);
  await p.locator('input[name=login]').click();
  await expect(p.getByRole('link', { name: '配信ボックスの管理' })).toBeVisible({ timeout: 30_000 });
  await p.goto(`${cred.baseURL}index.php?action=SystemAdminAccountList&offset=0&limit=500`);
  const row = p.locator('tr[id^=tr_bg_color_]').filter({ has: p.locator('td', { hasText: new RegExp(`^\\s*${boxLabel}\\s*$`, 'i') }) });
  await expect(row).toHaveCount(1);
  const [sp] = await Promise.all([context.waitForEvent('page'), row.locator('a', { hasText: 'サポート' }).click()]);
  await sp.waitForLoadState();
  await expect(sp.getByText('ラクスサポートユーザ')).toBeVisible({ timeout: 30_000 });
  await p.close();
  return sp;
}

/** Nút thao tác đang hoạt động = <a> có class *_btn (blue/red/green/…); nút bị vô hiệu là <span class="noactive_btn">.
 *  Không tính 閲覧 (yellow_btn) và tìm kiếm (search_btn) – chức năng xem vẫn dùng được. */
async function activeActionButtons(p: Page) {
  return p.locator('a[class*="_btn"]').evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent !== null)
      .filter((e) => /\b(?!yellow_btn|search_btn)[a-z]+_btn(_\d)?\b/.test(e.className) && !/\b(yellow_btn|search_btn)/.test(e.className))
      .map((e) => `${(e as HTMLElement).innerText.trim()}[${e.className}]`));
}

type Screen = { L: number; name: string; action: string; view?: RegExp; needsDkim?: boolean };
const SET = (b: number): Screen[] => [
  { L: b, name: '各種設定 > 基本設定', action: 'ViewBasicSetting' },
  { L: b + 2, name: '各種設定 > アカウントロックの設定', action: 'ViewAccountLockSetting' },
  { L: b + 4, name: '各種設定 > 権限パターン（本部ユーザ）', action: 'AuthorityList&utid=1' },
  { L: b + 6, name: '各種設定 > 権限パターン（エリアユーザ）', action: 'AuthorityList&utid=2' },
  { L: b + 8, name: '各種設定 > 権限パターン（店舗ユーザ）', action: 'AuthorityList&utid=3' },
  { L: b + 10, name: '各種設定 > ユーザ管理', action: 'UserList&uid=0&offset=0' },
  { L: b + 12, name: '各種設定 > ユーザ管理 > ユーザ情報の閲覧', action: 'UserList&uid=0&offset=0', view: /action=ViewUser&/ },
  { L: b + 14, name: '各種設定 > 承認フロー', action: 'MailApprovalSetting&uid=0&offset=0' },
  { L: b + 16, name: '各種設定 > Fromアドレス（本部のFrom一覧）', action: 'FromAddrList&offset=0' },
  { L: b + 18, name: '各種設定 > Fromアドレス（エリアのFrom一覧）', action: 'FromAddrAreaList&offset=0' },
  { L: b + 20, name: '各種設定 > DKIMの設定', action: 'DkimKeyList', needsDkim: true },
  { L: b + 22, name: '各種設定 > DKIMの設定 > DKIM署名の閲覧', action: 'DkimKeyList', view: /action=ViewDkimKey&/, needsDkim: true },
  { L: b + 24, name: '各種設定 > メールテンプレート', action: 'TemplateList' },
  { L: b + 26, name: '各種設定 > メールテンプレート > メールテンプレートの閲覧', action: 'TemplateList', view: /action=ViewTemplate&/ },
  { L: b + 28, name: '各種設定 > クリックURLの初期値', action: 'EasyClickUrlDefaultList' },
  { L: b + 30, name: '各種設定 > デコメール画像', action: 'ViewDecomeImageList' },
];
const SUPPORT_DBLESS: Screen[] = [
  { L: 84, name: 'メール配信 ： 配信メール一覧', action: 'MailList&offset=0&no_key=1' },
  { L: 86, name: 'メール配信 ： 配信メール一覧 > メール閲覧', action: 'MailList&offset=0&no_key=1', view: /action=ViewMail&/ },
  { L: 88, name: 'メール配信 ： 一時保存メール一覧', action: 'TempMailList&offset=0&no_key=1' },
  { L: 90, name: 'メール配信 ： 承認待ちメール一覧', action: 'ApprovalMailList&offset=0&no_key=1' },
  { L: 92, name: '配信アドレス管理 ： 配信リスト一覧', action: 'CsvListHome' },
  { L: 94, name: '配信アドレス管理 ： 配信リストの閲覧', action: 'CsvListHome', view: /action=ViewCsvList&/ },
  { L: 96, name: '配信アドレス管理 ： エラーアドレス一覧', action: 'ErrorAddrList' },
  { L: 98, name: '店舗データベース ： 店舗一覧', action: 'ShopHome' },
  { L: 100, name: '店舗データベース ： エリア一覧', action: 'AreaHome' },
  ...SET(102),
];
const SUPPORT_DB: Screen[] = [
  { L: 135, name: '読者データベース ： 読者レコード一覧', action: 'CustHome&fwd=CustHome&offset=0' },
  { L: 137, name: '読者データベース ： 店舗登録のない読者レコード一覧', action: 'DeletedCustList' },
  { L: 139, name: '読者データベース ： 読者データベース項目設定', action: 'ViewCustProperty' },
  { L: 141, name: '読者データベース ： エラー設定', action: 'ViewErrorSetting' },
  { L: 143, name: 'メール配信 ： 配信メール一覧', action: 'MailList&offset=0&no_key=1' },
  { L: 145, name: 'メール配信 ： 一時保存メール一覧', action: 'TempMailList&offset=0&no_key=1' },
  { L: 147, name: 'メール配信 ： 承認待ちメール一覧', action: 'ApprovalMailList&offset=0&no_key=1' },
  { L: 149, name: 'メール配信 ： 配信メール一覧 > メール閲覧', action: 'MailList&offset=0&no_key=1', view: /action=ViewMail&/ },
  { L: 151, name: '店舗データベース ： 店舗一覧', action: 'ShopHome' },
  { L: 153, name: '店舗データベース ： 店舗情報の閲覧', action: 'ShopHome', view: /action=ViewShop&/ },
  { L: 155, name: '店舗データベース ： 店舗データベース項目設定', action: 'ViewShopProperty' },
  { L: 157, name: '店舗データベース ： エリア一覧', action: 'AreaHome' },
  { L: 159, name: 'フォーム/空メール ： フォーム/空メールの管理', action: 'FormSetting' },
  { L: 161, name: 'フォーム/空メール ： 登録フォーム（複数）の管理', action: 'AllFormSetting' },
  { L: 163, name: 'フォーム/空メール ： 解除フォーム（共通）', action: 'ViewCancelAllForm' },
  { L: 165, name: 'レポート ： 月別最大読者レコード数の集計', action: 'MonthlyMaxCustNumReport' },
  ...SET(167),
];

// ---------------------------------------------------------------- 1. 多言語配信 (thủ công)
test('1. 多言語配信', async () => {
  test.skip(true, 'Thủ công (5. その他 L4–59): địa chỉ carrier không nhận được mail trên môi trường test; charset phải xem trong header mail nhận');
});

// ---------------------------------------------------------------- 2. DKIM
const dkimRow = (p: Page) => p.locator('tr', { hasText: 'DKIM署名付メール送信' }).last();
async function setDkimUsage(p: Page, base: string, on: boolean) {
  await p.goto(base + 'index.php?action=EditBasicSetting');
  const radio = p.locator(`input[name=is_dkim][value="${on ? 1 : 0}"]`);
  await radio.click();
  await expect(radio).toBeChecked();
  await p.locator('input[value="変更"]').click();
  await p.waitForLoadState();
  await p.goto(base + 'index.php?action=ViewBasicSetting');
  await expect(dkimRow(p)).toContainText(on ? '利用する' : '利用しない');
}

test('2. DKIM', async ({ page, account }, info) => {
  test.skip(!isDB(info.project.name), 'Nhóm DKIM chạy trên account DB (testcurudb)');
  const base = account.baseURL;
  const stamp = Date.now().toString(36);
  const created: string[] = []; // selector đã tạo
  let fromSig: { fromid: string; value: string } | null = null;
  page.on('dialog', (d) => d.accept().catch(() => {})); // vd「この鍵を削除します。よろしいですか？」
  await login(page, account);

  try {
    await test.step('2.1 DKIM 利用する → Fromアドレス: tab「DKIMの設定」+ cột「DKIM署名」(5. その他 L63, L64)', async () => {
      await page.goto(base + 'index.php?action=ViewBasicSetting');
      await expect(dkimRow(page)).toContainText('利用する');
      await page.goto(base + 'index.php?action=FromAddrList&offset=0');
      await expect(page.getByRole('link', { name: 'DKIMの設定', exact: true })).toBeVisible();
      await expect(page.locator('th', { hasText: 'DKIM署名' })).toBeVisible();
    });

    await test.step('2.1「署名の設定」→ popup「DKIMの鍵の選択」(5. その他 L67)', async () => {
      const link = page.locator('a', { hasText: '署名の設定' }).first();
      const btnId = (await link.getAttribute('onclick'))!.match(/getElementById\('([^']+)'\)/)![1];
      fromSig = { fromid: btnId.replace('from_dim_setting_', ''), value: '' };
      await link.click();
      const fr = page.frameLocator('iframe[name^=TB_iframeContent]');
      await expect(fr.getByText('このFromで利用するDKIM署名を選択してください。')).toBeVisible();
      fromSig.value = await fr.locator('input[name=dkim_key]:checked').getAttribute('value') ?? '0';
    });

    await test.step('2.1 chọn「第三者署名」→「登録」: popup đóng, set thành công (5. その他 L68, L69)', async () => {
      const fr = page.frameLocator('iframe[name^=TB_iframeContent]');
      await fr.locator('input[name=dkim_key][value="-1"]').check();
      await fr.locator('button[name=check][value="登録"], input[name=check][value="登録"]').first().click();
      await expect(page.locator('iframe[name^=TB_iframeContent]')).toBeHidden({ timeout: 30_000 });
      await page.goto(base + 'index.php?action=FromAddrList&offset=0');
      const row = page.locator('tr', { has: page.locator(`#from_dim_setting_${fromSig!.fromid}`) }).last();
      await expect(row).toContainText('第三者署名');
    });

    await test.step('2.2 Tab「DKIMの設定」→「DKIM署名の新規作成」(5. その他 L71)', async () => {
      await page.goto(base + 'index.php?action=DkimKeyList');
      await page.getByRole('link', { name: 'DKIM署名の新規作成' }).click();
      await expect(page.locator('input[name=selector]')).toBeVisible();
    });

    const createKey = async (selector: string, manual: boolean) => {
      await page.goto(base + 'index.php?action=CreateDkimKey');
      await page.locator('input[name=selector]').fill(selector);
      await page.locator('input[name=domain]').fill('user01.haihaivmrv39.hdomain');
      await page.locator(`input[name=create_type][value="${manual ? 1 : 0}"]`).check();
      if (manual) {
        const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
        await page.locator('textarea[name=private_key]').fill(privateKey.export({ type: 'pkcs1', format: 'pem' }).toString());
      }
      await page.locator('input[type=submit][value="登録"]').click();
      const confirm = page.locator('input[type=submit][value="登録"]');
      if (await confirm.count() && !(await page.locator('input[name=selector]').count())) await confirm.click();
      created.push(selector);
      await page.goto(base + 'index.php?action=DkimKeyList');
      await expect(page.locator('tr', { hasText: selector }).last()).toBeVisible();
    };
    await test.step('2.2 秘密鍵「自動作成する」→ 登録: tạo thành công (5. その他 L72)', () => createKey(`e2e5a${stamp}`, false));
    await test.step('2.2 秘密鍵「手動登録する」+ 秘密鍵 hợp lệ → 登録: tạo thành công (5. その他 L73)', () => createKey(`e2e5m${stamp}`, true));

    await test.step('2.3 DKIM 利用しない → Fromアドレス: không có tab「DKIMの設定」/ cột「DKIM署名」(5. その他 L76, L77)', async () => {
      await setDkimUsage(page, base, false);
      await page.goto(base + 'index.php?action=FromAddrList&offset=0');
      await expect(page.getByRole('link', { name: 'DKIMの設定', exact: true })).toHaveCount(0);
      await expect(page.locator('th', { hasText: 'DKIM署名' })).toHaveCount(0);
    });
  } finally {
    // Trả setting về như cũ (không phải bước của sheet)
    await setDkimUsage(page, base, true).catch((e) => console.warn('Trả DKIM 利用する thất bại:', e.message));
    if (fromSig) {
      try {
        await page.goto(base + 'index.php?action=FromAddrList&offset=0');
        const row = page.locator('tr', { has: page.locator(`#from_dim_setting_${fromSig.fromid}`) }).last();
        await row.locator('a', { hasText: '署名の設定' }).click({ timeout: 20_000 });
        const fr = page.frameLocator('iframe[name^=TB_iframeContent]');
        await fr.locator(`input[name=dkim_key][value="${fromSig.value}"]`).check({ timeout: 20_000 });
        await fr.locator('button[name=check][value="登録"], input[name=check][value="登録"]').first().click({ timeout: 20_000 });
        await expect(page.locator('iframe[name^=TB_iframeContent]')).toBeHidden({ timeout: 20_000 });
      } catch (e) { console.warn('Trả DKIM署名 của From thất bại:', (e as Error).message); }
    }
    for (const sel of created) {
      try {
        await page.goto(base + 'index.php?action=DkimKeyList');
        const href = await page.locator('tr', { hasText: sel }).last().locator('a[href*=ViewDkimKey]').getAttribute('href', { timeout: 10_000 });
        await page.goto(base + 'index.php' + href!.replace(/^.*?\?/, '?'));
        await page.locator('a', { hasText: '削除' }).first().click({ timeout: 20_000 });
        await expect(page.getByText('1件の秘密鍵を削除しました。')).toBeVisible({ timeout: 20_000 });
      } catch (e) { console.warn(`Xoá DKIM署名 ${sel} thất bại:`, (e as Error).message); }
    }
  }
});

// ---------------------------------------------------------------- 3. エラー解析
test('3. エラー解析', async ({ page, account }, info) => {
  test.skip(!isDB(info.project.name), 'Nhóm エラー解析 chạy trên account DB (testcurudb)');
  await login(page, account);
  const base = account.baseURL;
  await test.step('Mail có địa chỉ lỗi: click 件名 →「エラーレポートを表示する」(5. その他 L80)', async () => {
    await page.goto(base + 'index.php?action=MailList&offset=0&no_key=1');
    const mails = await page.locator('a[href*="action=ViewMail&"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')!));
    for (const h of mails.slice(0, 30)) {
      await page.goto(base + 'index.php' + h.replace(/^.*?\?/, '?'));
      const rep = page.getByText('エラーレポートを表示する').first();
      if (await rep.count()) {
        await rep.click();
        await expect(page.getByText(/エラー/).first()).toBeVisible();
        await info.attach('error-report', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
        return;
      }
    }
    test.skip(true, 'Không có mail nào có「エラーレポートを表示する」trong 30 mail gần nhất');
  });
});

// ---------------------------------------------------------------- 4. サポートユーザ
test('4. サポートユーザ (nút bị vô hiệu)', async ({ context, account }, info) => {
  const screens = isDB(info.project.name) ? SUPPORT_DB : SUPPORT_DBLESS;
  const box = account.id; // dòng 配信ボックス khớp ID đăng nhập (curudbless44 / testcuruDB)
  const sp = await openSupport(context, box);
  const base = sp.url().replace(/index\.php.*$/, '');
  for (const s of screens) {
    await test.step(`${isDB(info.project.name) ? '4.2' : '4.1'} ${s.name} (5. その他 L${s.L + 1})`, async () => {
      await sp.goto(base + 'index.php?action=' + s.action);
      if (s.view) {
        const href = await sp.locator('a[href*="action="]').evaluateAll((a, re) => a.map((x) => x.getAttribute('href')!).find((h) => new RegExp(re).test(h)) ?? null, s.view.source);
        if (!href) return void info.annotations.push({ type: 'skip', description: `L${s.L + 1}: không có dữ liệu để mở「${s.name}」` });
        await sp.goto(base + 'index.php' + href.replace(/^.*?\?/, '?'));
      }
      const body = await sp.locator('body').innerText();
      if (s.needsDkim && !/DKIM/.test(body)) return void info.annotations.push({ type: 'skip', description: `L${s.L + 1}: account chưa bật DKIM` });
      expect.soft(body, `L${s.L + 1} mở được màn hình`).not.toMatch(/ページが見つかりません|権限がありません|エラーが発生/);
      const active = await activeActionButtons(sp);
      expect.soft(active, `L${s.L + 1}「${s.name}」còn nút thao tác hoạt động`).toEqual([]);
    });
  }
});

// ---------------------------------------------------------------- 5. CSV一括処理の排他制御 (thủ công)
test('5. CSV一括処理の排他制御', async () => {
  test.skip(true, 'Thủ công (5. その他 L200–205): cần 2 xử lý import chạy đồng thời');
});

// ---------------------------------------------------------------- 6. 本部/エリア/店舗 user
type NewUser = { name: string; loginid: string; pw: string };
/** 各種設定 > ユーザ管理 > ユーザの新規登録: mật khẩu nhập trực tiếp, quyền「権限を任意に設定する」bật hết */
async function createUser(p: Page, base: string, o: { utype: 1 | 2 | 3; tag: string; shops?: string[]; areaid?: string }): Promise<NewUser> {
  const stamp = Date.now().toString(36);
  const u = { name: `E2E5-${o.tag}-${stamp}`, loginid: `e2e5${o.tag}${stamp}`.slice(0, 24), pw: `E2e5#${o.tag}-${stamp}` };
  await p.goto(base + 'index.php?action=CreateUser&uid=0');
  await p.locator(`input[name=utype][value="${o.utype}"]`).check();
  await p.locator('input[name=uname]').fill(u.name);
  await p.locator('input[name=loginid]').fill(u.loginid);
  await p.locator('input[name=fPwdSelfSetting][value="2"]').check();
  await p.locator('input[name=password]').fill(u.pw);
  await p.locator('input[name=password2]').fill(u.pw);
  await p.locator('input[name=mailaddr]').fill(`${u.loginid}@user01.haihaivmrv39.hdomain`);
  if (o.areaid) await p.locator('select[name=areaid]').selectOption(o.areaid);
  if (o.shops) {
    const src = p.locator('select[multiple]:not(#selectedShop)').filter({ has: p.locator(`option[value="${o.shops[0]}"]`) }).first();
    await src.selectOption(o.shops);
    await p.evaluate(() => (window as any).selecteShop(true)); // nút「→」chuyển 店舗 đã chọn sang「選択した店舗」
  }
  await p.locator('input[name=authSelect][value="2"]').check();
  await p.locator('input[type=checkbox][name^="value["]').evaluateAll((cs) => cs.forEach((x) => { (x as HTMLInputElement).checked = true; }));
  await p.locator('input[value="登録"]').click();
  await expect(p.getByText('ユーザを新規登録しました。')).toBeVisible();
  return u;
}
async function deleteE2E5Users(p: Page, base: string) {
  await p.goto(base + 'index.php?action=UserList&uid=0&offset=0');
  const rows = p.locator('tr:not(:has(tr))').filter({ hasText: /E2E5-/ });
  const n = await rows.count();
  if (!n) return;
  for (let i = 0; i < n; i++) await rows.nth(i).locator('input[type=checkbox]').check();
  await p.locator('a', { hasText: 'チェックをつけたユーザを削除' }).first().click();
  await expect(p.locator('tr:not(:has(tr))').filter({ hasText: /E2E5-/ })).toHaveCount(0);
}
/** Dialog chọn 店舗 (plugin loginShop, không phải .ui-dialog): khung chứa「…店舗を選択してください。」*/
/** 1 店舗 trong dialog「店舗の選択」(plugin loginShop): div.login-shop-shop-selector-parts chứa tên 店舗 */
const shopItem = (p: Page, name: string) => p.locator('.login-shop-shop-selector-parts:visible').filter({ hasText: name });
/** Đăng nhập bằng user ở context riêng; user nhiều 店舗 → chọn 店舗 trong dialog「店舗の選択」 */
async function loginAs(context: BrowserContext, base: string, u: NewUser, shopName?: string) {
  const p = await context.newPage();
  await p.goto(base + 'index.php');
  await p.locator('#loginid').fill(u.loginid);
  await p.locator('#password').fill(u.pw);
  await p.locator('input[name=login]').click();
  await expect(p.getByText(`${u.name}さん`)).toBeVisible({ timeout: 30_000 });
  if (shopName) {
    await expect(p.getByText('ログインする店舗を選択してください。')).toBeVisible();
    await shopItem(p, shopName).first().click();
    await p.waitForLoadState();
  }
  return p;
}
/** Số 読者 trên「読者レコード一覧」:「（N 件中 …」; không có dòng nào thì 0 */
async function custCount(p: Page, base: string) {
  await p.goto(base + 'index.php?action=CustHome&fwd=CustHome&offset=0');
  const m = (await p.locator('body').innerText()).match(/（\s*([\d,]+)\s*件中/);
  return m ? Number(m[1].replace(/,/g, '')) : 0;
}

test('6. 本部/エリア/店舗 user', async ({ page, account, browser }, info) => {
  test.skip(!isDB(info.project.name), 'Nhóm user 本部/エリア/店舗 chạy trên account DB (testcurudb)');
  test.setTimeout(10 * 60_000);
  const base = account.baseURL;
  const SHOP1 = { id: '4', name: 'BB-K19 店舗1' }, SHOP2 = { id: '13', name: 'BB-K19 店舗10' }, AREA = '1'; // dữ liệu có sẵn trên testcurudb
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await login(page, account);
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  ctx.setDefaultTimeout(30_000);
  page.setDefaultTimeout(30_000);
  try {
    const multi = await createUser(page, base, { utype: 3, tag: 'multi', shops: [SHOP1.id, SHOP2.id] });
    const single = await createUser(page, base, { utype: 3, tag: 'shop', shops: [SHOP1.id] });
    const area = await createUser(page, base, { utype: 2, tag: 'area', areaid: AREA });

    let mp!: Page;
    await test.step('6.1 User nhiều 店舗: đăng nhập → chọn 店舗 thành công (5. その他 L209, L210)', async () => {
      mp = await loginAs(ctx, base, multi, SHOP1.name);
      await expect(mp.locator('#loginShopName')).toHaveValue(SHOP1.id);
    });
    await test.step('6.1 Tạo mail và gửi (5. その他 L211, L212) – thủ công', async () => {
      info.annotations.push({ type: 'skip', description: 'L212: tạo + gửi mail trên màn hình – thủ công' });
    });
    await test.step('6.1 ホーム: chức năng đổi 店舗 (5. その他 L213, L214)', async () => {
      // Tab gốc L214 ghi「does not display」nhưng L215 lại đổi được 店舗 → kiểm tra theo thực tế: user nhiều 店舗 có ô chọn 店舗 ở header
      const shown = await mp.locator('#loginShopName').isVisible();
      info.annotations.push({ type: 'L214 thực tế', description: shown ? 'Ô đổi 店舗 (select#loginShopName) HIỂN THỊ ở header' : 'Không hiển thị ô đổi 店舗' });
      expect.soft(shown, 'L214: tab gốc ghi không hiển thị – thực tế').toBe(false);
    });
    await test.step('6.1 Chọn 店舗 khác → đổi 店舗 thành công (5. その他 L215)', async () => {
      await mp.locator('#loginShopName').selectOption(SHOP2.id);
      await info.attach('6.1 dialog đổi 店舗', { body: await mp.screenshot(), contentType: 'image/png' });
      // dialog「店舗の切り替え」: ログイン先の店舗を "…" へ切り替えます。よろしいですか？ → OK
      // nút OK: <input value=" OK " onclick="setShop();"> (dialog nạp ?action=changeShopSelect, có thể trong iframe)
      await expect(async () => {
        for (const fr of mp.frames()) {
          const b = fr.locator('input[onclick^="setShop"]');
          if (await b.count()) { await b.first().click(); return; }
        }
        throw new Error('chưa thấy nút OK của「店舗の切り替え」');
      }).toPass({ timeout: 30_000 });
      await mp.waitForLoadState();
      await expect(mp.locator('#loginShopName')).toHaveValue(SHOP2.id, { timeout: 30_000 });
    });
    await test.step('6.2 User 1 店舗: ホーム không có chức năng đổi 店舗 (5. その他 L217, L218)', async () => {
      const sp = await loginAs(ctx, base, single);
      await expect(sp.locator('#loginShopName')).toHaveCount(0);
      await expect(sp.getByText(SHOP1.name).first()).toBeVisible();
      await sp.close();
    });
    await test.step('6.2 Tạo mail và gửi (5. その他 L219, L220) – thủ công', async () => {
      info.annotations.push({ type: 'skip', description: 'L220: tạo + gửi mail trên màn hình – thủ công' });
    });

    let total = 0;
    await test.step('6.3 本部ユーザ: 読者レコード一覧 hiển thị tất cả 読者 (5. その他 L223–225)', async () => {
      total = await custCount(page, base);
      const badge = (await page.locator('body').innerText()).match(/読者レコード\s*([\d,]+)\s*件/);
      expect(total).toBeGreaterThan(0);
      if (badge) expect(total).toBe(Number(badge[1].replace(/,/g, '')));
    });
    await test.step('6.4 エリアユーザ: chỉ 読者 thuộc エリア (5. その他 L227–229)', async () => {
      const ap = await loginAs(ctx, base, area);
      const n = await custCount(ap, base);
      info.annotations.push({ type: '読者数', description: `本部 ${total} / エリア ${n}` });
      expect(n).toBeLessThanOrEqual(total);
      await ap.close();
    });
    await test.step('6.5 店舗ユーザ: chỉ 読者 thuộc 店舗 (5. その他 L231–233)', async () => {
      const sp = await loginAs(ctx, base, single);
      const n = await custCount(sp, base);
      const badge = (await sp.locator('body').innerText()).match(/読者レコード\s*([\d,]+)\s*件/);
      info.annotations.push({ type: '読者数', description: `本部 ${total} / 店舗 ${n} (badge ${badge?.[1]})` });
      expect(n).toBeLessThanOrEqual(total);
      if (badge) expect(n).toBe(Number(badge[1].replace(/,/g, '')));
      await sp.close();
    });
  } finally {
    await ctx.close();
    await deleteE2E5Users(page, base).catch((e) => console.warn('Xoá user E2E5-* thất bại:', e.message));
  }
});

