import type { Locator, Page } from '@playwright/test';

import { TENANT_BASE_URL } from '@config/env';

/**
 * Tenant login screen (`template/ja_JP/Login_haihai.tpl`).
 *
 * Locators come from two sources that agree: the live HTML of the test environment and the
 * template in haihai-dev (`Login_haihai.tpl:24-32`). The form carries proper `<label for>`
 * elements, so getByLabel works and there is no need to reach for ids.
 */
export class LoginPage {
  readonly page: Page;
  readonly loginIdInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly forgotPasswordLink: Locator;
  /** The login form itself. Still seeing it means we never got inside. */
  readonly form: Locator;

  constructor(page: Page) {
    this.page = page;
    this.loginIdInput = page.getByLabel('ログインID');
    this.passwordInput = page.getByLabel('パスワード');
    this.submitButton = page.getByRole('button', { name: 'ログイン' });
    this.forgotPasswordLink = page.getByRole('link', { name: 'パスワードを忘れた方はこちら' });
    this.form = page.locator('#loginForm');
  }

  async goto(): Promise<void> {
    await this.page.goto(new URL('index.php', TENANT_BASE_URL).toString());
  }

  /**
   * Fills the form and submits it.
   *
   * This has to go through the real form rather than a raw POST: the template embeds a
   * `uniqid` token that Ethna uses to block double submits (`Ethna_Util::isDuplicatePost`),
   * and that token changes on every page load.
   */
  async login(loginId: string, password: string): Promise<void> {
    await this.loginIdInput.fill(loginId);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }
}
