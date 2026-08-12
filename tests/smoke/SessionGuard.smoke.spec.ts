import { CustomerListPage } from '@pages/customer/customer-list.page';
import { expect, test } from '@fixtures/index';

/**
 * Proof that the navigation guard tells the two failures apart, rather than merely existing.
 *
 * Both of these used to surface as "locator resolved to 0 elements" somewhere downstream, which
 * says nothing about the cause. The first case is the expensive one: a run whose session died
 * mid-way failed 54 tests and took an hour to bisect.
 */
test.describe('navigation guard', () => {
  test('a lost session is named as such, and a bad action is not confused with it', async ({
    browser,
    customerList,
  }) => {
    // An empty storage state has to be spelled out. A context made inside the runner inherits the
    // project's `use`, so `browser.newContext()` on its own arrives carrying HaihaiSESSID and
    // walks straight into the tenant — measured, after this assertion first passed for the wrong
    // reason.
    const anonymous = await browser.newContext({
      ignoreHTTPSErrors: true,
      storageState: { cookies: [], origins: [] },
    });
    try {
      const asStranger = new CustomerListPage(await anonymous.newPage());
      await expect(asStranger.goto()).rejects.toThrow(/login screen/);
    } finally {
      await anonymous.close();
    }

    // Same guard, valid session, an action the app does not have. A different message, because it
    // is a different mistake — and the fix for one would waste an afternoon on the other.
    // [Screenshot: live tenant 2026-08-12, index.php?action=NoSuchScreenXyz renders div.fw-mg20]
    await expect(customerList.gotoAction('NoSuchScreenXyz')).rejects.toThrow(/ページが見つかりません/);

    // And the case that must stay quiet, or the guard would fail every good test in the suite.
    await expect(customerList.goto()).resolves.toBeUndefined();
  });
});
