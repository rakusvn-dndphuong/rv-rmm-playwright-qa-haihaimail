import type { FrameLocator, Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 顧客ステータス設定一覧 (`action=CustStatusList&gid=<gid>`), reached from 配信グループ管理.
 *
 * Capped at 10 per group. Registering happens in a ThickBox whose body is `iframe#modal`, the same
 * shape 来訪タグ uses; deleting is a JS confirm, so it goes through `clickThroughDialogs`.
 * [LiveDOM:action=CustStatusList&gid=4, 2026-08-19]
 */
export class CustomerStatusListPage extends BasePage {
  readonly createLink: Locator;
  readonly deleteLink: Locator;
  readonly modal: FrameLocator;
  readonly modalName: Locator;
  /** 初期値に設定する. */
  readonly modalIsDefault: Locator;
  readonly modalSave: Locator;
  /** The delete modal's own 削除, an input rather than the list's link. */
  readonly deleteModalConfirm: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' }).first();
    this.deleteLink = this.main.getByRole('link', { name: '削除' }).first();
    this.modal = page.frameLocator('iframe#modal');
    this.modalName = this.modal.locator('input[name="cust_status_name"]');
    this.modalIsDefault = this.modal.locator('input[name="is_default"]');
    this.modalSave = this.modal.getByText('登録', { exact: true });
    this.deleteModalConfirm = page.locator('input[value="削除"]');
  }

  async goto(gid: number): Promise<void> {
    await this.gotoAction('CustStatusList', { gid });
  }

  rowFor(name: string): Locator {
    return this.main.locator('tr').filter({ hasText: name });
  }

  async statusId(name: string): Promise<string> {
    const value = await this.rowFor(name).locator('input[name="custStatusId[]"]').first().getAttribute('value');
    if (!value) {
      throw new Error(`顧客ステータス設定一覧 has no row for ${name}`);
    }
    return value;
  }

  /** The 「現在の顧客ステータス数：N個（最大10個まで）」 line the screen prints above the table. */
  async countLine(): Promise<string> {
    return (await this.main.innerText()).replace(/\s+/g, ' ');
  }

  async createStatus(gid: number, name: string): Promise<void> {
    await this.goto(gid);
    await this.createLink.click();
    await this.modalName.fill(name);
    await this.modalSave.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async deleteStatus(gid: number, statusId: string): Promise<void> {
    await this.goto(gid);
    await this.page.locator(`input[name="custStatusId[]"][value="${statusId}"]`).check();
    await this.deleteLink.click();
    // The list's 削除 is a link that opens a modal; the modal's own 削除 is an input, which is what
    // tells the two apart. This is not a JS confirm, so clickThroughDialogs would never see it.
    await this.deleteModalConfirm.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async exists(gid: number, statusId: string): Promise<boolean> {
    await this.goto(gid);
    return (await this.page.locator(`input[name="custStatusId[]"][value="${statusId}"]`).count()) > 0;
  }
}
