import { Page, Locator, expect } from '@playwright/test';

// 各種設定 > メールテンプレート (action=TemplateList) – selector đã dò trên curuvmrv36 v4.5.2
export class TemplateListPage {
  constructor(private page: Page, private base: string) {}

  async open() {
    await this.page.goto(this.base + 'index.php?action=SettingHome');
    await this.page.getByRole('link', { name: 'メールテンプレート', exact: true }).first().click();
    // Không dùng header bảng: khi chưa có template, bảng bị thay bằng「テンプレートはありません。」
    await expect(this.page.getByRole('link', { name: 'テキスト/HTMLメールテンプレートの新規登録' })).toBeVisible();
  }

  async clickCreateNew() {
    await this.page.getByRole('link', { name: 'テキスト/HTMLメールテンプレートの新規登録' }).click();
    await expect(this.page.getByText('メールテンプレートの新規登録').first()).toBeVisible();
  }

  row(name: string): Locator {
    // Trang dùng table lồng nhau (layout): tr ngoài cũng "has" link → lấy tr trong cùng (cuối theo DOM order)
    return this.page.locator('tr', { has: this.page.getByRole('link', { name, exact: true }) }).last();
  }

  /** Giá trị cột「メール形式」của 1 template */
  async mailFormatOf(name: string): Promise<string> {
    // Chờ danh sách load xong: ngay sau 登録, form 編集 cũ (cũng có th「メール形式」) còn trên trang
    // → allInnerTexts() không auto-wait sẽ lấy header của form cũ, sai cột → chuỗi rỗng
    await expect(this.row(name)).toBeVisible();
    const headerRow = this.page.locator('tr:has(> th)', { hasText: 'メール形式' }).last();
    const headers = (await headerRow.locator('> th').allInnerTexts()).map((h) => h.trim());
    const idx = headers.indexOf('メール形式');
    // Ô hiển thị「HTML<br>（レスポンシブ対応エディタ）」→ bỏ xuống dòng/khoảng trắng
    return (await this.row(name).locator('> td').nth(idx).innerText()).replace(/\s+/g, '');
  }

  async openView(name: string) {
    await this.page.getByRole('link', { name, exact: true }).click();
    await expect(this.page).toHaveURL(/action=ViewTemplate/);
  }
}
