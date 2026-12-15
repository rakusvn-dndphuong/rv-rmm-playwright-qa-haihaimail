import type { Locator, Page } from '@playwright/test';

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

  /**
   * The same wizard entered from a delivery group's 配信リストの登録・除外.
   *
   * It skips the type-picking step — the group and the operation are both in the URL — and has no
   * group checkbox on the confirm step, because the group is already decided.
   */
  async gotoGroupImport(gid: string): Promise<void> {
    await this.gotoAction('UploadGroupCustCsv', { gid, importType: 0 });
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
   * Advances from 読込項目の設定 to 読込データの確認.
   *
   * On the group branch this 次へ is an `<input type="button">` going through `buttonDeSubmit`,
   * so it raises the same dialog pair as the final submit. Clicking it plainly leaves the wizard
   * standing on step 2 with no error, and the import silently never happens.
   */
  async confirmColumnMapping(): Promise<void> {
    await this.clickThroughDialogs(this.nextButton);
  }

  /** Confirms the import. Raises 「一括登録を実行します。よろしいですか？」 plus a beforeunload prompt. */
  async submitRegister(): Promise<void> {
    await this.clickThroughDialogs(this.registerButton);
  }

  /** Confirms the deletion. Same dialog pair as submitRegister. */
  async submitDelete(): Promise<void> {
    await this.clickThroughDialogs(this.deleteButton);
  }
}
