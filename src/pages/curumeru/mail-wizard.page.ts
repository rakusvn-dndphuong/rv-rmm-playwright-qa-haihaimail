import type { FrameLocator, Locator, Page } from '@playwright/test';

import { CuruBasePage } from './curumeru-base.page';

/**
 * The four mail types the sheet has a result column for: M=テキスト, N=HTML, O=絵文字, P=デコメ.
 * テキスト and HTML are created on `StartEditMail`; 絵文字 and デコメ on `StartEditMailMobile`.
 */
export type Variant = 'text' | 'html' | 'emoji' | 'deco';

export const VARIANT_LABEL: Record<Variant, string> = {
  text: 'テキスト',
  html: 'HTML',
  emoji: '絵文字',
  deco: 'デコメ',
};

/**
 * メール配信 › メールの作成 wizard, STEP 1 – STEP 4, for one {@link Variant}.
 *
 * Every locator was read off the live tenant on 2026-11-20 (Ver 4.5.2), not off the sheet. The wizard
 * keeps its state in the server session until 本番配信 / 一時保存 / 承認依頼 is pressed, so walking
 * STEP 1 → STEP 4 and leaving writes no row. This page object has no method that presses any of
 * those three, and must not gain one without a teardown that deletes the result.
 *
 * ONE THING DOES PERSIST: the HTML editor on/off switch is an account-level setting
 * (`html_editor_default`), not session state. The `html` variant has to switch Bee off to get a plain
 * textarea, so it flips that setting; {@link restoreHtmlEditorIfSwitched} puts it back and the
 * `mailWizardFor` fixture calls it in teardown, failure or not.
 */
export class CuruMailWizardPage extends CuruBasePage {
  readonly variant: Variant;
  private htmlEditorSwitched = false;

  // Fields that are plain inputs on text/html screens.
  readonly from: Locator;
  readonly subjectInput: Locator;
  readonly bodyTextarea: Locator;
  readonly htmlBodyTextarea: Locator;
  readonly textMailRadio: Locator;
  readonly htmlMailRadio: Locator;

  // Insert panels (テンプレート / 差し込みコード).
  readonly templatePanelToggle: Locator;
  readonly templateCategory: Locator;
  readonly templateSelect: Locator;
  readonly templateInsertButton: Locator;
  readonly codePanelToggle: Locator;
  readonly codeSelect: Locator;
  readonly codeInsertButton: Locator;
  readonly cancelAllUrlInsertButton: Locator;
  readonly bodyLineLengthError: Locator;

  // STEP 1 and STEP 2 share these.
  readonly pcPreviewLink: Locator;
  readonly mobilePreviewLink: Locator;
  readonly previewDialog: Locator;
  readonly previewDialogClose: Locator;
  readonly nextButton: Locator;

  // STEP 2
  readonly confirmHeading: Locator;

  // STEP 3 is two screens on this tenant (it has shops): 配信先店舗, then 抽出条件.
  readonly step3Marker: Locator;
  readonly allStoresRadio: Locator;
  readonly step3ConditionMarker: Locator;
  readonly targetRecordCount: Locator;
  // The tenant's total, shown in the header band on every screen.
  readonly totalRecordsBadge: Locator;
  readonly step4Marker: Locator;

