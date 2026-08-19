import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** `kmtype` values of the 空メール設定 tabs. */
export const KARA_MAIL_TYPE = { register: 0, unsubscribe: 1 } as const;

/**
 * 空メール設定（登録／解除） (`action=ViewGroupKM&kmtype=<n>&gid=<id>`).
 *
 * A group that has never been set up renders an invitation to configure one instead of an address,
 * so `address` is empty rather than missing.
 */
export class KaraMailSettingPage extends BasePage {
  readonly address: Locator;
  readonly status: Locator;
  readonly pattern: Locator;
  readonly setupLink: Locator;

  constructor(page: Page) {
    super(page);
    this.address = page.locator('li.fw-lh25.fw-is-bold.fw-fs24');
    this.status = page.locator('.fw-status-blue');
    this.pattern = page.locator('.fw-is-bold').filter({ hasText: 'すぐに登録' });
    this.setupLink = page.getByRole('link', { name: /空メール（(登録|解除)）の設定へ/ });
  }

  async goto(gid: number, kmtype: number = KARA_MAIL_TYPE.register): Promise<void> {
    await this.gotoAction('ViewGroupKM', { gid, kmtype });
  }

  async karaMailAddress(): Promise<string> {
    return (await this.address.innerText()).trim();
  }
}
