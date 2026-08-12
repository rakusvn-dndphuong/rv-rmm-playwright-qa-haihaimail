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
    // The storage state has to be answered for, one way or the other. A context made inside the
    // runner inherits the project's `use`, so `browser.newContext({ ignoreHTTPSErrors: true })`
    // walks straight into the tenant as TTAccount02 — which is how this assertion first passed
    // for the wrong reason. Passing `undefined` is enough to opt out; this spells it out because
    // the difference between the two is worth being unable to miss.
    //
    // Cookies are no help in telling them apart: the server hands a HaihaiSESSID to a visitor who
    // has never logged in, so its presence says nothing. Reaching the admin UI is the signal.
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
