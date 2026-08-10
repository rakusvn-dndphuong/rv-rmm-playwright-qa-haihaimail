import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 配信リストのコピー (`action=Copy2Group&gid=<gid>`) — copies customer records into this group
 * from another group or from a step-mail plan.
 *
 * Three steps: コピー元の選択 → 配信リストの確認 → コピー完了.
 */
export class DeliveryListCopyPage extends BasePage {
  readonly sourceIsGroupRadio: Locator;
  readonly sourceIsStepMailRadio: Locator;
  readonly sourceGroupSelect: Locator;
  readonly sourceStepMailSelect: Locator;
  /** すべてのステップで配信が完了した顧客レコードのみ抽出 */
  readonly completedOnlyCheckbox: Locator;
  readonly nextButton: Locator;

  /** Step 2: how many records the copy would bring over. */
  readonly copyableCount: Locator;
  /** Step 2: applies the copy. Records already in the destination are skipped. */
  readonly copyButton: Locator;

  constructor(page: Page) {
    super(page);
    this.sourceIsGroupRadio = page.locator('#select_target_1');
    this.sourceIsStepMailRadio = page.locator('#select_target_2');
    this.sourceGroupSelect = page.locator('select[name="target_gid"]');
    this.sourceStepMailSelect = page.locator('select[name="target_spid"]');
    this.completedOnlyCheckbox = page.locator('#is_complete_only');
    this.nextButton = page.getByRole('button', { name: '次へ' });
    this.copyableCount = page.getByText(/コピーできる顧客レコードが\d+件あります。/);
    this.copyButton = page.getByRole('button', { name: 'コピー' });
  }

  async goto(gid: number | string): Promise<void> {
    await this.gotoAction('Copy2Group', { gid });
  }

  /** How many records step 2 says it can bring over. */
  async copyableRecordCount(): Promise<number> {
    const text = await this.copyableCount.innerText();
    return Number(text.match(/(\d+)件/)?.[1] ?? NaN);
  }

  /** Applies the copy. Records already in the destination are skipped rather than duplicated. */
  async applyCopy(): Promise<void> {
    await this.clickThroughDialogs(this.copyButton);
  }

  /** Group names offered as a copy source. The destination group is never among them. */
  async sourceGroupOptions(): Promise<string[]> {
    return this.sourceGroupSelect.locator('option').allTextContents();
  }

  async chooseSourceGroup(name: string): Promise<void> {
    await this.sourceIsGroupRadio.check();
    await this.sourceGroupSelect.selectOption({ label: name });
  }

  async chooseSourceStepMailPlan(name: string): Promise<void> {
    await this.sourceIsStepMailRadio.check();
    await this.sourceStepMailSelect.selectOption({ label: name });
  }

  async goToConfirmation(): Promise<void> {
    await this.clickThroughDialogs(this.nextButton);
  }
}
