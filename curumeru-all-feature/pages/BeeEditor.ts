import { Page, FrameLocator, Locator, expect } from '@playwright/test';

/**
 * Bee Editor (レスポンシブ対応エディタ) – selector đã dò trên curuvmrv36 v4.5.2 (testcurudb), Bee 3.58.2.
 * Cấu trúc: nút「編集」(input[name=dispBeePlugin]) → thickbox iframe[name^=TB_iframeContent]
 *   (action=StartResponsiveEditor) → iframe#bee-plugin-container__bee-plugin-frame (app.getbee.io).
 * Còn PROBE: icon プレビュー / 削除 của 1 file trong ファイル マネージャ (thư mục đang trống, phải upload mới dò được),
 * và nút xác nhận sau khi nhập URL インポート.
 */
export class BeeEditor {
  constructor(private page: Page) {}

  get frame(): FrameLocator {
    return this.page
      .frameLocator('iframe[name^="TB_iframeContent"]')
      .frameLocator('#bee-plugin-container__bee-plugin-frame');
  }

  private sidebarBlock(label: string): Locator {
    return this.frame.locator(`[data-qa="sidebar-draggable"][aria-label="${label}"]`);
  }

  async open() {
    await this.page.locator('input[name=dispBeePlugin]').click();
    await expect(this.sidebarBlock('テキスト')).toBeVisible({ timeout: 90_000 });
  }

  /**
   * Chọn template mặc định của hệ thống: link「HTMLデザイン集」dưới body (ngoài Bee) → click ảnh mẫu.
   * Mẫu có sẵn: 参考情報の共有用 / 資料/ホワイトペーパー配信用 / セミナー集客用 / セールスメール用 / アンケート用 / 商品案内用
   */
  async chooseDefaultTemplate(title: string) {
    await this.page.getByText('HTMLデザイン集').click();
    await this.page.locator(`img[title="${title}"]`).click();
    await expect(this.page.frameLocator('#iframe_html_body').locator('body')).not.toBeEmpty({ timeout: 30_000 });
  }

  /** Kéo các block (テキスト / 画像 / ボタン / ディバイダ / ソーシャル / HTML) vào cuối stage */
  async addContentBlocks(labels: string[]) {
    for (const l of labels) {
      await this.sidebarBlock(l).dragTo(this.frame.locator('[data-qa="column-outer"]').last());
      await this.page.waitForTimeout(500);
    }
  }

  stageText(): Locator {
    return this.frame.locator('[data-qa="column-outer"]');
  }

  async editFirstText(text: string) {
    const t = this.frame.locator('[data-qa="tinyeditor-root-element"]').first();
    await t.click();
    await t.press('Control+A');
    await t.pressSequentially(text);
  }

  /** Module trên stage theo loại: div.module-box--<type> */
  module(label: string): Locator {
    const type: Record<string, string> = {
      テキスト: 'text', 画像: 'image', ボタン: 'button', ディバイダ: 'divider', ソーシャル: 'social', HTML: 'html',
    };
    return this.frame.locator(`.module-box--${type[label]}`);
  }

  /**
   * Xoá module đầu tiên theo loại: click module để chọn → nút thùng rác ở side panel
   * (data-qa=sidepanel_toolbar_delete, aria-label「<tên> モジュールを削除する」). Icon trên stage chỉ hiện khi đã chọn.
   */
  async deleteBlock(label: string) {
    const before = await this.module(label).count();
    await this.module(label).first().click();
    await this.frame.locator(`[data-qa="sidepanel_toolbar_delete"][aria-label="${label} モジュールを削除する"]:visible`).first().click();
    await this.frame.locator('button', { hasText: /^\s*削除\s*$/ }).click(); // hộp「本当に削除してもよろしいですか？」
    await expect(this.module(label)).toHaveCount(before - 1);
  }


  // ---- Nội dung item テキスト / ボタン (bước 2.1 Template B) ----
  /** Editor của item テキスト đầu tiên, con trỏ đặt ở cuối */
  private async textCursorAtEnd() {
    const t = this.module('テキスト').first().locator('[data-qa="tinyeditor-root-element"]');
    await t.click();
    await t.press('Control+End');
    return t;
  }

  /** Xoá nội dung mặc định「新しいテキストブロックです。…」của item テキスト */
  async clearText() {
    const t = this.module('テキスト').first().locator('[data-qa="tinyeditor-root-element"]');
    await t.click();
    await t.press('Control+A');
    await t.press('Delete');
  }

  async typeText(text: string) {
    const t = await this.textCursorAtEnd();
    await t.pressSequentially(text);
  }

  async newLine() {
    const t = await this.textCursorAtEnd();
    await t.press('Enter');
  }

  /** Toolbar「マージ タグ」→ modal「タグを結合する」→ click item (vd: メールアドレス → ##__prop_0__##) */
  async insertMergeTag(label: string) {
    await this.textCursorAtEnd();
    await this.frame.getByRole('button', { name: 'マージ タグ' }).first().click();
    await this.frame.locator('[data-qa="modal-content"] li', { hasText: label }).first().click();
    await expect(this.frame.locator('[data-qa="modal-content"]')).toBeHidden();
  }

  /**
   * Toolbar「特殊リンク」→ modal「リンクを選択」: chọn danh mục (vd「解除フォームURL(共通)」) → chọn link
   * (vd「##__CANCEL_ALL_URL__##」). [LiveDOM:action=StartResponsiveEditor] testcurudb 2026-11-19
   */
  async insertSpecialLink(category: string, link: string) {
    await this.textCursorAtEnd();
    await this.frame.getByRole('button', { name: '特殊リンク' }).first().click();
    const modal = this.frame.locator('[data-qa="modal-content"]');
    await modal.locator('li', { hasText: category }).first().click();
    await modal.getByText(link, { exact: true }).click();
    await expect(this.frame.locator('[data-qa="modal-content"]')).toBeHidden();
  }