  constructor(page: Page, variant: Variant) {
    super(page);
    this.variant = variant;

    this.from = page.locator('#fromid');
    this.subjectInput = page.locator('#subject');
    this.bodyTextarea = page.locator('#body');
    this.htmlBodyTextarea = page.locator('textarea[name="htmlbody"]');
    this.textMailRadio = page.locator('#mailType0');
    this.htmlMailRadio = page.locator('#mailType1');

    this.templatePanelToggle = page.locator('#tempShowSign');
    this.templateCategory = page.locator('#tempCategoryText');
    this.templateSelect = page.locator('#templateText');
    this.templateInsertButton = page.locator('input[type="button"][onclick*="InsertTempEditMail"]');
    this.codePanelToggle = page.locator('#wordShowSign');
    this.codeSelect = page.locator('#wordSelect');
    this.codeInsertButton = page.locator('#wordSelect_btn');
    this.cancelAllUrlInsertButton = page.locator('#cancel_all_url_btn');
    // Message copied from the live tenant (2026-11-20): 990 half-width or about 330 full-width per line.
    this.bodyLineLengthError = page.locator('li.error', { hasText: '本文（テキスト）の１行の長さが上限' });

    // Two copies of each link exist (the second pair is for multilingual accounts and is hidden),
    // so the visible one is the one that counts.
    this.pcPreviewLink = page.locator('a[title="PCメールプレビュー"]:visible').first();
    this.mobilePreviewLink = page.locator('a[title="携帯メールプレビュー"]:visible').first();
    this.previewDialog = page.locator('.ui-dialog:visible', { has: page.locator('#previewDialog') });
    this.previewDialogClose = this.previewDialog.locator('.ui-dialog-titlebar-close');

    // The visible button text is padded with full-width spaces around 次へ; role+name trims them.
    this.nextButton = page.getByRole('button', { name: '次へ' });

    this.confirmHeading = page.getByText('メール内容を確認してください。');

    this.step3Marker = page.getByRole('radio', { name: 'すべての店舗へ配信' });
    this.allStoresRadio = this.step3Marker;
    this.step3ConditionMarker = page.locator('#search_off');
    this.targetRecordCount = page.getByText('現在の対象レコード数');
    this.totalRecordsBadge = page.getByText(/^読者レコード\s*\d+\s*件$/);
    this.step4Marker = page.locator('#testaddr');
  }

  get isMobileScreen(): boolean {
    return this.variant === 'emoji' || this.variant === 'deco';
  }

  // 絵文字 / デコメ screens edit subject and body inside contenteditable iframes. The page carries
  // hidden duplicates of each, so only the visible ones are addressed. デコメ shows two body editors:
  // the deco body first, then the plain 絵文字 fallback body.
  private get subjectFrame(): FrameLocator {
    return this.page.frameLocator('iframe[src*="editor-subject"]:visible').first();
  }

  private bodyFrame(index: number): FrameLocator {
    return this.page.frameLocator('iframe[src*="editor-body"]:visible').nth(index);
  }

  async start(): Promise<void> {
    await this.gotoAction(this.isMobileScreen ? 'StartEditMailMobile' : 'StartEditMail');

    if (this.isMobileScreen) {
      await this.page.locator(`input[name="mail_type"][value="${this.variant === 'emoji' ? 2 : 3}"]`).check();
      await this.from.waitFor();
      return;
    }

    await this.subjectInput.waitFor();
    if (this.variant === 'html') {
      await this.htmlMailRadio.check();
      await this.switchHtmlEditorOff();
    }
  }

  /**
   * Bee is a drag-and-drop widget; a plain textarea is what a test can fill and read back.
   * Switching it off clears the HTML and, unlike everything else in this wizard, is remembered per
   * account — see the class comment.
   */
  private async switchHtmlEditorOff(): Promise<void> {
    // Marked before anything else, and even when Bee is already off: a run that was throttled during
    // teardown leaves it off (measured 2026-11-20), and the baseline of this tenant is on.
    this.htmlEditorSwitched = true;
    const offLink = this.page.getByText('オフに切り替える').first();
    if (!(await offLink.isVisible())) {
      return; // already off
    }
    await this.actThroughDialogs(() => offLink.click());
    await this.htmlBodyTextarea.waitFor();
  }

  /** Puts the account-level Bee default back to where it was. Safe to call when nothing changed. */
  async restoreHtmlEditorIfSwitched(): Promise<void> {
    if (!this.htmlEditorSwitched) {
      return;
    }
    await this.gotoAction('StartEditMail');
    await this.htmlMailRadio.check();
    const onLink = this.page.getByText('オンに切り替える').first();
    if (await onLink.isVisible()) {
      await this.actThroughDialogs(() => onLink.click());
    }
    await this.gotoAction('StartEditMail');
    const restored = await this.page.locator('#html_editor_default').inputValue();
    if (restored !== '2') {
      throw new Error(`HTML editor default is ${restored}, expected 2 (Bee). Restore it by hand: StartEditMail › HTMLメール › オンに切り替える.`);
    }
    this.htmlEditorSwitched = false;
  }

