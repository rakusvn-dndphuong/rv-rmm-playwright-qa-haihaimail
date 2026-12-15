import type { Page } from '@playwright/test';

import { CuruBasePage } from './curumeru-base.page';

/** Prefix of every reader item the E2E suite creates; only items with it may be deleted. */
export const E2E_PREFIX_ITEM = 'e2e_';

/** 入力タイプ values of 読者データベース項目設定 › 項目の新規登録. */
export const ITEM_TYPE = {
  text: '1',
  textarea: '3',
  integer: '4',
  decimal: '10',
  select: '5',
  multiSelect: '6',
  radio: '7',
  checkbox: '8',
  date: '9',
} as const;
export type ItemType = keyof typeof ITEM_TYPE;

/** A table cell holding exactly `name`. */
const cellNamed = (name: string): RegExp => new RegExp(String.raw`^\s*${name}\s*$`);

/**
 * 各種設定 › 読者データベース項目設定. Adds and removes the tenant's own reader items, which change what
 * 差し込みコード are offered. The tenant holds 8 standard items (up to 50), so a test that adds some must
 * remove them again (see the `readerItems` fixture); {@link deleteByNames} refuses anything not `e2e_`.
 */
export class CuruCustPropertyPage extends CuruBasePage {
  constructor(page: Page) {
    super(page);
  }

  private rowOf(name: string) {
    return this.page.locator('tr:not(:has(tr))', { has: this.page.locator('td', { hasText: cellNamed(name) }) }).first();
  }

  /** 項目の新規登録. Select-type items need their choices in `options`. */
  async create(input: { name: string; type: ItemType; options?: string[] }): Promise<void> {
    if (!input.name.startsWith(E2E_PREFIX_ITEM)) {
      throw new Error(`Refusing to create the item "${input.name}": E2E items must start with ${E2E_PREFIX_ITEM}.`);
    }
    await this.gotoAction('CreateCustProperty');
    await this.page.locator('input[name="propname"]').fill(input.name);
    await this.page.locator('#input_type').selectOption(ITEM_TYPE[input.type]);
    if (input.options) {
      await this.page.locator('#options').fill(input.options.join('\n'));
    }
    await this.actThroughDialogs(() => this.page.locator('input[type="submit"][value="登録"]').click());
  }

  /** The item's ID (cpropid, also the number in its 差し込みコード ##__prop_<id>__##), or null. */
  async idByName(name: string): Promise<number | null> {
    await this.gotoAction('ViewCustProperty');
    const row = this.rowOf(name);
    if ((await row.count()) === 0) {
      return null;
    }
    return Number(await row.locator('input[name="cpropid[]"]').getAttribute('value'));
  }

  /** Names of every item whose name starts with `e2e_`. */
  async e2eItemNames(): Promise<string[]> {
    await this.gotoAction('ViewCustProperty');
    const names = await this.page.locator('tr:not(:has(tr)):has(input[name="cpropid[]"]) td:nth-child(4)').allInnerTexts();
    return names.map((name) => name.trim()).filter((name) => name.startsWith(E2E_PREFIX_ITEM));
  }

  /** Deletes every item named in `names`; refuses a name that is not `e2e_`. */
  async deleteByNames(names: string[]): Promise<void> {
    for (const name of names) {
      if (!name.startsWith(E2E_PREFIX_ITEM)) {
        throw new Error(`Refusing to delete the item "${name}": only ${E2E_PREFIX_ITEM} items may be removed.`);
      }
    }
    await this.gotoAction('ViewCustProperty');
    let selected = 0;
    for (const name of names) {
      const row = this.rowOf(name);
      if ((await row.count()) > 0) {
        await row.locator('input[name="cpropid[]"]').check();
        selected += 1;
      }
    }
    if (selected === 0) {
      return;
    }
    await this.actThroughDialogs(() => this.page.getByText('チェックをつけた項目を削除').first().click());
  }
}
