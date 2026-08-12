import type { FrameLocator, Locator, Page } from '@playwright/test';

/**
 * A popup as a visitor sees it, on a page carrying the tenant's 共通タグ.
 *
 * Deliberately not a BasePage: this is somebody else's website, not the admin UI.
 *
 * The client mounts one `div[id^="js-popup__div"]` on the host page and puts each popup in its own
 * `srcdoc` iframe inside it; only the wrapper carrying `--is-active` is the one on screen.
 *
 * The controls the manual sheet calls 「thu nhỏ」 and 「phóng to」 have no text — they are icon
 * buttons, and their aria-labels are the only names they have. Read off the live popup rather
 * than guessed: 「ポップアップを最小化」 to collapse it, and 「ポップアップを開く」 — open, not
 * maximise — to bring it back.
 */
export class RenderedPopup {
  readonly container: Locator;
  readonly activeWrapper: Locator;
  readonly frame: FrameLocator;

  /** Collapses the popup to a single button. */
  readonly minimiseButton: Locator;
  /** The single button a collapsed popup leaves behind. */
  readonly reopenButton: Locator;
  /**
   * The real close button, which only exists when 閉じるボタンの挙動 is something other than
   * 最小化して表示する. At the default there is no such control and the minimise one stands in.
   */
  readonly closeButton: Locator;
  /**
   * The image, wrapped in a link that does **not** go to 移動先URL directly.
   *
   * It points at `<tenant>:8002/popup/link/<uuid>` and opens in a new tab. That hop is the tenant
   * counting the reaction before sending the visitor on, which is why リアクション数 moves at all —
   * and why asserting this href equals the configured 移動先URL would be wrong.
   */
  readonly imageLink: Locator;

  constructor(page: Page) {
    this.container = page.locator('div[id^="js-popup__div"]');
    this.activeWrapper = page.locator('div[id^="js-popup__iframe-"][class*="--is-active"]');
    this.frame = page.frameLocator('div[id^="js-popup__iframe-"][class*="--is-active"] iframe');

    // Two buttons carry the minimise label, one of them hidden, so the visible one is the control.
    this.minimiseButton = this.frame.locator('button[aria-label="ポップアップを最小化"]:visible');
    this.reopenButton = this.frame.locator('button[aria-label="ポップアップを開く"]:visible');
    this.closeButton = this.frame.locator('button[aria-label="ポップアップを閉じる"]:visible');
    this.imageLink = this.frame.locator('a.inquiry-popup-image__link');
  }

  /**
   * Waits for the client to mount a popup and show it.
   *
   * Also insists there is only one. Every locator on this class goes through `activeWrapper`
   * without an `nth`, so a second popup matching the same URL turns them all into strict-mode
   * violations — two paragraphs of `srcdoc` and no hint of the cause. The cause is always the
   * same: a published popup left behind by a run whose teardown did not get to finish.
   */
  async waitForDisplay(): Promise<void> {
    await this.container.waitFor({ state: 'attached', timeout: 30_000 });
    await this.activeWrapper.first().waitFor({ state: 'visible', timeout: 30_000 });

    const showing = await this.activeWrapper.count();
    if (showing > 1) {
      throw new Error(
        `${showing} popups are showing on this page and only one of them is this test's. ` +
          'Delete the leftovers from ポップアップ一覧 before running again.',
      );
    }
  }
}
