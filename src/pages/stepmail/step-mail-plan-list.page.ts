import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * ステップメールプラン一覧 (`action=StepMailHome`).
 *
 * The tenant caps plans at 100. Same table shape as 配信グループ一覧 with two extra columns:
 * ステップ数, and 配信状態 — which is the plan's own on/off, スタンバイ until someone presses
 * 「オンにする」.
 */
export class StepMailPlanListPage extends BasePage {
  readonly createLink: Locator;
  readonly deleteLink: Locator;
  /** Confirm button of the ThickBox raised by 削除; the id sits on the button. */
  readonly deleteDialogConfirm: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' });
    this.deleteLink = page.getByRole('link', { name: '削除' }).first();
    this.deleteDialogConfirm = page.locator('#hmThickBoxBtnDeleteStepPlanId');
  }

  async goto(): Promise<void> {
    await this.gotoAction('StepMailHome');
  }

  rowFor(name: string): Locator {
    return this.main.locator('tr').filter({ hasText: name });
  }

  async planId(name: string): Promise<string> {
    const value = await this.rowFor(name).locator('input[name="spid[]"]').first().getAttribute('value');
    if (!value) {
      throw new Error(`ステップメールプラン一覧 has no row for ${name}`);
    }
    return value;
  }

  async names(): Promise<string[]> {
    const names = await this.main.locator('table a[href*="action=ViewStepMailPlan"]').allTextContents();
    return names.map((name) => name.trim());
  }

  /**
   * Cell order: checkbox, ID, name, 配信可能, 配信停止, 配信禁止, 配信レコード数, ステップ数, 配信状態.
   *
   * Navigates first, for the reason every other list in this repo does: callers arrive here from
   * some other screen and reading the row off that one finds nothing.
   */
  async rowValues(name: string): Promise<{ records: number; steps: number; state: string }> {
    await this.goto();
    const cells = this.rowFor(name).locator('td');
    return {
      records: Number((await cells.nth(6).innerText()).trim()),
      steps: Number((await cells.nth(7).innerText()).trim()),
      state: (await cells.nth(8).innerText()).trim(),
    };
  }

  /**
   * Whether the list still carries this plan.
   *
   * Waits for the table to have rows before answering, so a page read a moment too early cannot be
   * mistaken for "already deleted" — a mistake that leaves the thing undeleted and says nothing.
   */
  async exists(spid: string): Promise<boolean> {
    await this.goto();
    await this.page
      .locator('input[name="spid[]"]')
      .first()
      .waitFor({ state: 'attached', timeout: 10_000 })
      .catch(() => undefined);

    return (await this.page.locator(`input[name="spid[]"][value="${spid}"]`).count()) > 0;
  }

  async deletePlan(spid: string): Promise<void> {
    await this.goto();
    await this.page.locator(`input[name="spid[]"][value="${spid}"]`).check();
    await this.deleteLink.click();
    await this.deleteDialogConfirm.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
