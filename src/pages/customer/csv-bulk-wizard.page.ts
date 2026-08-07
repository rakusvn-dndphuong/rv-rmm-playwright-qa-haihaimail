import type { Dialog, Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * CSV一括登録・削除 — the bulk register / delete wizard, entered at `action=SelectCustCsvType`.
 *
 * The two branches differ in shape, so they are modelled separately below:
 *
 *   register: type -> upload -> map columns -> confirm -> done
 *   delete:   type -> upload -> confirm -> done
 *
 * Every step posts, which is why there is no way to jump straight to a later screen — the
 * wizard has to be walked from the start.
 */
export class CsvBulkWizardPage extends BasePage {
  readonly bulkRegisterOption: Locator;
  readonly bulkDeleteOption: Locator;
  readonly nextButton: Locator;

  readonly fileInput: Locator;

  /** Register branch: skip the header row of the uploaded file. */
  readonly skipHeaderCheckbox: Locator;
  readonly overwriteCheckbox: Locator;
  /**
   * 配信グループに登録する — ticked by default on the confirm step. Leave it ticked without also
   * picking a group and the server rejects the submit with 「グループを選択してください。」.
   */
  readonly groupRegistrationCheckbox: Locator;
  readonly registerButton: Locator;

  /**
   * Delete branch: same idea as skipHeaderCheckbox, but this screen ships no `<label for>`,
   * so the field name is the only stable handle available.
   */
  readonly deleteSkipHeaderCheckbox: Locator;
  readonly deleteButton: Locator;

  constructor(page: Page) {
    super(page);

    this.bulkRegisterOption = page.getByLabel('一括登録');
    this.bulkDeleteOption = page.getByLabel('一括削除');
    this.nextButton = page.getByRole('button', { name: '次へ' });

    this.fileInput = page.locator('#csvfile');

    this.skipHeaderCheckbox = page.getByLabel('１行目を読み込まない');
    this.overwriteCheckbox = page.locator('input[name="isOverWrite"]');
    this.groupRegistrationCheckbox = page.locator('input[name="isMultiGroupSelect"]');
    this.registerButton = page.getByRole('button', { name: '一括登録' });

    this.deleteSkipHeaderCheckbox = page.locator('input[name="isSkipFirstRow"]');
    this.deleteButton = page.getByRole('button', { name: '一括削除' });
  }

  async goto(): Promise<void> {
    await this.gotoAction('SelectCustCsvType');
  }

  async chooseBulkRegister(): Promise<void> {
    await this.bulkRegisterOption.check();
    await this.nextButton.click();
  }

  async chooseBulkDelete(): Promise<void> {
    await this.bulkDeleteOption.check();
    await this.nextButton.click();
  }

  async uploadFile(filePath: string): Promise<void> {
    await this.fileInput.setInputFiles(filePath);
    await this.nextButton.click();
  }

  /** Dropdown that maps CSV column `index` onto a database field. */
  columnSelect(index: number): Locator {
    return this.page.locator(`select[name="csvcol_${index}"]`);
  }

  async mapColumn(index: number, databaseField: string): Promise<void> {
    await this.columnSelect(index).selectOption({ label: databaseField });
  }

  /**
   * Clicks a wizard button that submits through `buttonDeSubmit()` and accepts every dialog it
   * raises.
   *
   * Two dialogs come up, and both have to be accepted:
   *
   *   1. the JS confirm in the onclick handler (「…を実行します。よろしいですか？」)
   *   2. the beforeunload prompt, because `buttonDeSubmit` only calls `setShowAlertLeavePage(false)`
   *      when its fifth argument is passed, and these buttons do not pass it
   *
   * Playwright dismisses any dialog nobody handles. Handling only the first one leaves the
   * second dismissed, which cancels the navigation — the click appears to work, the page stays
   * put, and no job is ever queued. That failure looks nothing like its cause, so keep the
   * listener attached across the whole submit.
   */
  private async submitThroughDialogs(button: Locator): Promise<void> {
    const acceptDialog = (dialog: Dialog): void => void dialog.accept();

    this.page.on('dialog', acceptDialog);
    try {
      await button.click();
      await this.page.waitForLoadState('domcontentloaded');
    } finally {
      this.page.off('dialog', acceptDialog);
    }
  }

  async submitRegister(): Promise<void> {
    await this.submitThroughDialogs(this.registerButton);
  }

  async submitDelete(): Promise<void> {
    await this.submitThroughDialogs(this.deleteButton);
  }
}
