import { Page, Locator, expect } from '@playwright/test';

// Màn hình システム管理 (/admin/) – selector đã dò trên curuvmrv36 v4.5.2
export type AdminCred = { baseURL: string; id: string; pw: string };

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Thiếu biến ${k} trong .env (xem README – mục システム管理)`);
  return v;
};

export const adminCred = (): AdminCred => ({
  baseURL: need('CURU_HOST').replace(/\/?$/, '/') + (process.env.CURU_ADMIN_PATH ?? 'admin/'),
  id: need('CURU_ADMIN_ID'),
  pw: need('CURU_ADMIN_PW'),
});

export class AdminPage {
  constructor(readonly page: Page, readonly cred: AdminCred) {}

  url(action: string) {
    return `${this.cred.baseURL}index.php?action=${action}`;
  }

  async login() {
    await this.page.goto(this.cred.baseURL);
    await this.page.locator('#loginid').fill(this.cred.id);
    await this.page.locator('#password').fill(this.cred.pw);
    await this.page.locator('input[name=login]').click();
    await expect(this.page.getByRole('link', { name: '配信ボックスの管理' })).toBeVisible({ timeout: 30_000 });
  }

  /** Thao tác gây submit/chuyển trang → chờ load của trang mới (waitForLoadState trả về ngay vì trang cũ đã load) */
  async nav(action: () => Promise<unknown>) {
    await Promise.all([this.page.waitForEvent('load'), action()]);
  }

  pathCurrent() {
    return this.page.locator('.path_current_page');
  }

  // ---------- 配信ボックスの管理 (一覧) ----------
  rows(): Locator {
    return this.page.locator('tr[id^=tr_bg_color_]');
  }

  /** Cột (1-based) của bảng 一覧: 1=ID 3=契約社名 4=アプリケーションタイプ 5=利用状況 8=利用期限 10=最大店舗数 */
  async column(n: number): Promise<string[]> {
    return (await this.rows().locator(`td:nth-child(${n})`).allInnerTexts()).map((s) => s.trim());
  }

  async openAccountList(limit = '500') {
    await this.page.goto(this.url('SystemAdminAccountList&offset=0'));
    await expect(this.pathCurrent()).toHaveText('配信ボックスの管理');
    // Hiện tối đa để so số dòng với tổng số
    await this.nav(() => this.page.locator('select[name=limit]').first().selectOption({ label: `${limit}件` }));
  }

  /** "（N 件中　1 - M 件表示）" → N */
  async totalCount(): Promise<number> {
    const t = await this.page.locator('body').innerText();
    const m = t.match(/（(\d+)\s*件中/);
    if (!m) throw new Error('Không thấy "（N 件中" trên 一覧');
    return Number(m[1]);
  }

  /** Ô tìm kiếm trên (top) hoặc dưới (bottom) – 2 form giống nhau */
  async search(keyword: string, where: 'top' | 'bottom') {
    const forms = this.page.locator('form:has(input[name=keywords])');
    const f = where === 'top' ? forms.first() : forms.last();
    await f.locator('input[name=keywords]').fill(keyword);
    await this.nav(() => f.locator('a.search_btn').click());
    await expect(this.pathCurrent()).toHaveText('配信ボックスの管理');
  }

  async sortBy(label: string) {
    await this.nav(() => this.page.locator('th a', { hasText: label }).click());
  }

  // ---------- 配信ボックスの新規作成 ----------
  async openCreate() {
    await this.page.goto(this.url('SystemAdminEditAccount'));
    await expect(this.pathCurrent()).toHaveText('配信ボックスの新規作成');
  }

  async fillCreate(d: {
    aname: string; tantoName: string; tantoMail: string; loginUrl: string;
    uname: string; mail: string; loginid: string;
  }) {
    const p = this.page;
    await p.locator('input[name=aname]').fill(d.aname);
    await p.locator('input[name=tanto_name]').fill(d.tantoName);
    await p.locator('input[name=tanto_mailaddr]').fill(d.tantoMail);
    await p.locator('input[name=login_url]').fill(d.loginUrl);
    await p.locator('input[name=uname]').fill(d.uname);
    await p.locator('input[name=mailaddr]').fill(d.mail);
    await p.locator('input[name=loginid]').fill(d.loginid);
  }

  async submitCreate() {
    // status mặc định = テスト nên không có confirm; nếu có thì accept
    this.page.once('dialog', (dl) => dl.accept());
    await this.nav(() => this.page.locator('input[type=submit][value=登録]').click());
  }

  /**
   * Giá trị 1 dòng trong 配信ボックス情報の閲覧 theo nhãn cột trái.
   * Nhãn「担当者名」có ở cả 契約者情報 lẫn ユーザ情報 → mặc định lấy dòng đầu (契約者情報), nth=1 để lấy ユーザ情報.
   */
  viewValue(label: string, nth = 0): Locator {
    return this.page.locator(`tr:has(> td:text-is("${label}"))`).nth(nth).locator('> td').last();
  }

  /** Ô「お客様へのメール連絡用」– chỉ hiện ngay sau khi 登録, mở lại 閲覧 thì không còn */
  async customerMailText(): Promise<string> {
    const box = this.page.locator('textarea, pre, div').filter({ hasText: 'パスワード設定用URL' }).last();
    return (await box.innerText()).trim() || (await box.inputValue().catch(() => ''));
  }

  // ---------- アクセスログの検索 ----------
  async openAccessLog() {
    await this.page.goto(this.url('SystemAdminAccessLog'));
    await expect(this.pathCurrent()).toHaveText('アクセスログの検索');
  }

  actionCheckboxes(): Locator {
    return this.page.locator('#inputForm input[type=checkbox][name="actid[]"]');
  }

  async setPeriod(from: Date, to: Date) {
    const p2 = (n: number) => String(n).padStart(2, '0');
    const set = async (pre: 's' | 'e', d: Date, hour: number) => {
      await this.page.locator(`#${pre}year`).selectOption(String(d.getFullYear()));
      await this.page.locator(`#${pre}mon`).selectOption(p2(d.getMonth() + 1));
      await this.page.locator(`#${pre}day`).selectOption(p2(d.getDate()));
      await this.page.locator(`#${pre}hour`).selectOption({ label: p2(hour) });
    };
    await set('s', from, 0);
    await set('e', to, 23);
  }

  /** aid = '0' (すべて) sẽ hiện confirm tải nặng → accept */
  async searchLog() {
    // Chỉ có confirm khi aid = すべて → gỡ handler sau khi xong, tránh handler thừa accept trùng ở lần search sau
    const onDialog = (dl: import('@playwright/test').Dialog) => dl.accept();
    this.page.once('dialog', onDialog);
    try {
      await this.nav(() => this.page.locator('input[type=button][value=検索開始]').click());
    } finally {
      this.page.off('dialog', onDialog);
    }
  }

  logTable(): Locator {
    return this.page.locator('#chageListData');
  }

  logRows(): Locator {
    return this.logTable().locator('tr:has(td)');
  }

  async logColumn(n: number): Promise<string[]> {
    return (await this.logRows().locator(`td:nth-child(${n})`).allInnerTexts()).map((s) => s.trim());
  }
}
