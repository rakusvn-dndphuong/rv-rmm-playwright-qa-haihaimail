import { Page, expect } from '@playwright/test';

// メールテンプレートの閲覧 (ViewTemplate) – selector đã dò trên curuvmrv36 v4.5.2
export class TemplateViewPage {
  constructor(private page: Page) {}

  async htmlBodyText(): Promise<string> {
    // iframe preview được JS điền sau khi load → chờ có nội dung rồi mới đọc
    const body = this.page.frameLocator('iframe.html-edit-preview-body').locator('body');
    await expect(body).not.toHaveText(/^\s*$/, { timeout: 30_000 });
    return (await body.innerText()).trim();
  }

  async openPcPreview() {
    // Nút ảnh (a[title=PCメールプレビュー] onclick=openMailPreview('PreviewHtmlMailPc',…)) → jQuery UI dialog「HTMLメール（PC）」
    await this.page.locator('a[onclick*="PreviewHtmlMailPc"]').click();
    await expect(this.dialog).toBeVisible();
  }

  get dialog() {
    return this.page.locator('.ui-dialog', { has: this.page.locator('.ui-dialog-title', { hasText: 'HTMLメール（PC）' }) });
  }

  async closeDialog() {
    await this.dialog.locator('.ui-dialog-titlebar-close').click();
    await expect(this.dialog).toBeHidden();
  }

  async clickCopy() {
    await this.page.getByRole('link', { name: 'コピーしてテンプレートを新規作成' }).click();
    await expect(this.page).toHaveURL(/action=CopyTemplate/);
  }

  async clickEdit() {
    await this.page.getByRole('link', { name: '編集', exact: true }).click();
    await expect(this.page).toHaveURL(/action=EditTemplate/);
  }
}
