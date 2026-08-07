import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** Delivery groups of this tenant, read from 配信グループ一覧. */
export const DELIVERY_GROUP = {
  importantFunctionTest1: { gid: 1, name: '重要機能テストグループ１' },
  deliveryListCopySource: { gid: 2, name: '配信リストコピー用グループ' },
  abTest: { gid: 3, name: '【A/Bテスト】重要機能テストグループ１' },
  marketingAutomation: { gid: 4, name: '【MA用】重要機能テストグループ１' },
} as const;

/**
 * 配信グループ一覧 (`action=GroupHome`).
 */
export class GroupListPage extends BasePage {
  readonly createLink: Locator;

  constructor(page: Page) {
    super(page);
    this.createLink = page.getByRole('link', { name: '＋新規登録' });
  }

  async goto(): Promise<void> {
    await this.gotoAction('GroupHome');
  }

  groupLink(name: string): Locator {
    return this.main.getByRole('link', { name, exact: true });
  }

  /** Row for a group, useful for reading its record counts. */
  groupRow(name: string): Locator {
    return this.page.getByRole('row').filter({ hasText: name });
  }
}
