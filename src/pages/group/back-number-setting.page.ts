import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * バックナンバー設定 (`action=ViewBnSetting&gid=<gid>`).
 *
 * Every control here is a link rather than a form input, and each link is phrased as the action
 * it performs — so 「公開停止する」 being present means the back number is currently *published*.
 * Reading the state means reading the status text, not the link.
 */
export class BackNumberSettingPage extends BasePage {
  readonly publicUrlText: Locator;
  /** Present while published; clicking it would unpublish. */
  readonly stopPublishingLink: Locator;
  /** Present while unpublished. */
  readonly startPublishingLink: Locator;

  constructor(page: Page) {
    super(page);
    this.publicUrlText = this.main.getByText(/action=BN&gid=\d+/);
    this.stopPublishingLink = page.getByRole('link', { name: '公開停止する' });
    this.startPublishingLink = page.getByRole('link', { name: '公開開始する' });
  }

  async goto(gid: number): Promise<void> {
    await this.gotoAction('ViewBnSetting', { gid });
  }

  async isPublished(): Promise<boolean> {
    return (await this.stopPublishingLink.count()) > 0;
  }

  /** The public back-number URL, shape `index.php?action=BN&gid=<gid>&aid=<aid>&bn_code=<hash>`. */
  async publicUrl(): Promise<string> {
    return (await this.publicUrlText.innerText()).trim();
  }
}
