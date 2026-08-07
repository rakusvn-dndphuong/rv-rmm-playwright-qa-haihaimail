import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { PublicInquiryFormPage } from '@pages/form/public-inquiry-form.page';
import { writeCsvFile } from '@utils/csv';

/**
 * Manual case 1.顧客登録 #2 — registration through a form.
 *
 * A real end-to-end pass: a visitor with no session fills the public form on port 8002, and the
 * address shows up as a customer record in the admin UI. The record is removed afterwards so the
 * tenant is left as it was found.
 */
test.describe('inquiry form registration', () => {
  test('a visitor submitting the public form becomes a customer record', async ({
    browser,
    inquiryFormList,
    inquiryFormDetail,
    customerList,
    csvWizard,
    dataNamespace,
  }, testInfo) => {
    test.slow();

    const email = `${dataNamespace}_form@example.com`;

    await inquiryFormList.goto();
    const formNames = await inquiryFormList.formNames();
    expect(formNames.length).toBeGreaterThan(0);

    await inquiryFormList.openForm(formNames[0] ?? '');
    const publicUrl = await inquiryFormDetail.publicUrl();
    expect(publicUrl).toMatch(/:8002\/hai2form\/[0-9a-f-]{36}$/);

    // A visitor has no session. Use a clean context so the tenant login cannot leak into the
    // public page, and keep ignoreHTTPSErrors — port 8002 serves a self-signed cert too.
    const visitorContext = await browser.newContext({ ignoreHTTPSErrors: true, storageState: undefined });
    try {
      const publicForm = new PublicInquiryFormPage(await visitorContext.newPage());
      await publicForm.goto(publicUrl);

      // Submitting is blocked until consent is given — a fill-and-click test would silently
      // do nothing here.
      await expect(publicForm.submitButton).toBeDisabled();

      await publicForm.register(email);
      await expect(publicForm.submitButton).toBeHidden();
    } finally {
      await visitorContext.close();
    }

    await expect
      .poll(
        async () => {
          await customerList.searchFor(email);
          return customerList.rowByEmail(email).count();
        },
        { timeout: 60_000, intervals: [2_000, 3_000, 5_000] },
      )
      .toBeGreaterThan(0);

    // Put the tenant back: remove the record this test created.
    const csvPath = writeCsvFile(
      testInfo.outputPath('form-registration-cleanup.csv'),
      [CUSTOMER_FIELD.mailAddress],
      [[email]],
    );

    await csvWizard.goto();
    await csvWizard.chooseBulkDelete();
    await csvWizard.uploadFile(csvPath);
    await csvWizard.deleteSkipHeaderCheckbox.check();
    await csvWizard.submitDelete();

    await expect
      .poll(
        async () => {
          await customerList.searchFor(email);
          return customerList.rowByEmail(email).count();
        },
        { timeout: 60_000, intervals: [2_000, 3_000, 5_000] },
      )
      .toBe(0);
  });
});
