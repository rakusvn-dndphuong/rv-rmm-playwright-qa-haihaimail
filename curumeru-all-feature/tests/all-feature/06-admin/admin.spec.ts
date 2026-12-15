/**
 * 全機能テスト v4.4 – tab「6.admin_E2E」(đối chiếu dòng gốc tab「6.admin」)
 * Sheet: 1UmqwX_CwaqjCr2s5r9g-Zh-zLywiOdQKcESusId_mJQ (gid 1920243517)
 * Chạy ở project "Admin" (システム管理, không theo case1/case2).
 * Mỗi test.step = 1 bước của 6.admin_E2E; tên step ghi số bước + dòng E2E (E2E-Rxx) + dòng gốc (6.admin Lxx).
 *
 * Luồng 1 bước 1.1–1.2 tạo thật 1 配信ボックス (không xoá được bằng màn hình) → chỉ chạy khi E2E_ADMIN_CREATE=1.
 * Không bật thì 1.1–1.2 bị bỏ qua, 1.3 dùng 配信ボックス đầu tiên trên 一覧 thay cho box vừa tạo.
 */
import { test, expect } from '@playwright/test';
import { AdminPage, adminCred } from '../../../pages/AdminPage';

const MAIL_DOMAIN = process.env.E2E_MAIL_DOMAIN ?? 'user01.haihaivmrv39.hdomain';
const CREATE = process.env.E2E_ADMIN_CREATE === '1';

let admin: AdminPage;
test.beforeEach(async ({ page }) => {
  admin = new AdminPage(page, adminCred());
  await admin.login();
});

