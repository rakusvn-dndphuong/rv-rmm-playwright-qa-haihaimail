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
  /**
   * A group holding a sent mail with a live attachment raises an extra step first, asking what to
   * do with the download URL. Its confirm button is a different one, and the usual one stays
   * hidden — a teardown that waits for the usual one waits forever.
   * [LiveDOM:action=GroupHome delete dialog, 2026-08-19]
   */
  readonly attachmentDisposalNext: Locator;
  readonly disableAllDownloadUrls: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' });
    this.deleteLink = page.getByRole('link', { name: '削除' }).first();
    this.deleteDialogConfirm = page.locator('#hmThickBoxBtnDeleteGroupMailId');
    this.attachmentDisposalNext = page.locator('#hmThickBoxBtnSelectNextId');
    this.disableAllDownloadUrls = page.locator('input[name="is_disable_dl_url"][value="1"]');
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

    // Filtered on :visible before first(), not after. Both buttons exist in the markup either way,
    // and #hmThickBoxBtnSelectNextId comes first in the DOM — so `.or(…).first()` picks the hidden
    // one and waits for it forever, which is how twelve groups survived a teardown.
    await this.page
      .locator('#hmThickBoxBtnSelectNextId:visible, #hmThickBoxBtnDeleteGroupMailId:visible')
      .first()
      .waitFor({ state: 'visible' });

    // 「すべて無効にする」 every time. Leaving a download URL live would hand out a file for 30 days
    // after the group it belonged to is gone, and the choice cannot be revisited.
    if (await this.attachmentDisposalNext.isVisible()) {
      await this.disableAllDownloadUrls.check();
      await this.attachmentDisposalNext.click();
      await this.deleteDialogConfirm.waitFor({ state: 'visible' });
    }

    await this.deleteDialogConfirm.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
