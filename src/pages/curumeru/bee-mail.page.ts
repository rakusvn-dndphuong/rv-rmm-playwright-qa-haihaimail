import { expect, type Page } from '@playwright/test';

import { CuruBasePage } from './curumeru-base.page';

/**
 * HTML mail written with Bee (レスポンシブ対応エディタ) — the account baseline. Unlike the `html`
 * variant of {@link CuruMailWizardPage}, this page object never switches the editor, so it changes no
 * account setting. It reads what Bee puts into `#iframe_html_body`, a same-origin iframe, so the body
 * can be asserted without driving the external Bee editor itself.
 *
 * It DOES press 本番配信 (see {@link sendToEveryone}): the caller owns the consequence, a real mail to
 * every reader and a 配信履歴 row that E2E cannot remove.
 *
 * Locators read off the live tenant (Ver 4.5.2) on 2026-11-25.
 */
export class CuruBeeMailPage extends CuruBasePage {
  constructor(page: Page) {
    super(page);
  }

  private get designLauncher() {
    return this.page.getByText('HTMLデザイン集').first();
  }

  private get htmlBodyFrame() {
    return this.page.frameLocator('#iframe_html_body');
  }

  /** Opens メール作成 with the HTML type and Bee on; fails clearly when Bee is off. */
  async start(): Promise<void> {
    await this.gotoAction('StartEditMail');
    await this.page.locator('#mailType1').check();
    // The launcher exists only while Bee is on, so it doubles as the "Bee is on" check.
    await this.designLauncher.waitFor({ timeout: 10_000 }).catch(() => {
      throw new Error('HTMLデザイン集 is not shown, so Bee is off. Switch it on: StartEditMail › HTMLメール › オンに切り替える.');
    });
    await this.page.locator('#fromid').selectOption({ index: 1 });
  }

  async fillSubjectAndText(subject: string, text: string): Promise<void> {
    await this.page.locator('#subject').fill(subject);
    await this.page.locator('#body').fill(text);
  }

  /** R27 — picks the n-th (1-based) system design of the HTMLデザイン集 dialog. */
  async chooseSystemDesign(n: number): Promise<void> {
    await this.designLauncher.click();
    await this.page.locator(`img[src*="beEditor${n}.jpg"]`).click();
    await this.waitForBodyFilled();
  }

  /** Inserts a user-created template (本部専用) through the テンプレート panel. */
  async insertUserTemplate(label: string): Promise<void> {
    await this.page.locator('#tempShowSign').click();
    await this.page.locator('#tempCategoryText').selectOption({ label: '本部専用' });
    await this.page.locator('#templateText').selectOption({ label });
    await this.actThroughDialogs(() => this.page.locator('input[type="button"][onclick*="InsertTempEditMail"]').click());
    await this.waitForBodyFilled();
  }

  private async waitForBodyFilled(): Promise<void> {
    await expect.poll(async () => (await this.bodyFrameText()).length, { timeout: 15_000 }).toBeGreaterThan(0);
  }

  /** Visible text of the Bee body as the editor holds it before sending. */
  async bodyFrameText(): Promise<string> {
    return this.htmlBodyFrame.locator('body').innerText();
  }

  /** The design chosen is also stored as a JSON document next to the HTML. */
  async responsiveJsonLength(): Promise<number> {
    return (await this.page.locator('#responsive_jsonfile').inputValue()).length;
  }

  /** STEP 1 → STEP 4 → 本番配信 to every shop. Real send. Returns the landing page text. */
  async sendToEveryone(): Promise<string> {
    const next = async (): Promise<void> => {
      await this.actThroughDialogs(() => this.page.getByRole('button', { name: '次へ' }).click());
    };
    await next();
    await next();
    await this.page.getByRole('radio', { name: 'すべての店舗へ配信' }).check();
    await next();
    await next();
    await this.page.locator('#testaddr').waitFor();
    await this.page.locator('#btypeNow').check();
    await this.actThroughDialogs(() => this.page.getByRole('button', { name: '本番配信' }).click());
    return this.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }

  /** Mail ID of the row in 配信メール一覧 whose subject is `subject`. */
  async mailIdBySubject(subject: string): Promise<number> {
    await this.gotoAction('MailList', { offset: 0, no_key: 1 });
    const href = await this.page
      .locator('tr:not(:has(tr))', { hasText: subject })
      .first()
      .locator('a[href*="action=ViewMail"]')
      .first()
      .getAttribute('href');
    const id = /mid=(\d+)/.exec(href ?? '')?.[1];
    if (!id) {
      throw new Error(`No mail with subject ${subject} in 配信メール一覧.`);
    }
    return Number(id);
  }

  /** メール配信 › 配信メール一覧 › メール閲覧. Returns the screen text plus both body iframes. */
  async viewMail(mid: number): Promise<{ screen: string; htmlBody: string; textBody: string }> {
    await this.gotoAction('ViewMail', { mid, fr: 'MailList' });
    const htmlFrame = this.page.frameLocator('iframe[src*="html-edit-body"]');
    const textFrame = this.page.frameLocator('iframe[src*="preview-body"]');
    await expect(htmlFrame.locator('body')).not.toBeEmpty();
    return {
      screen: (await this.page.locator('body').innerText()).replace(/\s+/g, ' '),
      htmlBody: (await htmlFrame.locator('body').innerText()).replace(/\s+/g, ' ').trim(),
      textBody: (await textFrame.locator('body').innerText()).replace(/\s+/g, ' ').trim(),
    };
  }

  /**
   * メール閲覧 › 「HTMLメール開封」: how many readers opened the mail and how many did not (R152). Reads the
   * screen only, so it works for any HTML mail, not just Bee ones.
   */
  async openedReaderCounts(mid: number): Promise<{ opened: number; notOpened: number } | null> {
    await this.gotoAction('ViewMail', { mid, fr: 'MailList' });
    const text = (await this.page.locator('body').innerText()).replace(/\s+/g, ' ');
    const opened = /開封した読者数\s*(\d+)/.exec(text)?.[1];
    const notOpened = /開封していない読者数\s*(\d+)/.exec(text)?.[1];
    return opened === undefined || notOpened === undefined ? null : { opened: Number(opened), notOpened: Number(notOpened) };
  }

  /** 読者データベース › 読者情報の閲覧 › 配信メール block: the row of `mid` as text, or null. */
  async readerMailRow(cid: number, mid: number): Promise<string | null> {
    await this.gotoAction('ViewCustomer', { cid });
    const rows = this.page.locator('tr:not(:has(tr))', { has: this.page.locator('td', { hasText: new RegExp(`^\\s*${mid}\\s*$`) }) });
    if ((await rows.count()) === 0) {
      return null;
    }
    return (await rows.first().innerText()).replace(/\s+/g, ' ');
  }
}
