import type { Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

const MARKER = '<!-- HM TAG -->';

/**
 * タグ設定 > 共通タグ (`action=SettingTag`).
 *
 * The tag a customer pastes into their own site. Two scripts: the first only runs when the URL
 * carries `hm_ct=<code>`, which is visit detection; the second is the popup client, an ES module
 * from the tenant's port 8002. Popups appear on a page only because of that second one.
 *
 * The snippet is printed as escaped text rather than living in a field, so it is read out of the
 * page between its two HM TAG markers. Read rather than hardcoded: it carries a per-tenant code.
 */
export class SettingTagPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async goto(): Promise<void> {
    await this.gotoAction('SettingTag');
  }

  async commonTag(): Promise<string> {
    await this.goto();
    const text = await this.main.innerText();

    const start = text.indexOf(MARKER);
    const end = text.lastIndexOf(MARKER);
    if (start === -1 || end === start) {
      throw new Error('共通タグ was not found on タグ設定 — the screen has changed shape.');
    }

    return text.slice(start, end + MARKER.length);
  }
}
