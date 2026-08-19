import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** Delivery groups of this tenant, read from 配信グループ一覧. */
export const DELIVERY_GROUP = {
  importantFunctionTest1: { gid: 1, name: '重要機能テストグループ１' },
  deliveryListCopySource: { gid: 2, name: '配信リストコピー用グループ' },
  abTest: { gid: 3, name: '【A/Bテスト】重要機能テストグループ１' },
  marketingAutomation: { gid: 4, name: '【MA用】重要機能テストグループ１' },
} as const;

/**
 * 配信グループ一覧 (`action=GroupHome`).
 */
export class GroupListPage extends BasePage {
  readonly createLink: Locator;
  readonly deleteLink: Locator;
  /** Confirm button of the ThickBox raised by 削除; it lists where the group is still referenced. */
  readonly deleteDialogConfirm: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' });
    this.deleteLink = page.getByRole('link', { name: '削除' }).first();
    this.deleteDialogConfirm = page.locator('#hmThickBoxBtnDeleteGroupMailId');
  }

  async goto(): Promise<void> {
    await this.gotoAction('GroupHome');
  }

  groupLink(name: string): Locator {
    return this.main.getByRole('link', { name, exact: true });
  }

  /**
   * Row for a group, useful for reading its record counts.
   *
   * Matched on the name link rather than on row text: three of this tenant's four groups carry
   * 重要機能テストグループ１ as a suffix, so a text filter returns all three and the cells read
   * below then come from whichever landed first.
   */
  groupRow(name: string): Locator {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('link', { name, exact: true }) });
  }

  async groupId(name: string): Promise<string> {
    const href = await this.groupRow(name).locator('a[href*="gid="]').first().getAttribute('href');
    const gid = href?.match(/gid=(\d+)/)?.[1];
    if (!gid) {
      throw new Error(`配信グループ一覧 has no row for ${name}`);
    }
    return gid;
  }

  /**
   * The per-status record counts the list keeps per group.
   *
   * Cell order: checkbox, ID, name, 配信可能, 配信停止, 配信禁止, 配信レコード数, 配信回数. These are
   * the numbers module 5 is really about — a status change is only real if they move.
   *
   * Navigates first, on purpose. Callers reach for this right after changing a status on another
   * screen, and reading the counts off whatever page happens to be open finds no row at all.
   */
  async recordCounts(name: string): Promise<{ deliverable: number; stopped: number; banned: number; total: number }> {
    await this.goto();
    const cells = this.groupRow(name).locator('td');
    return {
      deliverable: Number((await cells.nth(3).innerText()).trim()),
      stopped: Number((await cells.nth(4).innerText()).trim()),
      banned: Number((await cells.nth(5).innerText()).trim()),
      total: Number((await cells.nth(6).innerText()).trim()),
    };
  }

  async deleteGroup(gid: string): Promise<void> {
    await this.goto();
    await this.page.locator(`input[name="gid[]"][value="${gid}"]`).check();
    await this.deleteLink.click();
    await this.deleteDialogConfirm.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
