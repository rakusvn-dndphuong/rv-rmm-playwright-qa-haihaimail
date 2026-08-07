import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * CSV出力 — the customer export wizard, two steps: 項目の選択 then 書き出し.
 *
 * Unlike the import wizard this one does **not** queue a job. Pressing 出力する streams the file
 * back as `application/csv`, so nothing ever appears on the 一括登録・削除の処理結果 report and a
 * test must catch a download event instead of polling a job list.
 */
export class CsvExportWizardPage extends BasePage {
  /** 書き出す項目 — the columns that will be exported. Order here is column order in the file. */
  readonly exportedFields: Locator;
  /** 書き出さない項目 — the pool of columns left out. */
  readonly excludedFields: Locator;
  readonly addFieldButton: Locator;
  readonly removeFieldButton: Locator;

  /** Note the FULL-WIDTH １ in this label; step 2 uses a half-width 1 in its own label. */
  readonly writeHeaderRowCheckbox: Locator;
  readonly outputUtf8Checkbox: Locator;
  readonly nextButton: Locator;

  readonly step2Heading: Locator;
  readonly exportButton: Locator;

  constructor(page: Page) {
    super(page);

    this.exportedFields = page.locator('#outputTarget');
    this.excludedFields = page.locator('#notTarget');
    this.addFieldButton = page.locator('a.AddOne');
    this.removeFieldButton = page.locator('a.RemoveOne');

    this.writeHeaderRowCheckbox = page.getByLabel('１行目に項目名を書き出す');
    this.outputUtf8Checkbox = page.getByLabel('日本語・英語以外を含む場合（UTF-8で書き出す）');
    this.nextButton = page.getByRole('button', { name: '次へ' });

    this.step2Heading = page.getByText('以下の内容をCSVファイルとして出力します。');
    this.exportButton = page.getByRole('button', { name: '出力する' });
  }

  /**
   * Enters the wizard from 顧客レコード一覧.
   *
   * The CSV出力 link carries the current record count as `custNum`, so we follow the link the
   * app rendered rather than inventing that number.
   */
  async gotoFromCustomerList(): Promise<void> {
    await this.gotoAction('CustHome');
    await this.page.getByRole('link', { name: 'CSV出力' }).first().click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /** Labels currently sitting in 書き出す項目, in export order. */
  async exportedFieldLabels(): Promise<string[]> {
    return this.exportedFields.locator('option').allTextContents();
  }

  async goToStep2(): Promise<void> {
    await this.clickThroughDialogs(this.nextButton);
  }

  /** Column header on step 2, useful for proving a field really is part of the export. */
  columnHeader(name: string): Locator {
    return this.page.getByRole('columnheader', { name });
  }
}
