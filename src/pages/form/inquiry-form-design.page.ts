import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** The fields 表示項目/デザイン refuses to save without. */
export type FormDesign = {
  agreementName: string;
  agreementUrl: string;
  submitLabel: string;
  buttonColor: string;
  backgroundColor: string;
  completionMessage: string;
};

/**
 * 表示項目/デザイン (`action=EditInquiryFormDesign`).
 *
 * Six required fields stand between a new form and a usable one. Four carry `name` attributes;
 * the 規約 pair does not, so they are taken positionally — they are the first two visible text
 * inputs on the screen, and the URL one is the only field with a placeholder.
 *
 * `:visible` matters on every locator here. The 規約 block ships a hidden template row that the
 * 追加 button clones, so an unfiltered selector matches two elements and Playwright refuses it.
 */
export class InquiryFormDesignPage extends BasePage {
  readonly agreementName: Locator;
  readonly agreementUrl: Locator;
  readonly submitLabel: Locator;
  readonly buttonColor: Locator;
  readonly backgroundColor: Locator;
  readonly completionMessage: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.agreementName = page.locator('input[type=text]:visible').first();
    this.agreementUrl = page.locator('input[placeholder="https://example.com/"]:visible');
    this.submitLabel = page.locator('input[name="submit_button_label"]');
    this.buttonColor = page.locator('#buttonColorCode');
    this.backgroundColor = page.locator('#bgColorCode');
    this.completionMessage = page.locator('input[name="completion_message"]');
    this.saveButton = page.locator('input[type=button][value="保存"]');
  }

  async goto(formId: string): Promise<void> {
    await this.gotoAction('EditInquiryFormDesign', { inquiry_form_id: formId });
  }

  async fillAndSave(design: FormDesign): Promise<void> {
    await this.agreementName.fill(design.agreementName);
    await this.agreementUrl.fill(design.agreementUrl);
    await this.submitLabel.fill(design.submitLabel);
    await this.buttonColor.fill(design.buttonColor);
    await this.backgroundColor.fill(design.backgroundColor);
    await this.completionMessage.fill(design.completionMessage);

    await this.saveButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
