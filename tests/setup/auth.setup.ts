import { STORAGE_STATE, env } from '@config/env';
import { expect, test as setup } from '@fixtures/index';

/**
 * Logs in exactly once for the whole suite and saves the session to disk.
 *
 * Workers must not log in on their own. The app locks an account after 1-5 bad passwords and
 * the lock lasts anywhere from 15 minutes to 24 hours (`LoginAction.class.php`, the
 * `AccountLockSetting` screen). Several workers hammering the login form is the fastest way to
 * lose the test environment for the day.
 */
setup('authenticate tenant user', async ({ page, loginPage }) => {
  await loginPage.goto();
  await expect(loginPage.form).toBeVisible();

  await loginPage.login(env.username, env.password);

  // A vanished login form is the reliable signal that we got in — a failed login re-renders
  // the same screen with an error message rather than navigating anywhere.
  await expect(loginPage.form).toBeHidden();

  await page.context().storageState({ path: STORAGE_STATE });
});
