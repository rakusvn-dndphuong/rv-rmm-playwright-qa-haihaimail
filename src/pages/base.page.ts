import type { Locator, Page } from '@playwright/test';

import { actionUrl } from '@config/env';

/**
 * Base class for every screen inside the tenant.
 *
 * The app routes through a front controller — `index.php?action=<X>` — not by path, so going
 * straight to an action is both cheaper and much less brittle than clicking through menus.
 */
export abstract class BasePage {
  readonly page: Page;

  /** Main content area of the admin layout. Verified against the live app: `<main class="contents">`. */
  readonly main: Locator;

  protected constructor(page: Page) {
    this.page = page;
    this.main = page.locator('main.contents').first();
  }

  async gotoAction(action: string, params: Record<string, string | number> = {}): Promise<void> {
    await this.page.goto(actionUrl(action, params));
  }
}
