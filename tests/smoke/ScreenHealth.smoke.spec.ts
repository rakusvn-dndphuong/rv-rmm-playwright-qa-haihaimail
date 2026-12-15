import { GLOBAL_NAV, type GlobalNavKey } from '@components/global-nav';
import { actionUrl } from '@config/env';
import { expect, test } from '@fixtures/index';

/**
 * Opens every top-level screen and checks it actually renders behind the session.
 *
 * This is the canary for the whole suite. When a release renames an action or the shared session
 * stops working, this fails first and points straight at the screen, instead of a feature spec
 * failing later for reasons that look unrelated.
 */
test.describe('screen health', () => {
  for (const key of Object.keys(GLOBAL_NAV) as GlobalNavKey[]) {
    const { action, label } = GLOBAL_NAV[key];

    test(`${action} (${label}) renders for an authenticated session`, async ({ page, loginPage, globalNav }) => {
      const response = await page.goto(actionUrl(action));

      expect(response?.status()).toBe(200);
      await expect(loginPage.form).toBeHidden();
      await expect(page.locator('main.contents').first()).toBeVisible();
      await expect(globalNav.item(key)).toBeVisible();
    });
  }
});
