import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** The fields an image popup will not save without. */
export type ImagePopup = {
  name: string;
  titleBackgroundColor: string;
  image: { name: string; buffer: Buffer };
  /** Matched against the address of the page hosting the 共通タグ. */
  displayUrl: string;
  /** Where clicking the image takes the visitor. */
  redirectUrl: string;
};

/**
 * ポップアップの新規登録 (`action=CreatePopup`).
 *
 * Picking 画像 over フォーム swaps part of the screen: the form picker and 表示する高さ go away, an
 * upload and 移動先URL appear. Both branches share the name, colours, position and timing.
 *
 * Saving navigates, and it does not finish inside `domcontentloaded` — read the next screen too
 * early and you are still looking at this one, with a second navigation about to abort whatever
 * you do next. Wait for the URL to change instead.
 */
export class PopupEditPage extends BasePage {
  readonly nameInput: Locator;
  readonly imageTypeRadio: Locator;
  readonly titleBackgroundColor: Locator;
  readonly imageInput: Locator;
  /** 表示するWebページのURL — the only URL field on the screen without a name attribute. */
  readonly displayUrlInput: Locator;
  readonly redirectUrlInput: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = page.locator('input[name="popup_name"]');
    this.imageTypeRadio = page.locator('#popupTypeImage');
    this.titleBackgroundColor = page.locator('#titleBgColorCode');
    this.imageInput = page.locator('#attachmentFile');
    this.displayUrlInput = page.locator('input[type=text][placeholder="https://example.com/"]:not([name])');
    this.redirectUrlInput = page.locator('input[name="redirect_url"]');
    this.saveButton = page.locator('input[type=submit][value="保存"]');
  }

  async gotoCreate(): Promise<void> {
    await this.gotoAction('CreatePopup');
  }

  async createImagePopup(popup: ImagePopup): Promise<void> {
    await this.imageTypeRadio.check();
    await this.imageInput.setInputFiles({
      name: popup.image.name,
      mimeType: 'image/png',
      buffer: popup.image.buffer,
    });

    await this.nameInput.fill(popup.name);
    await this.titleBackgroundColor.fill(popup.titleBackgroundColor);
    await this.displayUrlInput.fill(popup.displayUrl);
    await this.redirectUrlInput.fill(popup.redirectUrl);

    // Waiting on a load state is not enough here: the save posts, the app answers with a redirect,
    // and anything navigating in between dies with ERR_ABORTED. Wait for the screen it ends on.
    await this.saveButton.click();
    await this.page.getByText('ポップアップ詳細').first().waitFor({ state: 'visible' });
  }
}