  /** Toolbar「リンクの挿入/編集」→ modal「リンクを挿入」: Url + リンク元テキスト → 保存 */
  async insertLink(url: string, text = url) {
    await this.textCursorAtEnd();
    await this.frame.getByRole('button', { name: 'リンクの挿入/編集' }).first().click();
    const modal = this.frame.locator('[data-qa="modal-content"]');
    await modal.getByLabel('Url', { exact: true }).fill(url);
    await modal.getByLabel('リンク元テキスト', { exact: true }).fill(text);
    await modal.locator('[data-qa="generic-modal-actions-primary"]').click();
    await expect(modal).toBeHidden();
  }

  /** Item ボタン đầu tiên: đổi chữ trên nút + nhập Url ở side panel「アクション」 */
  async setButton(text: string, url: string) {
    const btn = this.module('ボタン').first();
    const label = btn.locator('[contenteditable="true"]').first();
    const urlInput = this.frame.locator('[data-qa="sidebar-section-アクション"] input[aria-label="Url "]');
    const panelTitle = this.frame.locator('[data-qa="sidebar-title-アクション"]');
    // Click sang module khác để bỏ chọn nút (thoát trình sửa chữ → Bee commit)
    const leave = () => this.module('ディバイダ').first().click();

    await this.page.keyboard.press('Escape');
    await label.click();
    await label.press('Control+A');
    await label.pressSequentially(text);
    await leave();

    // Bee không lưu Url khi bấm Enter, và đôi khi bỏ qua giá trị vừa gõ. Click ra tiêu đề panel
    // để commit, rồi bỏ chọn / chọn lại nút để xác nhận Url đã vào state; mất thì gõ lại.
    // Click vào mép module (không trúng chữ trên nút): nếu trúng chữ, TinyMCE của label được focus
    // và khi blur sẽ ghi đè state của module → Url vừa nhập bị xoá.
    const select = () => btn.click({ position: { x: 5, y: 5 } });
    await expect(async () => {
      await select();
      if ((await urlInput.inputValue()) !== url) {
        await urlInput.click();
        await urlInput.press('Control+A');
        await urlInput.pressSequentially(url);
        await panelTitle.click();
        await this.page.waitForTimeout(1_000);
      }
      await leave();
      await select();
      await expect(urlInput).toHaveValue(url, { timeout: 3_000 });
    }).toPass({ timeout: 60_000 });
    await leave();
  }

  // ---- ファイル マネージャ ----
  /** Mở ファイル マネージャ từ block 画像 trống (nút「参照」) */
  async openFileManager() {
    await this.frame.getByRole('button', { name: '参照', exact: true }).first().click();
    await expect(this.frame.locator('[data-qa="file-manager-container"]')).toBeVisible();
  }

  /** Thẻ 1 file trong ファイル マネージャ (div.FileManagerList_itemContent… chứa tên file) */
  fileItem(fileName: string): Locator {
    return this.frame.locator('[class*="FileManagerList_itemContent"]').filter({ hasText: fileName });
  }

  async upload(filePath: string) {
    const [chooser] = await Promise.all([
      this.page.waitForEvent('filechooser'),
      this.frame.locator('[data-qa="file-manager-btn-upload"]').click(),
    ]);
    await chooser.setFiles(filePath);
  }

  async importFromUrl(url: string) {
    await this.frame.locator('[data-qa="file-manager-btn-import"]').click();
    await this.frame.locator('.fsp-source-list__item[title="Link (URL)"]').click();
    await this.frame.locator('input.fsp-url-source__input').fill(url);
    await this.frame.locator('button.fsp-url-source__submit-button').click();
    await this.frame.locator('.fsp-button--primary').click(); // PROBE: bước xác nhận upload sau khi xem trước
  }

  /** Icon プレビュー (a[data-qa=card-preview-button]) mở tab mới */
  async previewImage(fileName: string) {
    const [popup] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.fileItem(fileName).first().locator('[data-qa="card-preview-button"]').click(),
    ]);
    return popup;
  }

  /** Icon 削除 (button[data-qa=card-delete-button]) + xác nhận */
  async deleteImage(fileName: string) {
    await this.fileItem(fileName).first().locator('[data-qa="card-delete-button"]').click();
    // Hộp「<tên file> を削除」: nút「Keep」/「削除」. Lọc theo text (icon thùng rác của card cũng có aria-label 削除)
    await this.frame.locator('button', { hasText: /^\s*削除\s*$/ }).click();
  }

  /** Nút「挿入」của thẻ file → ảnh vào block 画像, ファイル マネージャ đóng */
  async insertImage(fileName: string) {
    await this.fileItem(fileName).first().locator('[data-qa="card-insert-button"]').click();
    await expect(this.frame.locator('[data-qa="file-manager-container"]')).toBeHidden();
  }

  /** Nút「保存」của Bee → đóng thickbox, body được ghi vào #iframe_html_body */
  async saveAndClose() {
    await this.frame.getByRole('button', { name: '保存', exact: true }).click();
    await expect(this.page.locator('iframe[name^="TB_iframeContent"]')).toBeHidden({ timeout: 60_000 });
  }

  /** 「保存せずに閉じる」trên header thickbox */
  async closeWithoutSave() {
    await this.page.getByText('保存せずに閉じる').click();
  }
}
