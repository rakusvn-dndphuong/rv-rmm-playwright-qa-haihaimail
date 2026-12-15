import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** 起点 — what starts a customer's journey through the plan. */
export const STEP_MAIL_START_POINT = {
  onDeliveryListRegistration: '0',
  onChosenDate: '1',
} as const;

/**
 * ステップメールプランの新規登録 (`action=CreateStepMailPlan`).
 *
 * Two screens, not one: the form submits with 次へ to a confirmation that carries the real 登録.
 * A plan created this way lands in スタンバイ with no scenario, which is the only state it can be
 * in before someone writes one.
 */
export class StepMailPlanEditPage extends BasePage {
  readonly nameInput: Locator;
  readonly fromSelect: Locator;
  readonly nextButton: Locator;
  readonly registerButton: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = page.locator('input[name="spname"]');
    this.fromSelect = page.locator('select[name="spfromid"]');
    this.nextButton = page.locator('input[type=submit][value="次へ"]');
    this.registerButton = page.locator('input[value="登録"]').first();
  }

  async gotoCreate(): Promise<void> {
    await this.gotoAction('CreateStepMailPlan');
  }

  /** Creates a plan on the tenant's first configured From address, started by list registration. */
  async create(name: string): Promise<void> {
    await this.nameInput.fill(name);

    const fromValues = await this.fromSelect
      .locator('option')
      .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value).filter(Boolean));
    const firstFrom = fromValues[0];
    if (!firstFrom) {
      throw new Error('ステップメールプランの新規登録 offers no From address to pick.');
    }
    await this.fromSelect.selectOption(firstFrom);
    await this.page
      .locator(`input[name="start_point"][value="${STEP_MAIL_START_POINT.onDeliveryListRegistration}"]`)
      .check();

    await this.nextButton.click();
    await this.page.waitForLoadState('domcontentloaded');

    await this.registerButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
