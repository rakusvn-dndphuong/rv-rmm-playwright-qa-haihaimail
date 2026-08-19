import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/** 完了画面 [LiveDOM:action=EditInquiryFormDesign, input[name="completion_type"], 2026-08-19] */
export const COMPLETION_TYPE = {
  /** 完了画面を表示する — arrives selected. */
  showScreen: '0',
  /** 指定したURLへ移動する. */
  redirect: '1',
} as const;

export type CompletionType = (typeof COMPLETION_TYPE)[keyof typeof COMPLETION_TYPE];

/** The fields 表示項目/デザイン refuses to save without, plus the optional completion behaviour. */
export type FormDesign = {
  agreementName: string;
  agreementUrl: string;
  submitLabel: string;
  buttonColor: string;
  backgroundColor: string;
  completionMessage: string;
  /** Defaults to whatever the screen already has when omitted. */
  completionType?: CompletionType;
  /** Required by the app when `completionType` is `redirect`. */
  redirectUrl?: string;
  /** 配布資料 — absolute path of a file to attach. */
  attachmentPath?: string;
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
  /** 移動先URL. */
  readonly redirectUrl: Locator;
  /** 配布資料. */
  readonly attachmentFile: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.agreementName = page.locator('input[type=text]:visible').first();
    // 移動先URL carries the same placeholder and appears once 完了画面 is set to redirect, so the
    // placeholder alone matches two fields. The 規約 one is the one without a `name`.
    this.agreementUrl = page.locator('input[placeholder="https://example.com/"]:not([name]):visible');
    this.submitLabel = page.locator('input[name="submit_button_label"]');
    this.buttonColor = page.locator('#buttonColorCode');
    this.backgroundColor = page.locator('#bgColorCode');
    this.completionMessage = page.locator('input[name="completion_message"]');
    this.redirectUrl = page.locator('input[name="redirect_url"]');
    this.attachmentFile = page.locator('#attachmentFile');
    this.saveButton = page.locator('input[type=button][value="保存"]');
  }

  /** The 完了画面 radio carrying `value`. */
  completionType(value: CompletionType): Locator {
    return this.page.locator(`input[name="completion_type"][value="${value}"]`);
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

    if (design.completionType) {
      await this.completionType(design.completionType).check();
    }

    // The two 完了画面 modes show different fields: 完了メッセージ for one, 移動先URL for the other.
    // Filling the hidden one times out rather than failing with anything readable.
    if (await this.completionType(COMPLETION_TYPE.redirect).isChecked()) {
      await this.redirectUrl.fill(design.redirectUrl ?? '');
    } else {
      await this.completionMessage.fill(design.completionMessage);
    }

    if (design.attachmentPath) {
      await this.attachmentFile.setInputFiles(design.attachmentPath);
    }

    await this.saveButton.click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}