test('1. Luồng 配信ボックス (Tạo mới → Đặt mật khẩu → Quản lý)', async ({ page, browser }) => {
  test.setTimeout(12 * 60_000);
  const s = Date.now().toString(36);
  const d = {
    aname: `E2E-admin-${s}`,
    tantoName: `E2E担当 ${s}`,
    tantoMail: `e2e-tanto-${s}@${MAIL_DOMAIN}`,
    loginUrl: `e2e${s}`.slice(0, 15),
    uname: `E2E管理者 ${s}`,
    mail: `e2e-user-${s}@${MAIL_DOMAIN}`,
    loginid: `e2eadm${s}`.slice(0, 24),
  };
  let cpwUrl = '';

  if (CREATE) {
    await test.step('1.1 Mở「配信ボックスの新規作成」(E2E-R9)', async () => {
      await admin.openCreate();
    });
    await test.step('1.1 Nhập data hợp lệ → 登録 (E2E-R10–R11 / 6.admin L6, L7)', async () => {
      await admin.fillCreate(d);
      await admin.submitCreate();
      await expect(admin.pathCurrent()).toHaveText('配信ボックス情報の閲覧');
      await expect(page.getByText('配信ボックスを新規作成しました。')).toBeVisible();
      await expect(admin.viewValue('契約社名')).toHaveText(d.aname);
      await expect(admin.viewValue('担当者名')).toHaveText(d.tantoName);
      await expect(admin.viewValue('担当者メールアドレス')).toHaveText(d.tantoMail);
      await expect(admin.viewValue('ログインURL')).toContainText(d.loginUrl);
      await expect(admin.viewValue('担当者名', 1)).toHaveText(d.uname); // ユーザ情報
      await expect(admin.viewValue('メールアドレス')).toHaveText(d.mail);
    });
    test.info().annotations.push({
      type: 'created',
      description: `配信ボックス ${d.aname} (login URL ${d.loginUrl}, loginid ${d.loginid}) – không xoá được bằng màn hình`,
    });

    await test.step('1.1 Ô「お客様へのメール連絡用」(E2E-R12 / 6.admin L8)', async () => {
      await expect(page.getByText('お客様へのメール連絡用')).toBeVisible();
      const text = await admin.customerMailText();
      expect(text).toContain(`【${d.aname}様 ログイン情報】`);
      expect(text).toContain(`/${d.loginUrl}/`);
      expect(text).toContain(`ログインID：${d.loginid}`);
      cpwUrl = text.match(/https?:\/\/\S+action=cpw\S+/)?.[0] ?? '';
      expect(cpwUrl, 'Không thấy URL đặt mật khẩu').not.toBe('');
    });

    // 1.2 chạy ở context riêng để không đụng session システム管理
    const ctx = await browser.newContext();
    const up = await ctx.newPage();
    try {
      const pw = `E2e-${s}-Pw`;
      await test.step('1.2 Mở URL đặt mật khẩu (E2E-R14 / 6.admin L9)', async () => {
        // Ngay sau 登録 box còn「作成中」→ trang trắng; thử lại tới khi tạo xong (tối đa 5 phút)
        await expect(async () => {
          await up.goto(cpwUrl);
          await expect(up.getByText('新しいパスワードを入力してください。')).toBeVisible({ timeout: 2_000 });
        }).toPass({ intervals: [10_000], timeout: 5 * 60_000 });
      });
      await test.step('1.2 Nhập mật khẩu mới → gửi → OK (E2E-R15 / 6.admin L9)', async () => {
        await up.locator('input[name=password]').fill(pw);
        await up.locator('input[name=password2]').fill(pw);
        up.once('dialog', (dl) => dl.accept());
        await Promise.all([up.waitForEvent('load'), up.locator('#submitButton').click()]);
        await expect(up.getByText('パスワードが変更されました。')).toBeVisible();
      });
      await test.step('1.2 Đăng nhập box mới bằng mật khẩu mới (E2E-R16 / 6.admin L9)', async () => {
        await up.goto(cpwUrl.replace(/index\.php.*$/, 'index.php'));
        await up.locator('#loginid').fill(d.loginid);
        await up.locator('#password').fill(pw);
        await Promise.all([up.waitForEvent('load'), up.locator('input[name=login]').click()]);
        await expect(up.getByText('ログインIDかパスワードが間違っています。')).toHaveCount(0);
        await expect(up.locator('#loginid')).toHaveCount(0);
        await expect(up.getByText(`${d.uname}さん`)).toBeVisible();
      });
    } finally {
      await ctx.close();
    }
  }

  // ---------- 1.3 配信ボックスの管理 ----------
  let target = d.aname;
  await test.step('1.3 Mở「配信ボックスの管理」→ hiển thị tất cả (E2E-R18 / 6.admin L12)', async () => {
    await admin.openAccountList('500');
    const total = await admin.totalCount();
    expect(total).toBeGreaterThan(0);
    expect(total, 'Tổng > 500 thì 1 trang không đủ – cần xem lại cách kiểm').toBeLessThanOrEqual(500);
    await expect(admin.rows()).toHaveCount(total);
    await expect(page.locator('select[name=status]').first()).toHaveValue('-1'); // 利用状況 = すべて
    const names = await admin.column(3);
    if (CREATE) expect(names).toContain(d.aname);
    else target = names[0]; // không tạo box → dùng box đầu tiên
  });

  const num = (a: string[]) => a.map((x) => (/^\d+$/.test(x) ? Number(x) : Number.NaN));
  await test.step('1.3 Sort「ID」click 2 lần (E2E-R19 / 6.admin L14)', async () => {
    await admin.sortBy('ID');
    const first = num(await admin.column(1));
    await admin.sortBy('ID');
    const second = num(await admin.column(1));
    const asc = [...first].sort((a, b) => a - b);
    const [up, down] = first[0] <= first[first.length - 1] ? [first, second] : [second, first];
    expect(up).toEqual(asc);
    expect(down).toEqual([...asc].reverse());
  });

  await test.step('1.3 Sort「契約社名」「利用状況」「利用期限」mỗi item 2 lần (E2E-R20 / 6.admin L14)', async () => {
    const groups = (x: string[]) => x.filter((v, i) => i === 0 || v !== x[i - 1]);
    for (const [label, col] of [['契約社名', 3], ['利用状況', 5], ['利用期限', 8]] as const) {
      await admin.sortBy(label);
      const a = await admin.column(col);
      await admin.sortBy(label);
      const b = await admin.column(col);
      expect(a.length, label).toBeGreaterThan(0);
      expect(groups(b), `${label}: lần 2 phải đảo ngược lần 1`).toEqual(groups(a).reverse());
      expect(new Set(groups(a)).size, `${label}: giá trị giống nhau phải đứng liền nhau`).toBe(groups(a).length);
    }
  });

  const all = await admin.column(3);
  const hit = async (where: 'top' | 'bottom') => {
    await admin.openAccountList('500');
    await admin.search(target, where);
    const got = await admin.column(3);
    expect(got).toContain(target);
    for (const n of got) expect(n.toLowerCase()).toContain(target.toLowerCase());
    expect(got.sort()).toEqual(all.filter((n) => n.toLowerCase().includes(target.toLowerCase())).sort());
  };
  const miss = async (where: 'top' | 'bottom') => {
    await admin.openAccountList();
    await admin.search(`zz-none-${Date.now()}`, where);
    await expect(page.getByText('配信ボックスはありません。')).toBeVisible();
    await expect(admin.rows()).toHaveCount(0);
  };
  await test.step('1.3 Search ô trên – có kết quả (E2E-R21 / 6.admin L18)', () => hit('top'));
  await test.step('1.3 Search ô trên – không có kết quả (E2E-R22 / 6.admin L21)', () => miss('top'));
  await test.step('1.3 Search ô dưới – có kết quả (E2E-R23 / 6.admin L24)', () => hit('bottom'));
  await test.step('1.3 Search ô dưới – không có kết quả (E2E-R24 / 6.admin L26)', () => miss('bottom'));

  await test.step('1.3 Click 契約社名 → 閲覧 (E2E-R25 / 6.admin L29)', async () => {
    await admin.openAccountList('500');
    await admin.search(target, 'top');
    await admin.nav(() => admin.rows().locator('td:nth-child(3) a', { hasText: target }).first().click());
    await expect(admin.pathCurrent()).toHaveText('配信ボックス情報の閲覧');
    await expect(admin.viewValue('契約社名')).toHaveText(target);
    if (CREATE) {
      await expect(admin.viewValue('担当者名')).toHaveText(d.tantoName);
      await expect(admin.viewValue('担当者メールアドレス')).toHaveText(d.tantoMail);
      await expect(admin.viewValue('ログインURL')).toContainText(d.loginUrl);
    }
  });

  await test.step('1.3 Quay lại 一覧 → click「配信ボックスの新規作成」(E2E-R26 / 6.admin L31)', async () => {
    await admin.openAccountList();
    await page.getByRole('link', { name: '配信ボックスの新規作成' }).click();
    await expect(admin.pathCurrent()).toHaveText('配信ボックスの新規作成');
    await expect(page.locator('input[type=submit][value=登録]')).toBeVisible();
  });
});

