import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 配信グループの新規登録 (`action=CreateGroup`).
 *
 * Only two fields are marked required — the name and the From address — and the background colour
 * arrives prefilled. The tenant caps groups at 50, so a spec that creates one owes the tenant a
 * deletion.
 */
export class GroupEditPage extends BasePage {
  readonly nameInput: Locator;
  readonly fromSelect: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = page.locator('input[name="gname"]');
    this.fromSelect = page.locator('select[name="gfromid"]');
    this.saveButton = page.locator('input[type=submit][value="登録"]');
  }

  async gotoCreate(): Promise<void> {
    await this.gotoAction('CreateGroup');
  }

  /**
   * Creates a group using the tenant's first configured From address.
   *
   * Which From address is used does not matter here — nothing in this spec sends — but the field
   * is required, and its options are tenant configuration rather than something to hardcode.
   */
  async create(name: string): Promise<void> {
    await this.nameInput.fill(name);

    const fromValues = await this.fromSelect
      .locator('option')
      .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value).filter(Boolean));
    const firstFrom = fromValues[0];
    if (!firstFrom) {
      throw new Error('配信グループの新規登録 offers no From address to pick.');
    }
    await this.fromSelect.selectOption(firstFrom);

    await this.saveButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
