import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * 配信状態 values, as the app names them in the bulk-change dropdown.
 *
 * The option values are action names rather than codes, which is why they read like verbs.
 */
export const DELIVERY_STATUS = {
  deliverable: { action: 'ToValidRelStatusGroupCustomer', label: '配信可能' },
  stopped: { action: 'ToCancelRelStatusGroupCustomer', label: '配信停止' },
  banned: { action: 'ToBanRelStatusGroupCustomer', label: '配信禁止' },
} as const;

/**
 * 顧客レコード一覧（配信リスト） (`action=GroupCustList&gid=<id>`).
 *
 * 配信状態 lives on the membership, not on the customer record: the same address can be 配信可能 in
 * one group and 配信停止 in another. That is why 配信状態の同期設定 exists at all, and why this
 * screen carries its own status column and its own bulk-change control.
 *
 * The controls are duplicated above and below the table, so every locator here takes the first.
 * There is also a 配信状態 filter dropdown next to them; it is not modelled, because it posts on
 * change with no dependable moment to wait for — read the status off the row instead.
 */
export class GroupCustomerListPage extends BasePage {
  readonly statusAction: Locator;
  readonly changeButton: Locator;
  readonly rowCheckboxes: Locator;

  constructor(page: Page) {
    super(page);
    this.statusAction = page.locator('select[name="action"]').first();
    this.changeButton = page.locator('input[value="変更"]').first();
    this.rowCheckboxes = page.locator('input[name="cid[]"]');
  }

  /**
   * `rel_status=-1` is すべて, and it is passed every time on purpose.
   *
   * The 配信状態 filter is remembered in the session rather than per group, so a list left
   * filtered anywhere in the tenant comes back filtered here — and an empty table renders without
   * the bulk-change controls, which fails as a missing dropdown rather than as a missing row.
   */
  async goto(gid: string): Promise<void> {
    await this.gotoAction('GroupCustList', { gid, rel_status: -1 });
  }

  rowByEmail(email: string): Locator {
    return this.main.locator('tr').filter({ hasText: email });
  }

  /**
   * Ticks every listed record and moves it to `status`.
   *
   * The change goes through the app's `selectDeSubmit` helper, which raises a confirm and leaves a
   * beforeunload prompt behind it — the same pair the CSV wizard needs handled, and dismissing
   * either one silently cancels the submit.
   */
  async changeAllTo(status: keyof typeof DELIVERY_STATUS): Promise<void> {
    // Ticking the rows rather than the 全選択 box: same result, and it does not depend on a
    // control that is not always rendered.
    for (const checkbox of await this.rowCheckboxes.all()) {
      await checkbox.check();
    }

    await this.statusAction.selectOption(DELIVERY_STATUS[status].action);
    await this.clickThroughDialogs(this.changeButton);
  }
}
