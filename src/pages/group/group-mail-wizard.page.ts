import type { FrameLocator, Locator, Page } from '@playwright/test';

import { BasePage } from '@pages/base.page';

/**
 * The three formats the 「メール形式の選択」 dialog offers, by the id of their radio.
 *
 * Ids rather than labels because the options are picture cards: every `<label>` in the dialog has
 * empty text, so there is nothing to match on but the id. Two of them share `value="0"` and differ
 * only by id, which is the other reason the id is the handle.
 *
 * A fourth option, `use_ai_html`, existed on 2026-08-12 and was preselected then. It is gone as of
 * 2026-08-18 — the dialog now holds exactly these three, with `use_html_editor2` preselected.
 * [LiveDOM:action=StartEditGroupMail, #hmTbIframehmThickBoxSelectMsg input[type=radio], 2026-08-18]
 */
export const MAIL_FORMAT = {
  htmlResponsiveEditor: 'use_html_editor2',
  htmlSource: 'use_html_editor0',
  text: 'use_html_editor0_text',
} as const;

export type MailFormat = (typeof MAIL_FORMAT)[keyof typeof MAIL_FORMAT];

/** 配信言語 options of the same dialog. */
export const DELIVERY_LANGUAGE = {
  japanese: '0',
} as const;

/**
 * メールの作成 — the four-step group mail wizard, entered at
 * `action=StartEditGroupMail&gid=<gid>`.
 *
 * Steps: 1 メール本文作成 → 2 メール内容確認 → 3 配信リストの作成 → 4 配信方法の選択.
 *
 * Note what the buttons are called: advancing is 「一時保存して次へ」 and closing is
 * 「一時保存して閉じる」. Every move through this wizard saves a draft, so a test that walks it
 * leaves a 一時保存中 mail behind and has to clean up after itself.
 *
 * This page object stops at draft creation on purpose. Sending would deliver real mail to the
 * addresses in the delivery list, which are real inboxes the team also uses by hand.
 */
export class GroupMailWizardPage extends BasePage {
  /** 件名, required. */
  readonly subject: Locator;
  /** Fromアドレス, required. Two selects share the name; this is the single-From one. */
  readonly fromAddress: Locator;
  readonly replyToAddress: Locator;
  /** テキスト, required for a text mail and used as the plain-text alternative for HTML ones. */
  readonly body: Locator;
  /** HTML source, only on the 「HTMLメール」 format. The responsive editor uses an iframe instead. */
  readonly htmlBody: Locator;
  /** The responsive editor's frame. */
  readonly htmlBodyFrame: Locator;
  /** プリヘッダー — present on both HTML formats, absent on text. */
  readonly preheader: Locator;
  readonly attachmentInput: Locator;

  /** バックナンバーへ掲載する — arrives ticked. */
  readonly publishToBackNumberCheckbox: Locator;
  /** ランキング対象にする — arrives ticked. */
  readonly rankingTargetCheckbox: Locator;

  readonly saveAndNextButton: Locator;
  readonly saveAndCloseButton: Locator;
  readonly cancelButton: Locator;

  /** Insert-code picker and the button that drops the chosen code into the body. */
  readonly insertCodeSelect: Locator;
  readonly insertCodeButton: Locator;

  /**
   * The 「メール形式の選択」 dialog that opens on top of STEP1.
   *
   * It is a ThickBox whose body is an iframe (`action=SelectMailType`), while its 次へ button sits
   * outside the frame in the ThickBox chrome. Until it is dismissed, `#hmTbOverlay` swallows every
   * click on the page underneath — a test that goes straight for `#subject` will fill the field and
   * then hang on the first button it tries to press.
   */
  readonly formatDialog: FrameLocator;
  readonly formatDialogNextButton: Locator;
  readonly deliveryLanguage: Locator;

  constructor(page: Page) {
    super(page);

    this.formatDialog = page.frameLocator('#hmTbIframehmThickBoxSelectMsg');
    this.formatDialogNextButton = page.locator('#hmThickBoxBtnSelectNext');
    this.deliveryLanguage = this.formatDialog.locator('#send_area');

    this.subject = page.locator('#subject');
    this.fromAddress = page.locator('#fromid');
    this.replyToAddress = page.locator('select[name="reply_to_id"]');
    this.body = page.locator('#body');
    this.htmlBody = page.locator('#htmlbody');
    this.htmlBodyFrame = page.locator('#iframe_html_body');
    this.preheader = page.locator('#preheader');
    this.attachmentInput = page.locator('#attachmentFile');

    this.publishToBackNumberCheckbox = page.locator('#isbnpublic');
    this.rankingTargetCheckbox = page.locator('input[name="is_rank_target"]');

    this.saveAndNextButton = page.locator('#btn_next');
    this.saveAndCloseButton = page.locator('#btn_tempstore');
    this.cancelButton = page.locator('#btn_cancel');

    this.insertCodeSelect = page.locator('#wordSelect');
    this.insertCodeButton = page.locator('#wordSelect_btn');
  }

  async goto(gid: number): Promise<void> {
    await this.gotoAction('StartEditGroupMail', { gid });
  }

  /**
   * Answers the format dialog and lands on STEP1.
   *
   * The radios are visually replaced by cards and are themselves hidden, so the click goes to the
   * label — which is what a user clicks anyway.
   */
  async selectMailFormat(format: MailFormat, language: string = DELIVERY_LANGUAGE.japanese): Promise<void> {
    await this.formatDialog.locator(`label[for="${format}"]`).click();
    await this.deliveryLanguage.selectOption(language);
    await this.formatDialogNextButton.click();
    await this.subject.waitFor({ state: 'visible' });
  }

  /** From options offered for this tenant, first entry being the 選択してください placeholder. */
  async fromAddressOptions(): Promise<string[]> {
    return this.fromAddress.locator('option').allTextContents();
  }

  /**
   * Fills the minimum a text mail needs: subject, a From address, and a body.
   *
   * The From select opens on 選択してください, which is not a valid choice — picking by index 1
   * takes the first real address rather than hard-coding one tenant's mailbox.
   */
  async fillTextMail(subject: string, body: string): Promise<void> {
    await this.subject.fill(subject);

    const options = await this.fromAddress.locator('option').all();
    const firstReal = options[1];
    const value = await (firstReal ?? options[0])?.getAttribute('value');
    await this.fromAddress.selectOption(value ?? '');

    await this.body.fill(body);
  }

  /**
   * Subject, From and the HTML source. The plain-text alternative is not touched: on this format
   * `#body` is present but hidden behind its own tab.
   */
  async fillHtmlSourceMail(subject: string, html: string): Promise<void> {
    await this.subject.fill(subject);

    const options = await this.fromAddress.locator('option').all();
    const firstReal = options[1];
    const value = await (firstReal ?? options[0])?.getAttribute('value');
    await this.fromAddress.selectOption(value ?? '');

    await this.htmlBody.fill(html);
  }

  /** Saves as 一時保存 and leaves the wizard. Raises a confirm plus the beforeunload prompt. */
  async saveDraftAndClose(): Promise<void> {
    await this.clickThroughDialogs(this.saveAndCloseButton);
  }

  /** Saves and moves to STEP2 (メール内容確認). */
  async saveDraftAndContinue(): Promise<void> {
    await this.clickThroughDialogs(this.saveAndNextButton);
  }
}