  /** Fills the mandatory STEP 1 fields. From has no default: option 0 is 「選択してください」. */
  async fillMail(input: { subject: string; body: string }): Promise<void> {
    await this.from.selectOption({ index: 1 });

    if (this.isMobileScreen) {
      await this.typeIntoFrame(this.subjectFrame, input.subject);
      await this.typeIntoFrame(this.bodyFrame(0), input.body);
      if (this.variant === 'deco') {
        await this.typeIntoFrame(this.bodyFrame(1), input.body);
      }
      return;
    }

    await this.subjectInput.fill(input.subject);
    if (this.variant === 'html') {
      await this.htmlBodyTextarea.fill(`<p>${input.body}</p>`);
    }
    await this.bodyTextarea.fill(input.body);
  }

  // `fill` needs an <input>/<textarea>/[contenteditable]; the mobile editors are an iframe body whose
  // editability is a document mode, so typing is the dependable way in.
  private async typeIntoFrame(frame: FrameLocator, text: string): Promise<void> {
    const body = frame.locator('body');
    await body.click();
    await this.page.keyboard.type(text);
  }

  /** Current subject, whichever way this screen stores it. */
  async subjectText(): Promise<string> {
    if (this.isMobileScreen) {
      return (await this.subjectFrame.locator('body').innerText()).trim();
    }
    return this.subjectInput.inputValue();
  }

  /** 配信言語 on STEP 1 (テキスト/HTML screens): 0 日本語, 1 繁体字, 2 簡体字, 3 韓国語, 4 その他(UTF-8). */
  async selectDeliveryLanguage(value: string): Promise<void> {
    await this.page.locator('#send_area').selectOption(value);
  }

  /** Stay on STEP 1, or press [次へ] once to reach STEP 2. */
  async advanceToStep(step: 1 | 2): Promise<void> {
    if (step === 2) {
      await this.next();
      await this.confirmHeading.waitFor({ state: 'visible' });
    }
  }

  /** From a filled STEP 1: 次へ through STEP 2, 3 (all shops), the condition screen, to STEP 4. */
  async goToStep4(): Promise<void> {
    await this.next();
    await this.confirmHeading.waitFor({ state: 'visible' });
    await this.next();
    await this.step3Marker.waitFor({ state: 'visible' });
    await this.next();
    await this.step3ConditionMarker.waitFor({ state: 'visible' });
    await this.next();
    await this.step4Marker.waitFor({ state: 'visible' });
  }

  /** STEP 4: type an address and press [テスト送信]. Sends one real test mail. */
  async sendTestMail(address: string, options: { replaceInsertCodes?: boolean } = {}): Promise<void> {
    await this.page.locator('#testaddr').fill(address);
    if (options.replaceInsertCodes) {
      await this.page.locator('#isReplaceCode').check();
    }
    const posted = this.page.waitForResponse((r) => r.request().method() === 'POST');
    await this.actThroughDialogs(() => this.page.locator('#btnTestMail').click());
    await posted;
  }

  /**
   * STEP 4 › R141 — 今すぐ配信 + [本番配信] + OK. SENDS REAL MAIL to every record the earlier steps
   * selected, and leaves a 配信履歴 row that nothing here can remove. Returns the text of the page it
   * lands on.
   */
  async sendNow(): Promise<string> {
    await this.page.locator('#btypeNow').check();
    await this.actThroughDialogs(() => this.page.getByRole('button', { name: '本番配信' }).click());
    return this.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }

  /**
   * R144 — STEP 4: picks 予約配信 for 03:00 on 28 December of the LAST year the form offers, then 本番配信.
   * Books a real scheduled mail far in the future; the caller must delete it (see the `scheduledMail`
   * fixture). Returns the landing page text.
   */
  async scheduleFarAhead(): Promise<string> {
    await this.page.locator('#btypeSchedule').check();
    await this.page.locator('#bYear').selectOption({ index: 2 });
    await this.page.locator('#bMon').selectOption('12');
    await this.page.locator('#bDay').selectOption('28');
    await this.page.locator('#bHour').selectOption('03');
    await this.page.locator('#bMin').selectOption('00');
    await this.actThroughDialogs(() => this.page.getByRole('button', { name: '本番配信' }).click());
    return this.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }

