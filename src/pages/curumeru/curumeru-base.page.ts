import type { Dialog, Page } from '@playwright/test';

import { actionUrl } from '@config/env';
import { THROTTLED_HEADING } from '@utils/throttle';

const NOT_FOUND_TEXT = 'ページが見つかりません';

/** How long to wait before asking again when a read lands on the app's rate-limit screen: first, then second retry. */
const THROTTLE_BACKOFFS_MS = [20_000, 45_000] as const;

/**
 * The app refuses a client that opens pages too fast (measured: a full run of ~115 tests tripped it
 * twice per run, always on the HTML variant, whose start also switches Bee off). Keeping at least this
 * long between two page loads in one worker keeps a full run under the limit.
 */
const MIN_GAP_BETWEEN_LOADS_MS = 2_500;
let lastLoadAt = 0;

/**
 * Base class for クルメル screens (Ver 4.5.2, measured 2026-11-20 on `curuvmrv34`).
 *
 * It does not extend the 配配メール `BasePage` on purpose: that one decides "did I land?" from
 * `main.contents` and `#loginForm`, and クルメル has neither (a table layout, and a login form with
 * no id — `#loginid` / `#password` instead). Reusing it would throw on every healthy page.
 *
 * Every refusal here is also an HTTP 200, so `assertLanded` names which kind of refusal it was.
 */
export abstract class CuruBasePage {
  readonly page: Page;

  protected constructor(page: Page) {
    this.page = page;
  }

  async gotoAction(action: string, params: Record<string, string | number> = {}): Promise<void> {
    const url = actionUrl(action, params);
    await this.paceLoads();
    await this.page.goto(url);

    // Taking the app at its word — 「時間を置いてからお試しください」 — for a plain read. A submit gets
    // no such retry: sending it twice is how you end up with two of whatever it created.
    for (const backoff of THROTTLE_BACKOFFS_MS) {
      if ((await this.page.getByRole('heading', { name: THROTTLED_HEADING }).count()) === 0) {
        break;
      }
      console.warn(`[throttle] the app blocked action=${action}; waiting ${backoff / 1000}s`);
      // The lint rule is right about fixed waits standing in for a real condition. This is the other
      // kind: there is nothing to poll for, and polling would be more of what caused it.
      // eslint-disable-next-line playwright/no-wait-for-timeout
      await this.page.waitForTimeout(backoff);
      lastLoadAt = Date.now();
      await this.page.goto(url);
    }

    await this.assertLanded(`action=${action}`);
  }

  private async paceLoads(): Promise<void> {
    const wait = lastLoadAt + MIN_GAP_BETWEEN_LOADS_MS - Date.now();
    if (wait > 0) {
      // Same reason as the backoff below: spacing requests is the whole point.
      // eslint-disable-next-line playwright/no-wait-for-timeout
      await this.page.waitForTimeout(wait);
    }
    lastLoadAt = Date.now();
  }

  protected async assertLanded(what: string): Promise<void> {
    if ((await this.page.locator('#loginid').count()) > 0) {
      throw new Error(
        `${what} came back as the login screen. The stored session is no longer valid — ` +
          'delete playwright/.auth/curumeru.json and run `npm run setup:curumeru`.',
      );
    }
    if ((await this.page.getByText(NOT_FOUND_TEXT).count()) > 0) {
      throw new Error(`${what} came back as ${NOT_FOUND_TEXT}。 Check the action name and its parameters.`);
    }
    if ((await this.page.getByRole('heading', { name: THROTTLED_HEADING }).count()) > 0) {
      throw new Error(`${what} came back as ${THROTTLED_HEADING} — the app is refusing this client for coming at it too fast.`);
    }
  }

  /**
   * Runs an action that navigates, accepting every JS dialog it raises on the way.
   *
   * Playwright dismisses a dialog nobody handles, and dismissing a confirm or a beforeunload prompt
   * cancels the navigation: the click looks like it worked and the page just sits there. The
   * listener stays attached for the whole action for that reason.
   */
  protected async actThroughDialogs(act: () => Promise<void>): Promise<void> {
    const acceptDialog = (dialog: Dialog): void => void dialog.accept();
    this.page.on('dialog', acceptDialog);
    try {
      await act();
      await this.page.waitForLoadState('domcontentloaded');
      await this.assertLanded('This submit');
    } finally {
      this.page.off('dialog', acceptDialog);
    }
  }
}
