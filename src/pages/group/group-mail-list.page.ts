import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * The three mail lists of a delivery group, reachable as tabs:
 *
 *   配信メール一覧      action=GroupMailList
 *   一時保存メール      action=TempGroupMailList
 *   承認待ちメール一覧  action=ApprovalWaitGroupMailList
 */
export class GroupMailListPage extends BasePage {
  readonly createMailLink: Locator;
  readonly sentTab: Locator;
  readonly draftTab: Locator;
  readonly approvalTab: Locator;
  /**
   * 選択したメールを 削除 — rendered above and below the table.
   *
   * Matched by its handler rather than by name: the visible text carries a material-icons glyph, so
   * `getByRole('link', { name: '削除', exact: true })` finds nothing at all.
   */
  readonly deleteSelectedLink: Locator;
  /** Confirmation button inside the 「メールの削除」 ThickBox. */
  readonly deleteConfirmButton: Locator;

  constructor(page: Page) {
    super(page);
    this.createMailLink = page.getByRole('link', { name: 'メールの新規作成' });
    this.sentTab = page.getByRole('link', { name: '配信メール一覧' });
    this.draftTab = page.getByRole('link', { name: '一時保存メール' });
    this.approvalTab = page.getByRole('link', { name: '承認待ちメール一覧' });
    this.deleteSelectedLink = page.locator('a[onclick^="openDeleteMailListDialog"]').first();
    this.deleteConfirmButton = page.locator('#hmThickBoxBtnDeleteMailSubmit');
  }

  async gotoSent(gid: number): Promise<void> {
    await this.gotoAction('GroupMailList', { gid });
  }

  async gotoDrafts(gid: number): Promise<void> {
    await this.gotoAction('TempGroupMailList', { gid });
  }

  /** Row of a mail identified by its subject. */
  rowBySubject(subject: string): Locator {
    return this.page.getByRole('row').filter({ hasText: subject });
  }

  /**
   * Selection checkbox of a mail row.
   *
   * Every row reuses `id="fSelected[]"`, which is invalid HTML and never unique — selection has to
   * go by the mail id carried in the value.
   */
  selectCheckbox(mailId: string): Locator {
    return this.page.locator(`input[name="mid[]"][value="${mailId}"]`);
  }

  /** Mail ids currently listed, read from the selection checkboxes. */
  async listedMailIds(): Promise<string[]> {
    return this.page
      .locator('input[name="mid[]"]')
      .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
  }

  /**
   * Selects the given mails and deletes them, confirming the ThickBox.
   *
   * Only ever pass ids the caller created. The four drafts already on this tenant belong to manual
   * testing and deleting them would destroy someone's work in progress.
   */
  async deleteMails(mailIds: string[]): Promise<void> {
    for (const id of mailIds) {
      await this.selectCheckbox(id).check();
    }

    await this.deleteSelectedLink.click();
    await this.deleteConfirmButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /** Subject cell text of every listed row. */
  async listedSubjects(): Promise<string[]> {
    const rows = await this.page.getByRole('row').all();
    const subjects: string[] = [];
    for (const row of rows) {
      subjects.push((await row.innerText()).replace(/\s+/g, ' ').trim());
    }
    return subjects;
  }
}
