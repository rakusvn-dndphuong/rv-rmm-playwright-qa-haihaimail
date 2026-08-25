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
 * Sending is modelled but committing it is the caller's decision: `confirmSend` delivers real mail
 * to whatever is in the delivery list. Only ever point it at a group the spec built itself.
 *
 * STEP3 and STEP4 selectors come from `haihai-dev` templates at 10.4.0 rather than from a live
 * read — the app refuses to advance a draft another session has open
 * (「編集が中断されました。（他のユーザが編集を開始しました）」), so a probe cannot reach them.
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

  /** STEP2 メール内容確認 — present only on that step, so it is what proves the move landed. */
  readonly testDeliveryButton: Locator;

  /** STEP3 配信リストの作成. */
  readonly buildListNextButton: Locator;
  /** 配信数： N 件 — the recipient count, and the one number on this wizard worth asserting. */
  readonly deliveryCountValue: Locator;

  /** STEP4 配信方法の選択. */
  readonly immediateRadio: Locator;
  readonly scheduleRadio: Locator;
  readonly scheduleYear: Locator;
  readonly scheduleMonth: Locator;
  readonly scheduleDay: Locator;
  readonly scheduleHour: Locator;
  readonly scheduleMinute: Locator;
  /** 配信禁止時間帯 — a static notice, not a guard: it does not block a time inside the window. */
  readonly banTimeNotice: Locator;
  readonly sendButton: Locator;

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

    this.testDeliveryButton = page.locator('#btn_send_test_mail');
    this.buildListNextButton = page.locator('#btnNext');
    this.deliveryCountValue = page.locator('span.fw-fs30');

    this.immediateRadio = page.locator('#btypeNow');
    this.scheduleRadio = page.locator('#btypeSchedule');
    this.scheduleYear = page.locator('#bYear');
    this.scheduleMonth = page.locator('#bMon');
    this.scheduleDay = page.locator('#bDay');
    this.scheduleHour = page.locator('#bHour');
    this.scheduleMinute = page.locator('#bMin');
    this.banTimeNotice = page.getByText(/配信禁止時間帯/);
    this.sendButton = page.locator('#btnSendMail');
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
    await this.testDeliveryButton.waitFor({ state: 'visible' });
  }

  /** STEP2 → STEP3. The button carries the same id as STEP1's but is labelled just 次へ. */
  async confirmContentAndContinue(): Promise<void> {
    await this.clickThroughDialogs(this.saveAndNextButton);
    await this.buildListNextButton.waitFor({ state: 'visible' });
  }

  /** Recipients STEP3 says the mail would go to. */
  async deliveryCount(): Promise<number> {
    return Number((await this.deliveryCountValue.innerText()).replace(/[^0-9]/g, ''));
  }

  /** STEP3 → STEP4, taking the delivery list as it stands. */
  async buildListAndContinue(): Promise<void> {
    await this.clickThroughDialogs(this.buildListNextButton);
    await this.sendButton.waitFor({ state: 'visible' });
  }

  async chooseImmediate(): Promise<void> {
    await this.immediateRadio.check();
  }

  async chooseSchedule(at: Date): Promise<void> {
    await this.scheduleRadio.check();
    await this.scheduleYear.selectOption(String(at.getFullYear()));
    await this.scheduleMonth.selectOption(String(at.getMonth() + 1));
    await this.scheduleDay.selectOption(String(at.getDate()));
    await this.scheduleHour.selectOption(String(at.getHours()));
    await this.scheduleMinute.selectOption(String(at.getMinutes()));
  }

  /** 配信確定 — commits. Sends immediately, or books the schedule chosen above. */
  async confirmSend(): Promise<void> {
    await this.clickThroughDialogs(this.sendButton);
    await this.sendButton.waitFor({ state: 'detached' });
  }

  /**
   * Attaches a file. The input submits the whole form on change, so this waits for STEP1 to come
   * back rather than returning while the page is mid-navigation.
   * [repo:haihaiSend/template/ja_JP/editGroupMailInputForm.tpl@10.4.0 — UploadAttachmentEditGroupMail]
   */
  async attachFile(file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
    await this.actThroughDialogs(() => this.attachmentInput.setInputFiles(file));
    await this.subject.waitFor({ state: 'visible' });
  }

  /**
   * The ファイルダウンロードURL code for the first attachment.
   *
   * 特殊リンク is a JS dropdown, not a select, and its file entry is labelled with the file name;
   * the code itself lives in the element `insText` copies from. Read rather than hardcoded — the
   * number is the attachment's sno, and the holder only exists under the STORAGE method with a
   * file attached, so its absence is the useful failure.
   * [LiveDOM:action=StartEditGroupMail, onclick="insText('body_att_storage_file_code_1', …)", 2026-08-19]
   */
  async fileDownloadCode(): Promise<string> {
    const holder = this.page.locator('[id^="body_att_storage_file_code_"]').first();

    if ((await holder.count()) === 0) {
      throw new Error(
        'STEP1 offers no ファイルダウンロードURL code. Either no file is attached, or this tenant is not on the STORAGE method.',
      );
    }

    const code = await holder.evaluate((el) => ((el as HTMLInputElement).value || el.textContent) ?? '');
    return code.trim();
  }

  /**
   * Whether STEP4 refuses to commit the send.
   *
   * The app greys the button out rather than disabling the element in one predictable way, so both
   * signals count. [Sheet:重要機能テスト第7版 v9.2 row 174 — 「配信確定」button greyed out]
   */
  async isSendBlocked(): Promise<boolean> {
    if ((await this.sendButton.count()) === 0) {
      return true;
    }
    return this.sendButton.evaluate<boolean, HTMLElement>((el): boolean => {
      const element = el as HTMLElement & { disabled?: boolean };
      return (
        element.disabled === true ||
        element.className.includes('disabled') ||
        element.getAttribute('aria-disabled') === 'true'
      );
    });
  }
}