test('2. Luồng アクセスログ', async ({ page }) => {
  const today = new Date();
  const ymd = (x: Date) => `${x.getFullYear()}/${String(x.getMonth() + 1).padStart(2, '0')}/${String(x.getDate()).padStart(2, '0')}`;

  await test.step('2.1 Mở「アクセスログの検索」(E2E-R29 / 6.admin L36, L37)', async () => {
    await admin.openAccessLog();
    for (const id of ['#syear', '#smon', '#sday', '#shour', '#eyear', '#emon', '#eday', '#ehour', '#aid']) {
      await expect(page.locator(id)).toBeVisible();
    }
    await expect(page.locator('input[type=button][value=検索開始]')).toBeVisible();
    const boxes = admin.actionCheckboxes();
    expect(await boxes.count()).toBeGreaterThan(0);
    const unchecked = await boxes.evaluateAll((els) => els.filter((e) => !(e as HTMLInputElement).checked).length);
    expect(unchecked).toBe(0);
  });

  let aid = '';
  await test.step('2.1 期間 = hôm nay, 配信ボックス = すべて → 検索開始 (E2E-R30 / 6.admin L40, L41)', async () => {
    // beforeEach vừa đăng nhập システム管理 → hôm nay chắc chắn có log
    await admin.setPeriod(today, today);
    await admin.searchLog();
    const dates = await admin.logColumn(1);
    expect(dates.length, 'Hôm nay không có log nào').toBeGreaterThan(0);
    for (const t of dates) expect(t.startsWith(ymd(today))).toBeTruthy();
    await expect(page.getByRole('link', { name: /次の|前の/ })).toHaveCount(0);
    aid = (await admin.logColumn(2))[0].split(':')[0];
  });

  await test.step('2.1 期間 = hôm nay, 配信ボックス = 1 box có log → 検索開始 (E2E-R31 / 6.admin L40, L41)', async () => {
    await admin.openAccessLog();
    await admin.setPeriod(today, today);
    await page.locator('#aid').selectOption(aid);
    await admin.searchLog();
    const boxes = await admin.logColumn(2);
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) expect(b.startsWith(`${aid}:`)).toBeTruthy();
    await expect(page.getByRole('link', { name: /次の|前の/ })).toHaveCount(0);
  });

  await test.step('2.1 期間 ngoài thời gian lưu log → 「検索結果はありません。」(E2E-R32 / 6.admin L43)', async () => {
    await admin.openAccessLog();
    const firstYear = Number(await page.locator('#syear option').first().getAttribute('value'));
    const d = new Date(firstYear, 0, 1);
    await admin.setPeriod(d, d);
    await page.locator('#ehour').selectOption({ label: '00' });
    await admin.searchLog();
    await expect(page.getByText('検索結果はありません。')).toBeVisible();
    await expect(admin.logRows()).toHaveCount(0);
  });

  const extra = admin.logTable().locator('th.changeDispClass');
  await test.step('2.1 Tìm lại hôm nay → click「表示切り換え」(E2E-R33 / 6.admin L45)', async () => {
    await admin.openAccessLog();
    await admin.setPeriod(today, today);
    await admin.searchLog();
    await expect(extra).toHaveCount(4); // Action / ブラウザ / IPアドレス / セッションID
    await expect(extra.first()).toBeHidden();
    await page.locator('#dispbtn').click();
    for (const h of ['Action', 'ブラウザ', 'IPアドレス', 'セッションID']) {
      await expect(admin.logTable().locator('th.changeDispClass', { hasText: h })).toBeVisible();
    }
  });

  await test.step('2.1 Click「表示切り換え」lần nữa → ẩn cột (E2E-R34 / 6.admin L45)', async () => {
    await page.locator('#dispbtn').click();
    await expect(extra.first()).toBeHidden();
  });
});
