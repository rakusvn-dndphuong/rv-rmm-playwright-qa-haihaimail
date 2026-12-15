import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * Ａ/Ｂテスト一覧 — `action=ABTestList&gid=<gid>`.
 *
 * The table renders no `<thead>` while the list is empty, so column names cannot be asserted here.
 * [LiveDOM:action=ABTestList&gid=3, 2026-08-19]
 */
export class AbTestListPage extends BasePage {
  readonly emptyMessage: Locator;
  readonly createLink: Locator;

  constructor(page: Page) {
    super(page);
    this.emptyMessage = this.main.getByText('Ａ/Ｂテストはありません。');
    this.createLink = this.main.getByRole('link', { name: '＋新規作成' });
  }

  async goto(gid: number): Promise<void> {
    await this.gotoAction('ABTestList', { gid });
  }

  /** Rows of the list, excluding the header row the template adds only when non-empty. */
  rows(): Locator {
    return this.main.locator('table tr').filter({ has: this.page.locator('td') });
  }
}
