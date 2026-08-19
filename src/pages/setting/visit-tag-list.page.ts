import type { FrameLocator, Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * タグ設定 > 来訪タグ (`action=PageviewTagList`) — the tags MA counts web visits against.
 *
 * Capped at 15 per tenant. Registering and renaming happen in a ThickBox whose body is an iframe
 * (`action=RegistPageviewTag`), the same shape the group mail format picker uses; deleting is a
 * plain JS confirm, so it goes through `clickThroughDialogs` instead.
 */
export class VisitTagListPage extends BasePage {
  readonly createLink: Locator;
  readonly deleteLink: Locator;
  readonly modal: FrameLocator;
  readonly modalName: Locator;
  /**
   * The modal's save. An anchor with no href that calls `submitRegistPageviewTag()`, so it is
   * neither a submit nor — without an href — a link as far as roles are concerned. Text is the
   * only handle it offers.
   */
  readonly modalSave: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' }).first();
    this.deleteLink = page.getByRole('link', { name: '削除' }).first();
    this.modal = page.frameLocator('iframe#modal');
    this.modalName = this.modal.locator('input[name="tag_name"]');
    this.modalSave = this.modal.getByText('登録', { exact: true });
  }

  async goto(): Promise<void> {
    await this.gotoAction('PageviewTagList');
  }

  rowFor(name: string): Locator {
    return this.main.locator('tr').filter({ hasText: name });
  }

  async tagNames(): Promise<string[]> {
    const rows = await this.main
      .locator('tr')
      .filter({ has: this.page.locator('input[name="tagid[]"]') })
      .all();
    return Promise.all(rows.map(async (row) => (await row.locator('td').nth(3).innerText()).trim()));
  }

  async tagId(name: string): Promise<string> {
    const value = await this.rowFor(name).locator('input[name="tagid[]"]').first().getAttribute('value');
    if (!value) {
      throw new Error(`来訪タグ has no row for ${name}`);
    }
    return value;
  }

  /** Cell order: checkbox, ID, 編集, タグ名, 来訪回数. */
  async visitCount(name: string): Promise<number> {
    await this.goto();
    return Number((await this.rowFor(name).locator('td').nth(4).innerText()).trim());
  }

  async createTag(name: string): Promise<void> {
    await this.goto();
    await this.createLink.click();
    await this.modalName.fill(name);
    await this.modalSave.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /** 削除 raises a JS confirm rather than a ThickBox, unlike every other list in this app. */
  async deleteTag(tagId: string): Promise<void> {
    await this.goto();
    await this.page.locator(`input[name="tagid[]"][value="${tagId}"]`).check();
    await this.clickThroughDialogs(this.deleteLink);
  }

  async exists(tagId: string): Promise<boolean> {
    await this.goto();
    await this.page
      .locator('input[name="tagid[]"]')
      .first()
      .waitFor({ state: 'attached', timeout: 10_000 })
      .catch(() => undefined);

    return (await this.page.locator(`input[name="tagid[]"][value="${tagId}"]`).count()) > 0;
  }
}
