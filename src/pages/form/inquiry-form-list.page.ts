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
  readonly deleteLink: Locator;
  /** Confirm button of the ThickBox raised by 削除. */
  readonly deleteDialogConfirm: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' });
    this.publishedBadge = page.getByText('公開', { exact: true });
    this.deleteLink = page.getByRole('link', { name: '削除' }).first();
    this.deleteDialogConfirm = page.locator('#hmThickBoxBtnDeleteInquiryFormId');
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

  rowFor(name: string): Locator {
    return this.main.locator('tr').filter({ hasText: name });
  }

  /**
   * The id the rest of the app addresses this form by, read from its link.
   *
   * Needed because every editing screen is reached as `action=…&inquiry_form_id=<id>` and the id
   * is assigned by the server at creation time.
   */
  async formId(name: string): Promise<string> {
    const href = await this.rowFor(name).locator('a[href*="inquiry_form_id="]').first().getAttribute('href');
    const id = href?.match(/inquiry_form_id=(\d+)/)?.[1];
    if (!id) {
      throw new Error(`フォーム一覧 has no row for ${name}`);
    }
    return id;
  }

  /** 状態 of a row: 公開 or 非公開. */
  async statusOf(name: string): Promise<string> {
    return (await this.rowFor(name).locator('span[class*="fw-status"]').innerText()).trim();
  }

  /**
   * 表示数 and 回答数 as the list shows them.
   *
   * Read here rather than off the 回答一覧 tab because the columns are addressable — the tab
   * renders the same two numbers as loose text. Cell order is checkbox, ID, name, 状態, 表示数,
   * 回答数, 最終回答日時.
   */
  async countsFor(name: string): Promise<{ views: number; answers: number }> {
    const cells = this.rowFor(name).locator('td');
    return {
      views: Number((await cells.nth(4).innerText()).trim()),
      answers: Number((await cells.nth(5).innerText()).trim()),
    };
  }

  /**
   * Ticks a form and deletes it.
   *
   * The 削除 link raises a ThickBox rather than a JS confirm, so no dialog handler helps here —
   * the confirmation is an ordinary button in the page. Deleting a form takes its answers with
   * it, which the dialog says outright.
   */
  async deleteForm(formId: string): Promise<void> {
    await this.goto();
    await this.page.locator(`input[name="inquiry_form_id[]"][value="${formId}"]`).check();
    await this.deleteLink.click();
    await this.deleteDialogConfirm.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
