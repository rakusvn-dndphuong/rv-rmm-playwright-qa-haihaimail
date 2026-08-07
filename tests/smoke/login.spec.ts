import { GLOBAL_NAV, type GlobalNavKey } from '@components/global-nav';
import { TENANT_BASE_URL, actionUrl } from '@config/env';
import { expect, test } from '@fixtures/index';
import { LoginPage } from '@pages/login.page';

test.describe('authentication', () => {
  test('stored session reaches the tenant home without logging in again', async ({ page, loginPage, globalNav }) => {
    // A bare `index.php` always renders the login screen, live session or not — go by action.
    await page.goto(actionUrl(GLOBAL_NAV.home.action));

    await expect(loginPage.form).toBeHidden();
    await expect(globalNav.item('home')).toBeVisible();
  });

  test('global navigation exposes all twelve top-level sections', async ({ page, globalNav }) => {
    await page.goto(actionUrl(GLOBAL_NAV.home.action));

    for (const key of Object.keys(GLOBAL_NAV) as GlobalNavKey[]) {
      await expect(globalNav.item(key)).toBeVisible();
    }
  });

  test('login page renders its Japanese labels', async ({ browser }) => {
    // Clean context with no storage state, so we actually land on the login screen.
    const context = await browser.newContext({ ignoreHTTPSErrors: true, storageState: undefined });
    const page = await context.newPage();
    const loginPage = new LoginPage(page);

    await loginPage.goto();

    await expect(loginPage.form).toBeVisible();
    await expect(loginPage.loginIdInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.submitButton).toBeVisible();
    await expect(page).toHaveURL(new URL('index.php', TENANT_BASE_URL).toString());

    await context.close();
  });
});
