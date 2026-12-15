import type { FrameLocator, Page } from '@playwright/test';

import { CuruBasePage } from './curumeru-base.page';

/** Every template this suite creates starts with this; deletion refuses anything that does not. */
export const E2E_PREFIX = 'e2e_';

/**
 * 各種設定 › メールテンプレート. Used to give the 絵文字/デコメ screens a template to insert, which the
 * tenant does not have: a template is created for the test and deleted again in teardown.
 */
export class CuruTemplatePage extends CuruBasePage {
  constructor(page: Page) {
    super(page);
  }

  private editorFrame(className: string, index = 0): FrameLocator {
    return this.page.frameLocator(`iframe.${className}`).nth(index);
  }

  /** 絵文字/デコメールテンプレートの新規登録. `mailType` 2 = 絵文字メール, 3 = デコメール. */
  async createMobile(input: { name: string; subject: string; body: string; mailType: 2 | 3 }): Promise<void> {
    if (!input.name.startsWith(E2E_PREFIX)) {
      throw new Error(`Refusing to create a template named "${input.name}": test data must start with ${E2E_PREFIX}.`);
    }
    await this.gotoAction('CreateTemplateMobile', { tmpcid: '', tmpid: 0 });
    await this.page.locator('#tmpname').fill(input.name);
    await this.page.locator('input[name="is_public"][value="0"]').check();
    await this.page.locator('#private_group').selectOption({ label: 'グループ指定なし' });
    await this.page.locator(`#mailType${input.mailType}`).check();

    await this.typeInto(this.editorFrame('mobile-editor-subject'), input.subject);
    // Two body editors exist; the one shown depends on the mail type (デコメ first, 絵文字 second).
    await this.typeInto(this.editorFrame('mobile-editor-body', input.mailType === 2 ? 1 : 0), input.body);
    if (input.mailType === 3) {
      // The デコメ form also holds the plain 絵文字 fallback body under the deco body (R29 reads it back).
      await this.typeInto(this.editorFrame('mobile-editor-body', 1), input.body);
    }

    await this.actThroughDialogs(() => this.page.locator('#submitButton').click());
  }

  /** Ids of the templates in the list whose name is exactly `name`. */
  async idsNamed(name: string): Promise<string[]> {
    await this.gotoAction('TemplateList');
    const links = this.page.locator('a[href*="action=ViewTemplate"]');
    const found: string[] = [];
    for (let i = 0; i < (await links.count()); i += 1) {
      const link = links.nth(i);
      if ((await link.innerText()).trim() === name) {
        const href = (await link.getAttribute('href')) ?? '';
        found.push(/tmpid=(\d+)/.exec(href)?.[1] ?? '');
      }
    }
    return found.filter(Boolean);
  }

  /** Deletes every template named exactly `name`. Only ever an e2e_ one. */
  async deleteNamed(name: string): Promise<void> {
    if (!name.startsWith(E2E_PREFIX)) {
      throw new Error(`Refusing to delete a template named "${name}": only ${E2E_PREFIX} data may be removed.`);
    }
    for (const id of await this.idsNamed(name)) {
      await this.gotoAction('TemplateList');
      const row = this.page.locator('tr', { has: this.page.locator(`a[href*="tmpid=${id}"]`) }).last();
      await row.locator('input[type="checkbox"]').check();
      await this.actThroughDialogs(() => this.page.getByRole('link', { name: 'チェックをつけたテンプレートを削除' }).first().click());
    }
  }

  private async typeInto(frame: FrameLocator, text: string): Promise<void> {
    await frame.locator('body').click();
    await this.page.keyboard.type(text);
  }
}
