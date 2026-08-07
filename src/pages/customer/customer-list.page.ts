import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 顧客レコード一覧 — the customer record list (`action=CustHome`).
 */
export class CustomerListPage extends BasePage {
  readonly csvBulkLink: Locator;
  readonly csvExportLink: Locator;

  constructor(page: Page) {
    super(page);
    this.csvBulkLink = page.getByRole('link', { name: 'CSV一括登録・削除' }).first();
    this.csvExportLink = page.getByRole('link', { name: 'CSV出力' }).first();
  }

  async goto(): Promise<void> {
    await this.gotoAction('CustHome');
  }

  /** Matches a customer by the address shown in the list. */
  rowByEmail(email: string): Locator {
    return this.main.getByText(email, { exact: true });
  }
}
