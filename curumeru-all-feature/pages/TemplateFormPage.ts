import { Page, expect } from '@playwright/test';
import { BeeEditor } from './BeeEditor';

// メールテンプレートの新規登録 / 編集 (CreateTemplate / CopyTemplate / EditTemplate)
export class TemplateFormPage {
  readonly bee: BeeEditor;
  constructor(private page: Page) {
    this.bee = new BeeEditor(page);
  }

  async fillBasic(o: { name: string; subject: string }) {
    await this.page.locator('#tmpname').fill(o.name);
    await this.page.locator('#mailType1').check(); // HTMLメール
    await this.page.locator('#subject').fill(o.subject);
  }

  async rename(name: string) {
    await this.page.locator('#tmpname').fill(name);
  }

  /**
   * HTMLエディタ = オン (Bee). Trạng thái được nhớ theo user:
   * đang オフ thì có link「オンに切り替える」→ click; đang オン thì có「オフに切り替える」→ giữ nguyên.
   */
  async switchToBeeEditor() {
    const toOn = this.page.getByRole('link', { name: 'オンに切り替える' });
    const toOff = this.page.getByRole('link', { name: 'オフに切り替える' });
    await expect(toOn.or(toOff)).toBeVisible();
    if (await toOn.isVisible()) {
      this.page.once('dialog', (d) => d.accept()); // confirm chuyển editor (Playwright mặc định dismiss)
      await toOn.click();
      await expect(toOff).toBeVisible({ timeout: 30_000 });
    }
    await this.expectBeeSelected();
  }

  /** Định dạng mail đang chọn là Bee Editor: có nút「編集」(dispBeePlugin) + iframe body */
  async expectBeeSelected() {
    await expect(this.page.locator('input[name=dispBeePlugin]')).toBeVisible();
    await expect(this.page.locator('#iframe_html_body')).toBeVisible();
  }

  async htmlBodyText(): Promise<string> {
    // Màn hình 編集/コピー: iframe body được JS điền sau khi load → chờ có nội dung rồi mới đọc
    const body = this.page.frameLocator('#iframe_html_body').locator('body');
    await expect(body).not.toHaveText(/^\s*$/, { timeout: 30_000 });
    return (await body.innerText()).trim();
  }

  async htmlBodyHtml(): Promise<string> {
    return this.page.frameLocator('#iframe_html_body').locator('body').innerHTML();
  }

  async submit() {
    await this.page.locator('input[name=submitButton]').click();
  }
}
