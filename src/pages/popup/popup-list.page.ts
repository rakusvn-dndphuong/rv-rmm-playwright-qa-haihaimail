import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * ポップアップ一覧 (`action=PopupList`).
 *
 * Same shape as フォーム一覧 — a checkbox per row, one 削除 that raises a ThickBox, and counters
 * in the table. Popups only ever appear on a page carrying the tenant's 共通タグ, so nothing in
 * this list is visible to a visitor until that tag is installed somewhere.
 */
export class PopupListPage extends BasePage {
  readonly createLink: Locator;
  readonly deleteLink: Locator;
  /** Confirm button of the ThickBox raised by 削除; the id sits on the button itself. */
  readonly deleteDialogConfirm: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' });
    this.deleteLink = page.getByRole('link', { name: '削除' }).first();
    this.deleteDialogConfirm = page.locator('#hmThickBoxBtnDeletePopupId');
  }

  async goto(): Promise<void> {
    await this.gotoAction('PopupList');
  }

  rowFor(name: string): Locator {
    return this.main.locator('tr').filter({ hasText: name });
  }

  async popupId(name: string): Promise<string> {
    const value = await this.rowFor(name).locator('input[name="popup_id[]"]').first().getAttribute('value');
    if (!value) {
      throw new Error(`ポップアップ一覧 has no row for ${name}`);
    }
    return value;
  }

  async names(): Promise<string[]> {
    const names = await this.main.locator('table a[href*="action=ViewPopup"]').allTextContents();
    return names.map((name) => name.trim());
  }

  /**
   * Cell order: checkbox, ID, name, 状態, 表示する内容, Webページ表示数, ポップアップ表示数,
   * リアクション数.
   *
   * Navigates first. Callers reach for this after doing something on another screen — publishing,
   * or watching a visitor click — and reading the row off whatever page is open finds nothing.
   */
  async rowValues(name: string): Promise<{ status: string; content: string; reactions: number }> {
    await this.goto();
    const cells = this.rowFor(name).locator('td');
    return {
      status: (await cells.nth(3).innerText()).trim(),
      content: (await cells.nth(4).innerText()).trim(),
      reactions: Number((await cells.nth(7).innerText()).trim()),
    };
  }

  /**
   * Whether the list still carries this popup.
   *
   * Waits for the table to have rows before answering. ポップアップ一覧 hands back an empty read
   * often enough to matter, and a caller that treats "not found" as "already deleted" turns one
   * such read into a popup nobody deletes — which is how one survived a green run.
   */
  async exists(popupId: string): Promise<boolean> {
    await this.goto();
    await this.page
      .locator('input[name="popup_id[]"]')
      .first()
      .waitFor({ state: 'attached', timeout: 10_000 })
      .catch(() => undefined);

    return (await this.page.locator(`input[name="popup_id[]"][value="${popupId}"]`).count()) > 0;
  }

  async deletePopup(popupId: string): Promise<void> {
    await this.goto();
    await this.page.locator(`input[name="popup_id[]"][value="${popupId}"]`).check();
    await this.deleteLink.click();
    await this.deleteDialogConfirm.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
