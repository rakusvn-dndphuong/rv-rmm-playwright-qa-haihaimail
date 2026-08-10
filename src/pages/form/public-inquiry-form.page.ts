import type { FrameLocator, Locator, Page } from '@playwright/test';

/**
 * The public page a visitor fills in: `https://<host>:8002/hai2form/<uuid>`.
 *
 * Deliberately not a BasePage. This is a different origin from the admin UI (port 8002), needs
 * no login, and shares none of the Smarty layout — `main.contents` and `gotoAction()` are
 * meaningless here.
 *
 * Everything lives inside an `<iframe srcdoc>` that mounts a Vue app. Locators against the top
 * document find nothing at all: `document.body.innerText` there is empty. So every field goes
 * through the frame.
 */
export class PublicInquiryFormPage {
  readonly page: Page;
  readonly frame: FrameLocator;

  readonly app: Locator;
  /** `cust_prop_-4` is the customer-database property id for メールアドレス. */
  readonly emailField: Locator;
  readonly consentCheckbox: Locator;
  readonly submitButton: Locator;
  /** Shown in place of navigating away when a required field was left empty. */
  readonly errorMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.frame = page.frameLocator('iframe[id^="js-inquiry-form__iframe"]');

    this.app = this.frame.locator('#js-inquiry-form__app');
    this.emailField = this.frame.locator('#cust_prop_-4');
    this.consentCheckbox = this.frame.getByRole('checkbox', { name: '同意する' });
    this.submitButton = this.frame.getByRole('button', { name: '送信する' });
    this.errorMessage = this.frame.getByText('入力内容にエラーがあります。');
  }

  /**
   * Opens the form and waits for the Vue app inside the frame.
   *
   * Waiting on `networkidle` at the top level is not enough — the app mounts after its own
   * fetch resolves, and the page also pulls fonts from Google, which never settles on a runner
   * without egress.
   */
  async goto(publicUrl: string): Promise<void> {
    await this.page.goto(publicUrl);
    await this.submitButton.waitFor({ state: 'visible' });
  }

  /**
   * Fills the address and submits.
   *
   * `fill` rather than `pressSequentially` because fields arrive pre-populated from the
   * backend's defaultValue and typing would append to that. The consent checkbox is not ticked
   * by default and the submit button stays disabled until it is — click without it and nothing
   * happens, silently.
   */
  async register(email: string): Promise<void> {
    await this.emailField.fill(email);
    await this.consentCheckbox.check();
    await this.submitButton.click();
  }
}
