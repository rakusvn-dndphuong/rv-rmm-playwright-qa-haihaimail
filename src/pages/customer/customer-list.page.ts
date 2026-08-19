import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 顧客レコード一覧 — the customer record list (`action=CustHome`).
 */
export class CustomerListPage extends BasePage {
  readonly csvBulkLink: Locator;
  readonly csvExportLink: Locator;

  /** 簡易検索 free-text box. */
  readonly quickSearchBox: Locator;
  /**
   * The quick-search submitter is an anchor, while 詳細検索 submits with a button — both are
   * labelled 検索, so the role is what tells them apart.
   */
  readonly quickSearchSubmit: Locator;

  constructor(page: Page) {
    super(page);
    this.csvBulkLink = page.getByRole('link', { name: 'CSV一括登録・削除' }).first();
    this.csvExportLink = page.getByRole('link', { name: 'CSV出力' }).first();
    this.quickSearchBox = page.locator('input[name="keywords"]');
    this.quickSearchSubmit = page.getByRole('link', { name: '検索', exact: true });
  }

  async goto(): Promise<void> {
    await this.gotoAction('CustHome');
  }

  /**
   * Filters the list by free text.
   *
   * The search posts and lands on a bare `index.php`, so the resulting URL is not a re-entry
   * point — reloading it renders the login screen. Always come back through `goto()`.
   */
  async searchFor(text: string): Promise<void> {
    await this.goto();
    await this.quickSearchBox.fill(text);
    await this.quickSearchSubmit.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /** Matches a customer by the address shown in the list. */
  rowByEmail(email: string): Locator {
    return this.main.getByText(email, { exact: true });
  }
}
