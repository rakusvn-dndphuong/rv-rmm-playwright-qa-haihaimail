import type { Dialog, Page } from '@playwright/test';

import { CuruBasePage } from './curumeru-base.page';
import { E2E_PREFIX } from './template.page';

/**
 * 各種設定 › デコメール画像. Gives the デコメ screen an image to insert, which the tenant does not
 * have: an e2e_ image is uploaded for the test and deleted again in teardown.
 */
export class CuruDecomeImagePage extends CuruBasePage {
  constructor(page: Page) {
    super(page);
  }

  /**
   * Uploads `filePath` for 本部専用 under `name` and returns the text of the page 登録 lands on. Ver 4.5.3
   * shows 「画像を新規登録しました。」 there; Ver 4.5.2 redirected to `action=ErrorAction` (「ページが見つかりません」)
   * although the image was saved, so success is ALWAYS confirmed against the list, not the landing page.
   */
  async upload(filePath: string, name: string): Promise<string> {
    if (!name.startsWith(E2E_PREFIX)) {
      throw new Error(`Refusing to register an image named "${name}": test data must start with ${E2E_PREFIX}.`);
    }
    await this.gotoAction('UploadDecomeImage');
    await this.page.locator('#imgfile').setInputFiles(filePath);
    await this.actThroughDialogs(() => this.page.locator('input[type="submit"]').click());
    // Step 2 fires a background request on load; submitting before it settles is what lands on ErrorAction.
    await this.page.waitForLoadState('networkidle');
    await this.page.locator('input[name="is_public"][value="0"]').check();
    await this.page.locator('#img_name').fill(name);
    await this.page.locator('input[type="submit"][value="登録"]').click();
    // The click returns before the next page is in: wait for whichever landing page this version shows.
    await this.page
      .getByText('画像を新規登録しました')
      .or(this.page.getByText('ページが見つかりません'))
      .first()
      .waitFor({ timeout: 10_000 })
      .catch(() => undefined);
    const landing = (await this.page.locator('body').innerText()).replace(/s+/g, ' ');

    if ((await this.countNamed(name)) === 0) {
      throw new Error(`The image "${name}" is not in デコメール画像 after 登録.`);
    }
    return landing;
  }

  /** How many images in 本部専用 are named exactly `name`. */
  async countNamed(name: string): Promise<number> {
    await this.gotoAction('ViewDecomeImageList');
    return this.rowsNamed(name).count();
  }

  private rowsNamed(name: string) {
    return this.page.locator('tr:not(:has(tr))', { has: this.page.locator('input[name="imgid_list[]"]') }).filter({ hasText: name });
  }

  /** Deletes every image named exactly `name` (and starting with e2e_). */
  async deleteNamed(name: string): Promise<void> {
    if (!name.startsWith(E2E_PREFIX)) {
      throw new Error(`Refusing to delete an image named "${name}": only ${E2E_PREFIX} data may be removed.`);
    }
    await this.gotoAction('ViewDecomeImageList');
    const rows = this.rowsNamed(name);
    const total = await rows.count();
    if (total === 0) {
      return;
    }
    for (let i = 0; i < total; i += 1) {
      await rows.nth(i).locator('input[name="imgid_list[]"]').check();
    }
    const accept = (dialog: Dialog): void => void dialog.accept();
    this.page.on('dialog', accept);
    try {
      await this.page.getByRole('link', { name: 'チェックをつけた画像を削除' }).first().click();
      await this.page.waitForLoadState('load');
    } finally {
      this.page.off('dialog', accept);
    }
  }
}
