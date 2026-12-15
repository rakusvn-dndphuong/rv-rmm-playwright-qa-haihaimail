import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** One row of 一括登録・削除の処理結果. */
export type CsvProcessingResult = {
  /** 処理状況 — 完了 once the queue has finished with the job. */
  status: string;
  /** 処理内容 — API imports are labelled 【API連携】, UI imports are not. */
  content: string;
  success: number;
  failure: number;
  total: number;
};

/**
 * レポート > 一括登録・削除の処理結果 (`action=CsvReportList`).
 *
 * The screen that makes bulk imports verifiable at all. Both the wizard and `custcsv/import`
 * return as soon as the file is accepted and leave the actual work to a queue, so "did it
 * register?" cannot be answered by the response — only here, or by the record eventually showing
 * up. Newest job first.
 */
export class CsvReportListPage extends BasePage {
  private readonly table: Locator;

  constructor(page: Page) {
    super(page);
    this.table = page.locator('table').filter({ has: page.getByRole('columnheader', { name: '処理状況' }) });
  }

  async goto(): Promise<void> {
    await this.gotoAction('CsvReportList');
  }

  /** Data rows, newest first. The header lives in its own row and is excluded. */
  row(index: number): Locator {
    return this.table
      .locator('tr')
      .filter({ has: this.page.locator('td') })
      .nth(index);
  }

  async resultAt(index: number): Promise<CsvProcessingResult> {
    const cells = await this.row(index).locator('td').allTextContents();
    const text = cells.map((cell) => cell.replace(/\s+/g, ' ').trim());

    return {
      status: text[3] ?? '',
      content: text[4] ?? '',
      success: Number(text[6] ?? ''),
      failure: Number(text[7] ?? ''),
      total: Number(text[10] ?? ''),
    };
  }

  /** The job at the top of the list. */
  async latestResult(): Promise<CsvProcessingResult> {
    return this.resultAt(0);
  }
}
