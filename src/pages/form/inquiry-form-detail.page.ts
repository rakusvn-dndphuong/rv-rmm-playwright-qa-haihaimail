import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * フォーム詳細 (`action=ViewInquiryForm&inquiry_form_id=<id>`).
 *
 * The one thing tests need from here is the public URL a visitor fills in.
 */
export class InquiryFormDetailPage extends BasePage {
  /** Anchor holding the visitor-facing URL. */
  readonly publicPageLink: Locator;
  readonly responseListTab: Locator;

  constructor(page: Page) {
    super(page);
    this.publicPageLink = page.locator('#publicWebPage');
    this.responseListTab = page.getByRole('link', { name: '回答一覧' });
  }

  /**
   * The visitor-facing URL of this form.
   *
   * Shape is `https://<host>:8002/hai2form/<uuid>` — a different origin from the admin UI, and
   * the uuid is not derivable from the form id, so it has to be read at runtime.
   */
  async publicUrl(): Promise<string> {
    const href = await this.publicPageLink.getAttribute('href');
    if (!href) {
      throw new Error('フォーム詳細 has no public URL — the form is probably not published.');
    }
    return href;
  }
}
