import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * フォーム作成 (`action=CreateInquiryForm`) and 基本情報の編集 (`action=EditInquiryForm`).
 *
 * One class for both because they are the same screen: a name, two optional auto-registration
 * targets, and 保存. Creating leaves the form 非公開 with no display items at all, so a new form
 * is not usable until the design editor has been through.
 */
export class InquiryFormEditPage extends BasePage {
  readonly nameInput: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.nameInput = page.locator('input[name="form_name"]');
    this.saveButton = page.locator('input[type=submit]').first();
  }

  async gotoCreate(): Promise<void> {
    await this.gotoAction('CreateInquiryForm');
  }

  async gotoEdit(formId: string): Promise<void> {
    await this.gotoAction('EditInquiryForm', { inquiry_form_id: formId });
  }

  /** Saves and lands on フォーム詳細 for the form. */
  async save(name: string): Promise<void> {
    await this.nameInput.fill(name);
    await this.saveButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
