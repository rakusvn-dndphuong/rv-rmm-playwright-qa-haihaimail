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
  /** The image itself, wrapped in the link that leads to 移動先URL. */
  readonly imageLink: Locator;

  constructor(page: Page) {
    this.container = page.locator('div[id^="js-popup__div"]');
    this.activeWrapper = page.locator('div[id^="js-popup__iframe-"][class*="--is-active"]');
    this.frame = page.frameLocator('div[id^="js-popup__iframe-"][class*="--is-active"] iframe');

    // Two buttons carry the minimise label, one of them hidden, so the visible one is the control.
    this.minimiseButton = this.frame.locator('button[aria-label="ポップアップを最小化"]:visible');
    this.reopenButton = this.frame.locator('button[aria-label="ポップアップを開く"]:visible');
    this.imageLink = this.frame.locator('a.inquiry-popup-image__link');
  }

  /** Waits for the client to mount a popup and show it. */
  async waitForDisplay(): Promise<void> {
    await this.container.waitFor({ state: 'attached', timeout: 30_000 });
    await this.activeWrapper.first().waitFor({ state: 'visible', timeout: 30_000 });
  }
}
