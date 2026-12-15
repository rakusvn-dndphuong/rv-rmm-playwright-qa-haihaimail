import type { Page } from '@playwright/test';

import { E2E_PREFIX_MAIL } from './mail-list.constants';
import { CuruBasePage } from './curumeru-base.page';

/**
 * メール配信 › 配信メール一覧. Only used to clean up: a scheduled mail (予約配信) stays in this list until
 * it is sent or deleted, so a test that books one must delete it.
 */
export class CuruMailListPage extends CuruBasePage {
  constructor(page: Page) {
    super(page);
  }

  /** Deletes every mail whose subject contains `subject`; refuses anything that is not an e2e- subject. */
  async deleteBySubject(subject: string): Promise<void> {
    if (!subject.startsWith(E2E_PREFIX_MAIL)) {
      throw new Error(`Refusing to delete a mail with subject "${subject}": only ${E2E_PREFIX_MAIL} mails may be removed.`);
    }
    await this.gotoAction('MailList', { offset: 0, no_key: 1 });
    const rows = this.page.locator('tr:not(:has(tr))', { hasText: subject });
    const total = await rows.count();
    for (let i = 0; i < total; i += 1) {
      await rows.nth(i).locator('input[type="checkbox"]').check();
    }
    if (total === 0) {
      return;
    }
    await this.actThroughDialogs(() => this.page.getByText('チェックをつけたメールを削除').first().click());
  }

  async countBySubject(subject: string): Promise<number> {
    await this.gotoAction('MailList', { offset: 0, no_key: 1 });
    return this.page.locator('tr:not(:has(tr))', { hasText: subject }).count();
  }
}
