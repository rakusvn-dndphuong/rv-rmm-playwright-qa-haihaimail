import type { Dialog, Locator, Page } from '@playwright/test';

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

  /**
   * Clicks a control that submits through the app's `buttonDeSubmit()` helper, accepting every
   * dialog it raises along the way.
   *
   * Those buttons are `<input type="button">` with an onclick that (1) shows a JS confirm and
   * (2) submits the form, and the page also carries a beforeunload prompt because
   * `buttonDeSubmit` only suppresses it when passed a fifth argument these buttons omit.
   *
   * Playwright dismisses any dialog nobody handles. Handle only the confirm and the beforeunload
   * prompt gets dismissed instead, which cancels the navigation — the click looks like it
   * worked, the page stays put, and nothing is submitted. That failure gives no hint of its
   * cause, so the listener stays attached for the whole submit rather than firing once.
   */
  protected async clickThroughDialogs(control: Locator): Promise<void> {
    const acceptDialog = (dialog: Dialog): void => void dialog.accept();

    this.page.on('dialog', acceptDialog);
    try {
      await control.click();
      await this.page.waitForLoadState('domcontentloaded');
    } finally {
      this.page.off('dialog', acceptDialog);
    }
  }
}
