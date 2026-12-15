import type { Page } from '@playwright/test';

import { CuruBasePage } from './curumeru-base.page';

/** What to put into one reader item on 読者情報の編集. */
export type ItemValue =
  | { kind: 'text'; value: string }
  | { kind: 'select'; value: string }
  | { kind: 'multiSelect'; values: string[] }
  | { kind: 'radio'; value: string }
  | { kind: 'checkbox'; values: string[] }
  | { kind: 'date'; year: number; month: number; day: number };

/** 読者データベース › 読者情報の編集. Only fills reader items; the rest of the record is left as it is. */
export class CuruCustomerPage extends CuruBasePage {
  constructor(page: Page) {
    super(page);
  }

  /** Sets the reader item `propid` of reader `cid` and presses 変更. */
  async setItems(cid: number, items: Record<number, ItemValue>): Promise<void> {
    await this.gotoAction('EditCustomer', { cid });
    for (const [id, item] of Object.entries(items)) {
      const field = (suffix = ''): string => `[name="propval_${id}${suffix}"]`;
      switch (item.kind) {
        case 'text':
          await this.page.locator(`input${field()}, textarea${field()}`).fill(item.value);
          break;
        case 'select':
          await this.page.locator(`select${field('[]')}`).selectOption(item.value);
          break;
        case 'multiSelect':
          await this.page.locator(`select${field('[]')}`).selectOption(item.values);
          break;
        case 'radio':
          await this.page.locator(`input[type="radio"]${field('[]')}[value="${item.value}"]`).check();
          break;
        case 'checkbox':
          for (const value of item.values) {
            await this.page.locator(`input[type="checkbox"]${field('[]')}[value="${value}"]`).check();
          }
          break;
        case 'date':
          await this.page.locator(`input${field('_y')}`).fill(String(item.year));
          await this.page.locator(`select${field('_m')}`).selectOption(String(item.month));
          await this.page.locator(`select${field('_d')}`).selectOption(String(item.day));
          break;
      }
    }
    await this.actThroughDialogs(() => this.page.locator('input[type="submit"][value="変更"]').click());
  }
}
