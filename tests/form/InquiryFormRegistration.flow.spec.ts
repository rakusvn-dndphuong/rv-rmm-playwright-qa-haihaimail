import { expect, test } from '@fixtures/index';
import { PublicInquiryFormPage } from '@pages/form/public-inquiry-form.page';

/**
 * Manual case 1.顧客登録 #2 — registration through a form.
 *
 * Builds its own form rather than answering a shared one: an answer cannot be deleted, so the form
 * is the only removable unit.
 */
const DESIGN = {
  agreementName: '個人情報の取り扱いについて',
  agreementUrl: 'https://www.rakus.co.jp/',
  submitLabel: '送信する', // [Screenshot: rendered form, src/pages/form/public-inquiry-form.page.ts:33]
  buttonColor: '#0056b3',
  backgroundColor: '#ffffff',
  completionMessage: 'ご回答ありがとうございました。',
};

test.describe('inquiry form registration', () => {
  test('a visitor submitting the public form becomes a customer record', async ({
    browser,
    inquiryFormList,
    inquiryFormDetail,
    inquiryFormEdit,
    inquiryFormDesign,
    inquiryForms,
    customerList,
    customerRecords,
    dataNamespace,
  }) => {
    test.slow();

    const formName = `${dataNamespace}_form01`;
    const email = `${dataNamespace}_form@example.com`;
    customerRecords.track(email);

    await inquiryFormEdit.gotoCreate();
    await inquiryFormEdit.save(formName);

    await inquiryFormList.goto();
    const formId = await inquiryFormList.formId(formName);
    inquiryForms.track(formId);

    await inquiryFormDesign.goto(formId);
    await inquiryFormDesign.fillAndSave(DESIGN);

    await inquiryFormDetail.goto(formId);
    await inquiryFormDetail.publish();
    expect(await inquiryFormDetail.status()).toBe('公開'); // [Screenshot: 状態 badge, src/pages/form/inquiry-form-list.page.ts:23]

    const publicUrl = await inquiryFormDetail.publicUrl();
    expect(publicUrl).toMatch(/:8002\/hai2form\/[0-9a-f-]{36}$/);

    const visitorContext = await browser.newContext({ ignoreHTTPSErrors: true, storageState: undefined });
    try {
      const publicForm = new PublicInquiryFormPage(await visitorContext.newPage());
      await publicForm.goto(publicUrl);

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
  });
});
