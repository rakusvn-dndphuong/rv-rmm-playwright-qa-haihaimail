import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * フォーム詳細 (`action=ViewInquiryForm&inquiry_form_id=<id>`).
 *
 * The one thing tests need from here is the public URL a visitor fills in.
 */
export class InquiryFormDetailPage extends BasePage {
  /** Anchor holding the visitor-facing URL. */
  readonly publicPageLink: Locator;
  readonly responseListTab: Locator;
  /**
   * The 公開/非公開 switch — an empty anchor styled as a toggle, sitting next to the 状態 badge.
   * Its class carries the state, and the app's own spelling of it is `inquity`.
   */
  readonly publishSwitch: Locator;
  readonly statusBadge: Locator;
  /** Confirm button of the ThickBox the switch raises. */
  readonly publishDialogConfirm: Locator;
  /** Editing a published form does not push it live; this warns until 「フォームを更新」 is pressed. */
  readonly staleWarning: Locator;
  readonly updateFormLink: Locator;

  constructor(page: Page) {
    super(page);
    this.publicPageLink = page.locator('#publicWebPage');
    this.responseListTab = page.getByRole('link', { name: '回答一覧' });
    this.publishSwitch = page.locator('a.fw-btn-inquity-form');
    this.statusBadge = page.locator('span[class*="fw-status"]').first();
    this.publishDialogConfirm = page.locator('#hmThickBoxIfAlertSettingSendMailBtnPublicFormId');
    this.staleWarning = this.main.getByText('公開中のフォームは最新のデータに更新されていません');
    this.updateFormLink = this.main.getByRole('link', { name: 'フォームを更新' });
  }

  async goto(formId: string): Promise<void> {
    await this.gotoAction('ViewInquiryForm', { inquiry_form_id: formId });
  }

  async status(): Promise<string> {
    return (await this.statusBadge.innerText()).trim();
  }

  /**
   * Publishes the form through the switch and its confirmation.
   *
   * With 通知設定 left alone the dialog warns that no notification mail will go out — which is
   * the state a freshly created form is in, so a spec that never configures notifications always
   * meets this variant.
   */
  async publish(): Promise<void> {
    await this.publishSwitch.click();
    await this.publishDialogConfirm.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * Takes the form off the air. Unlike publishing, this asks nothing and shows no dialog.
   *
   * Worth having beyond the manual step that calls for it: a published form cannot be deleted at
   * all — the delete dialog replaces its 削除 button with an OK — so this is the first half of
   * removing one.
   */
  async unpublish(): Promise<void> {
    await this.publishSwitch.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  /**
   * The visitor-facing URL of this form.
   *
   * Shape is `https://<host>:8002/hai2form/<uuid>` — a different origin from the admin UI, and
   * the uuid is not derivable from the form id, so it has to be read at runtime.
   */
  async publicUrl(): Promise<string> {
    const href = await this.publicPageLink.getAttribute('href');
    if (!href) {
      throw new Error('フォーム詳細 has no public URL — the form is probably not published.');
    }
    return href;
  }
}