  /**
   * R145 — STEP 4: picks 予約配信 for the instant `when` (its JST minutes must be a multiple of 10, the
   * form's step), then 本番配信. The mail is REALLY SENT at that time to every reader. The form is read in
   * Japan time whatever the time zone of the machine running the test. Returns the landing page text.
   */
  async scheduleAt(when: Date): Promise<string> {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Tokyo',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        hourCycle: 'h23',
      })
        .formatToParts(when)
        .map((part) => [part.type, String(Number(part.value))]),
    );
    await this.page.locator('#btypeSchedule').check();
    await this.page.locator('#bYear').selectOption({ value: parts.year });
    await this.page.locator('#bMon').selectOption({ value: parts.month });
    await this.page.locator('#bDay').selectOption({ value: parts.day });
    await this.page.locator('#bHour').selectOption({ value: parts.hour });
    await this.page.locator('#bMin').selectOption({ value: parts.minute });
    await this.actThroughDialogs(() => this.page.getByRole('button', { name: '本番配信' }).click());
    return this.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }

  async focusSubject(): Promise<void> {
    if (this.isMobileScreen) {
      await this.focusEditor(this.subjectFrame);
    } else {
      await this.subjectInput.click();
    }
  }

  async next(): Promise<void> {
    await this.actThroughDialogs(() => this.nextButton.click());
  }

  async openPcPreview(): Promise<void> {
    await this.pcPreviewLink.click();
    await this.previewDialog.waitFor();
  }

  async openMobilePreview(): Promise<void> {
    await this.mobilePreviewLink.click();
    await this.previewDialog.waitFor();
  }

  /**
   * Opens a preview and returns everything it shows. With a non-Japanese 配信言語, STEP 2 opens the
   * preview in a separate window (MultilingualPreview) instead of the in-page dialog, so both are handled.
   */
  async openPreviewAndRead(kind: 'pc' | 'mobile'): Promise<string> {
    const link = kind === 'pc' ? this.pcPreviewLink : this.mobilePreviewLink;
    const popup = this.page.waitForEvent('popup', { timeout: 15_000 }).catch(() => null);
    const dialog = this.previewDialog
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    // Right after the HTML screen is built the layout can still move, so another link (本文(テキスト)をクリア)
    // may sit over the preview link for a moment: a click that was intercepted did nothing, so retry it.
    for (let attempt = 1; ; attempt++) {
      try {
        await link.click({ timeout: 3_000 });
        break;
      } catch (error) {
        if (attempt >= 4) {
          throw error;
        }
        await this.page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 750)));
      }
    }
    const winner = await Promise.race([popup.then((opened) => ({ opened })), dialog.then(() => ({ opened: null }))]);
    if (winner.opened) {
      await winner.opened.waitForLoadState('load');
      // The multilingual preview shows subject and body in read-only fields, not as page text.
      const text = await winner.opened.evaluate(() =>
        [document.body.innerText, ...[...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')].map((field) => field.value)].join(' '),
      );
      await winner.opened.close();
      return text;
    }
    return (await this.previewSubjectCandidates()).join(' ');
  }

  async closePreview(): Promise<void> {
    await this.previewDialogClose.click();
    await this.previewDialog.waitFor({ state: 'hidden' });
  }

  /**
   * Everything the open preview shows that could hold the subject: its read-only input (PC preview)
   * and the text of any iframe inside it (mobile previews).
   */
  async previewSubjectCandidates(): Promise<string[]> {
    const candidates: string[] = [];
    const inputs = this.previewDialog.locator('input[readonly]');
    for (let i = 0; i < (await inputs.count()); i += 1) {
      candidates.push(await inputs.nth(i).inputValue());
    }
    for (const frame of this.page.frames()) {
      if (frame === this.page.mainFrame()) {
        continue;
      }
      const element = await frame.frameElement().catch(() => null);
      if (element && (await element.isVisible().catch(() => false))) {
        candidates.push(await frame.locator('body').innerText().catch(() => ''));
      }
    }
    return candidates;
  }

  /**
   * STEP 2 shows the subject as page text on テキスト/HTML screens, and inside a read-only preview
   * iframe on 絵文字/デコメ screens, so both are searched.
   */
  async step2ShowsSubject(subject: string): Promise<boolean> {
    if (await this.page.getByText(subject).first().isVisible()) {
      return true;
    }
    for (const frame of this.page.frames()) {
      if (frame === this.page.mainFrame()) {
        continue;
      }
      const element = await frame.frameElement().catch(() => null);
      if (element && (await element.isVisible().catch(() => false))) {
        if ((await frame.locator('body').innerText().catch(() => '')).includes(subject)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * The 「クリックURL設定を表示」 checkboxes on STEP 2: one per body (HTML and テキスト for an HTML mail,
   * デコメ and 絵文字 for a deco mail). Each one reveals its own 全選択 / 全解除 links, so a toggle
   * and the links it controls are paired through their shared label/cell.
   */
  clickUrlCheckboxes(): Locator {
    return this.page.locator('#showUrlByText');
  }

  bulkLinksOf(checkbox: Locator): Locator {
    return checkbox.locator('xpath=ancestor::*[self::label or self::td][1]').getByText('全選択');
  }

  /** The 「現在の対象レコード数」 figure on STEP 3's condition screen. */
  async targetRecordCountValue(): Promise<number> {
    const text = await this.targetRecordCount.innerText();
    const match = /現在の対象レコード数\s*(\d+)\s*件/.exec(text);
    if (!match?.[1]) {
      throw new Error(`Could not read the target record count from: ${text}`);
    }
    return Number(match[1]);
  }

  /**
   * How many of the tenant's `total` records this mail type can reach with every shop selected and no
   * extra condition: all of them for テキスト/HTML, anywhere from none to all for 絵文字/デコメ (only
   * records with a mobile-carrier address count).
   */
  reachableRecordRange(total: number): { min: number; max: number } {
    return { min: this.isMobileScreen ? 0 : total, max: total };
  }

  async tenantRecordTotal(): Promise<number> {
    const match = /\d+/.exec(await this.totalRecordsBadge.innerText());
    if (!match) {
      throw new Error('Could not read the tenant record total from the header band.');
    }
    return Number(match[0]);
  }

  /** STEP 3 › R123 — chooses 店舗を選択して配信 and moves the named shops into 選択した店舗. */
  async selectShops(shopNames: string[]): Promise<void> {
    await this.page.getByRole('radio', { name: '店舗を選択して配信' }).check();
    await this.page.locator('#shopList').selectOption(shopNames.map((label) => ({ label })));
    await this.page.locator('a[onclick*="selecteShop(true)"]').click();
    await this.page.locator('#selectedShop option').nth(shopNames.length - 1).waitFor({ state: 'attached' });
  }

  /** Shop names offered on STEP 3 (店舗を選択して配信). */
  async offeredShopNames(): Promise<string[]> {
    await this.page.getByRole('radio', { name: '店舗を選択して配信' }).check();
    return (await this.page.locator('#shopList option').allTextContents()).map((name) => name.trim());
  }

  /** R7 — opens the テンプレート panel and inserts the first real template of 本部専用. */
  async insertFirstTemplate(): Promise<void> {
    await this.templatePanelToggle.click();
    await this.templateCategory.selectOption({ label: '本部専用' });
    // The list loads after the category is chosen, and may open with a "-----" placeholder (the
    // 絵文字/デコメ list does not): wait for the first real template and pick it by name.
    const real = this.templateSelect.locator('option').filter({ hasNotText: /^s*-+s*$/ }).first();
    await real.waitFor({ state: 'attached' });
    const first = (await real.textContent())?.trim() ?? '';
    await this.templateSelect.selectOption({ label: first });
    await this.actThroughDialogs(() => this.templateInsertButton.click());
  }

  /**
   * R14/R25 — fills 本文（テキスト） with `text`, presses 文字数カウント and returns the number shown next
   * to it. The app counts a full-width character as 1 and a half-width one as 0.5, rounded up.
   */
  async countCharacters(text: string): Promise<string> {
    await this.bodyTextarea.fill(text);
    await this.page.locator('input[name=charCount]').click();
    return this.page.locator('#textBodyCount').inputValue();
  }

  /** Current 本文（テキスト） of a text or HTML mail (the plain-text part, #body). */
  async bodyText(): Promise<string> {
    return this.bodyTextarea.inputValue();
  }

  /** R12 — puts the cursor in 本文（テキスト）, then inserts the second 差し込みコード (お名前). */
  async insertCodeIntoBody(): Promise<string> {
    if (!(await this.codeSelect.isVisible())) {
      await this.codePanelToggle.click();
    }
    await this.codeSelect.selectOption({ index: 1 });
    const code = (await this.codeSelect.inputValue()).trim();
    await this.bodyTextarea.click();
    await this.codeInsertButton.click();
    return code;
  }

  /** R13 — puts the cursor in 本文（テキスト）, then inserts 解除フォームURL(共通). */
  async insertCancelAllUrlIntoBody(): Promise<void> {
    await this.bodyTextarea.click();
    await this.cancelAllUrlInsertButton.click();
  }

  /** R21/R22 — inserts the named template of 本部専用 (it also fills the HTML body when Bee is off). */
  async insertTemplateByLabel(label: string): Promise<void> {
    await this.templatePanelToggle.click();
    await this.templateCategory.selectOption({ label: '本部専用' });
    await this.templateSelect.selectOption({ label });
    await this.actThroughDialogs(() => this.templateInsertButton.click());
  }

  /** Current 本文（HTML） of an HTML mail with Bee switched off. */
  async htmlBodyText(): Promise<string> {
    return this.htmlBodyTextarea.inputValue();
  }

  /** R23 — puts the cursor in 本文（HTML）, then inserts the first 差し込みコード (メールアドレス). */
  async insertCodeIntoHtmlBody(): Promise<string> {
    if (!(await this.codeSelect.isVisible())) {
      await this.codePanelToggle.click();
    }
    await this.codeSelect.selectOption({ index: 0 });
    const code = (await this.codeSelect.inputValue()).trim();
    await this.htmlBodyTextarea.click();
    await this.codeInsertButton.click();
    return code;
  }

  /** R24 — puts the cursor in 本文（HTML）, then inserts 解除フォームURL(共通), optionally wrapped in an <a> tag. */
  async insertCancelAllUrlIntoHtmlBody(options: { asAnchor?: boolean } = {}): Promise<void> {
    await this.htmlBodyTextarea.click();
    await (options.asAnchor ? this.page.locator('#cancel_all_url_a_btn') : this.cancelAllUrlInsertButton).click();
  }

  /** Text of one of the visible body editors of a 絵文字/デコメ mail (0 = the first one shown). */
  async mobileBodyText(index = 0): Promise<string> {
    return (await this.bodyFrame(index).locator('body').innerText()).trim();
  }

  /**
   * Puts the cursor in a 絵文字/デコメ editor iframe. The app learns which field is "current" from a
   * `focus` event on the iframe's <body> (setFocused → targetId), and in Chromium a real click does
   * not raise it there: 挿入 then silently does nothing. So the click is followed by that event.
   * Whether a person clicking in a real browser gets it is NOT established — see R8/R37/R38 notes.
   */
  private async focusEditor(frame: FrameLocator): Promise<void> {
    const body = frame.locator('body');
    await body.click();
    await body.dispatchEvent('focus');
  }

  /** HTML of a visible 絵文字/デコメ body editor (emoji are <img> tags there). */
  async mobileBodyHtml(index = 0): Promise<string> {
    return this.bodyFrame(index).locator('body').innerHTML();
  }

  /**
   * R41 — opens the 絵文字 picker from the デコメ body toolbar and picks the first emoji. The picker is
   * one sprite image with an image map, so the pick is a click at a position on the sheet.
   */
  async insertEmojiIntoDecoBody(): Promise<void> {
    await this.focusEditor(this.bodyFrame(0));
    await this.page.locator('img.mobile-body-button-img[alt="絵文字"]').first().click();
    await this.page.locator('.emoji-selector-list:visible img[usemap]').first().click({ position: { x: 9, y: 9 } });
  }

  /** R43 — opens 画像の挿入 from the デコメ body toolbar and picks the image called `imageName`. */
  async insertDecomeImageIntoBody(imageName: string): Promise<void> {
    await this.focusEditor(this.bodyFrame(0));
    await this.page.locator('img.mobile-body-button-img[alt="画像"]').first().click();
    await this.page.locator(`.img-selector-item[title="${imageName}"] img`).click();
  }

  /**
   * R42 — opens デコメ絵文字 from the デコメ body toolbar and picks the one called `name`. With none registered
   * the button only raises an alert (「デコメ絵文字が登録されていません」); a 20×20 image counts as one.
   */
  async insertDecomeEmojiIntoBody(name: string): Promise<void> {
    await this.focusEditor(this.bodyFrame(0));
    await this.page.locator('img.mobile-body-button-img[alt="デコメ絵文字"]:visible').first().click();
    await this.page.locator(`.img-selector-item[title="${name}"] img`).click();
  }

  /** R47 — opens 画像の挿入 and reports whether an image called `imageName` is offered for selection. */
  async decomeImageIsOffered(imageName: string): Promise<boolean> {
    await this.focusEditor(this.bodyFrame(0));
    await this.page.locator('img.mobile-body-button-img[alt="画像"]').first().click();
    // The picker is built from the image list when it opens; wait for it before counting.
    await this.page.locator('.img-selector-item').first().waitFor({ state: 'attached', timeout: 5_000 }).catch(() => undefined);
    return (await this.page.locator(`.img-selector-item[title="${imageName}"]`).count()) > 0;
  }

  /**
   * 本文（絵文字メール） is the only body of the 絵文字 screen and the SECOND body of the デコメ screen
   * (the plain fallback under the deco body). Rows 29–34 of the sheet address it on both.
   */
  private get plainBodyIndex(): number {
    return this.variant === 'deco' ? 1 : 0;
  }

  /** R32 — types into 本文（絵文字メール） (the second body on the デコメ screen). */
  async typeIntoPlainBody(text: string): Promise<void> {
    await this.typeIntoFrame(this.bodyFrame(this.plainBodyIndex), text);
  }

  /** R39 — types into 本文（デコメール） (the first body on the デコメ screen). */
  async typeIntoDecoBody(text: string): Promise<void> {
    await this.typeIntoFrame(this.bodyFrame(0), text);
  }

  async plainBodyText(): Promise<string> {
    return this.mobileBodyText(this.plainBodyIndex);
  }

  async plainBodyHtml(): Promise<string> {
    return this.mobileBodyHtml(this.plainBodyIndex);
  }

  /** R29–R31, R34 helpers: the cursor goes into 本文（絵文字メール） first, as 挿入 acts on the focused editor. */
  async insertCodeIntoPlainBody(): Promise<string> {
    if (!(await this.codeSelect.isVisible())) {
      await this.codePanelToggle.click();
    }
    await this.codeSelect.selectOption({ index: 1 });
    const code = (await this.codeSelect.inputValue()).trim();
    await this.focusEditor(this.bodyFrame(this.plainBodyIndex));
    await this.codeInsertButton.click();
    return code;
  }

  async insertCancelAllUrlIntoPlainBody(): Promise<void> {
    await this.focusEditor(this.bodyFrame(this.plainBodyIndex));
    await this.cancelAllUrlInsertButton.click();
  }

  async insertEmojiIntoPlainBody(): Promise<void> {
    await this.focusEditor(this.bodyFrame(this.plainBodyIndex));
    // The デコメ screen has a 絵文字 button on each body toolbar; the plain body's is the second.
    await this.page.locator('img.mobile-body-button-img[alt="絵文字"]:visible').nth(this.plainBodyIndex).click();
    await this.page.locator('.emoji-selector-list:visible img[usemap]').first().click({ position: { x: 9, y: 9 } });
  }

  /** R9 — opens the 絵文字 picker of the 件名 toolbar and picks the first emoji. */
  async insertEmojiIntoSubject(): Promise<void> {
    await this.focusEditor(this.subjectFrame);
    await this.page.locator('img.mobile-subject-button-img[alt="絵文字"]').first().click();
    await this.page.locator('.emoji-selector-list:visible img[usemap]').first().click({ position: { x: 9, y: 9 } });
  }

  async subjectHtml(): Promise<string> {
    return this.subjectFrame.locator('body').innerHTML();
  }

  /** R37 — puts the cursor in the デコメ body, then inserts the second 差し込みコード (お名前). */
  async insertCodeIntoDecoBody(): Promise<string> {
    if (!(await this.codeSelect.isVisible())) {
      await this.codePanelToggle.click();
    }
    await this.codeSelect.selectOption({ index: 1 });
    const code = (await this.codeSelect.inputValue()).trim();
    await this.focusEditor(this.bodyFrame(0));
    await this.codeInsertButton.click();
    return code;
  }

  /** R38 — puts the cursor in the デコメ body, then inserts 解除フォームURL(共通). */
  async insertCancelAllUrlIntoDecoBody(): Promise<void> {
    await this.focusEditor(this.bodyFrame(0));
    await this.cancelAllUrlInsertButton.click();
  }

  /** R8 — puts the cursor in the subject, then inserts the second 差し込みコード (お名前). */
  async insertCodeIntoSubject(): Promise<string> {
    await this.codePanelToggle.click();
    await this.codeSelect.selectOption({ index: 1 });
    const code = (await this.codeSelect.inputValue()).trim();
    await this.focusSubject();
    await this.codeInsertButton.click();
    return code;
  }
}
