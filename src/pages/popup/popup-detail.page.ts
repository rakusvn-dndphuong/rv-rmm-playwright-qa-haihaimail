import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * ポップアップ詳細 (`action=ViewPopup&popup_id=<id>`).
 *
 * Carries the same unlabelled toggle anchor as フォーム詳細, and states outright that a popup only
 * shows on a page where the tenant's 共通タグ is installed — which is why nothing here proves a
 * popup renders, only that it is configured to.
 */
export class PopupDetailPage extends BasePage {
  readonly statusBadge: Locator;
  readonly publishSwitch: Locator;
  readonly editLink: Locator;

  constructor(page: Page) {
    super(page);
    this.statusBadge = page.locator('span[class*="fw-status"]').first();
    this.publishSwitch = page.locator('a.fw-btn-inquity-form');
    this.editLink = page.getByRole('link', { name: '編集' });
  }

  async goto(popupId: string): Promise<void> {
    await this.gotoAction('ViewPopup', { popup_id: popupId });
  }

  async status(): Promise<string> {
    return (await this.statusBadge.innerText()).trim();
  }

  /**
   * Flips 公開/非公開. Unlike the inquiry form, the popup switch asks nothing either way.
   *
   * A popup has to be published before it will appear on a page carrying the 共通タグ, and has to
   * be back to 非公開 before it can be deleted.
   */
  async togglePublished(): Promise<void> {
    await this.publishSwitch.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
