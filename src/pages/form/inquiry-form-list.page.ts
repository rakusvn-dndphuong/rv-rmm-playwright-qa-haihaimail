import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * フォーム一覧 (`action=InquiryFormList`) — the inquiry forms of the tenant.
 *
 * This is the feature behind the manual suite's "registration form" case. The neighbouring
 * 顧客データベース > メールアドレス変更フォーム設定 is a different thing entirely: it lets an existing
 * customer change their own address and has no public page.
 */
export class InquiryFormListPage extends BasePage {
  readonly createLink: Locator;
  /** Rows carrying this badge are live and have a public URL. */
  readonly publishedBadge: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' });
    this.publishedBadge = page.getByText('公開', { exact: true });
  }

  async goto(): Promise<void> {
    await this.gotoAction('InquiryFormList');
  }

  /** The form name itself is the only link into a form — there is no per-row edit button. */
  formLink(name: string): Locator {
    return this.page.getByRole('link', { name, exact: true });
  }

  /**
   * Names of the forms listed, read from the links in the table.
   *
   * Trimmed, because the markup wraps each name across several indented lines and the raw text
   * carries all of it — comparing that against anything else silently never matches.
   */
  async formNames(): Promise<string[]> {
    const names = await this.main.locator('table a[href*="action=ViewInquiryForm"]').allTextContents();
    return names.map((name) => name.trim());
  }

  async openForm(name: string): Promise<void> {
    await this.formLink(name).click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
