import type { Dialog, Locator, Page } from '@playwright/test';

import { actionUrl } from '@config/env';

/**
 * The app's own not-found body.
 * [Screenshot: live tenant 2026-08-12, div.fw-mg20 on index.php with an unknown action]
 */
const NOT_FOUND_TEXT = 'ページが見つかりません';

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
    await this.assertLanded(`action=${action}`);
  }

  /**
   * Fails loudly when a navigation did not land on the screen it asked for.
   *
   * Everything this app answers comes back HTTP 200, including its refusals, so a lost session
   * shows up as a locator that finds nothing — three screens later, in whichever test was
   * unlucky. A full-suite run once failed 54/4 that way and cost an hour of bisecting.
   *
   * Measured on 2026-08-12 against the live tenant, each case has its own signature:
   *
   * | request                     | main.contents | ログアウト | not-found box | #loginForm |
   * | --------------------------- | ------------- | ---------- | ------------- | ---------- |
   * | session ok, action exists   | 1             | 1          | 0             | 0          |
   * | session ok, action does not | 0             | 1          | 1             | 0          |
   * | no session, action exists   | 0             | 0          | 0             | 1          |
   * | no session, action does not | 0             | 0          | 1             | 0          |
   *
   * Only a positive signal throws. All sixteen parameterless screens the page objects use were
   * checked and every one of them renders `main.contents`, so the happy path costs one query and
   * a screen this has never seen stays silent rather than failing a good test.
   */
  protected async assertLanded(what: string): Promise<void> {
    if ((await this.main.count()) > 0) {
      return;
    }

    if ((await this.page.locator('#loginForm').count()) > 0) {
      throw new Error(
        `${what} came back as the login screen. The stored session is no longer valid — ` +
          'delete playwright/.auth/tenant.json and let the setup project log in again.',
      );
    }

    if ((await this.page.locator('div.fw-mg20').filter({ hasText: NOT_FOUND_TEXT }).count()) > 0) {
      throw new Error(`${what} came back as ${NOT_FOUND_TEXT}。 Check the action name and its parameters.`);
    }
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
      // A post is the other way this app hands back the login screen: concurrent tabs overwrite
      // each other's `uniqid`, and the submit that loses comes back unauthenticated.
      await this.assertLanded('This submit');
    } finally {
      this.page.off('dialog', acceptDialog);
    }
  }
}
