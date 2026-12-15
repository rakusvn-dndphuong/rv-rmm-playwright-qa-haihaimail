import { expect, test } from '@fixtures/index';
import { PublicInquiryFormPage } from '@pages/form/public-inquiry-form.page';

/**
 * Manual module 17 — 問い合わせフォーム管理, create through to a counted answer.
 *
 * The manual module reuses forms across runs and never removes them. This one builds its own form,
 * publishes it, answers it, and deletes it in teardown — deleting a form takes its answers with it,
 * which is the only way this suite can undo a submission at all.
 *
 * Two things from the module stay out. 通知設定 and サンクスメール are configurable but their only
 * observable effect is a delivered mail, which no test here can read. フォーム表示回数 is left
 * unasserted because the sheet itself puts a five-minute lag on it (row 572); 回答数 is checked
 * instead.
 */
const DESIGN = {
  agreementName: '個人情報の取り扱いについて',
  agreementUrl: 'https://www.rakus.co.jp/',
  submitLabel: '送信する',
  buttonColor: '#0056b3',
  backgroundColor: '#ffffff',
  completionMessage: 'ご回答ありがとうございました。',
};

test.describe('inquiry form lifecycle', () => {
  test('a new form is created unpublished, publishes, counts one answer, and is removed', async ({
    browser,
    inquiryFormList,
    inquiryFormDetail,
    inquiryFormEdit,
    inquiryFormDesign,
    inquiryForms,
    customerRecords,
    dataNamespace,
  }) => {
    test.slow();

    const formName = `${dataNamespace}_form17`;
    const email = `${dataNamespace}_answer@example.com`;
    customerRecords.track(email);

    await inquiryFormEdit.gotoCreate();
    await inquiryFormEdit.save(formName);

    await inquiryFormList.goto();
    const formId = await inquiryFormList.formId(formName);
    // Tracked as soon as the id exists, so teardown removes it even if the rest fails.
    inquiryForms.track(formId);

    expect(await inquiryFormList.statusOf(formName)).toBe('非公開');
    expect(await inquiryFormList.countsFor(formName)).toEqual({ views: 0, answers: 0 });

    // A form arrives with no display items — 表示項目/デザイン has six required fields and the
    // form cannot take an answer until they are filled.
    await inquiryFormDesign.goto(formId);
    await inquiryFormDesign.fillAndSave(DESIGN);

    await inquiryFormDetail.goto(formId);
    expect(await inquiryFormDetail.status()).toBe('非公開');
    await inquiryFormDetail.publish();
    expect(await inquiryFormDetail.status()).toBe('公開');

    const publicUrl = await inquiryFormDetail.publicUrl();

    // A visitor has no session; a clean context keeps the tenant login out of the public page.
    const visitorContext = await browser.newContext({ ignoreHTTPSErrors: true, storageState: undefined });
    try {
      const publicForm = new PublicInquiryFormPage(await visitorContext.newPage());
      await publicForm.goto(publicUrl);

      // Consent alone is not enough to submit — the address is required, and the form says so
      // rather than silently accepting an empty answer.
      await publicForm.consentCheckbox.check();
      await publicForm.submitButton.click();
      await expect(publicForm.errorMessage).toBeVisible(); // [Sheet:重要機能テスト第7版 row566]
      await expect(publicForm.submitButton).toBeVisible();

      await publicForm.emailField.fill(email);
      await publicForm.submitButton.click();
      await expect(publicForm.submitButton).toBeHidden();
    } finally {
      await visitorContext.close();
    }

    await expect
      .poll(
        async () => {
          await inquiryFormList.goto();
          return (await inquiryFormList.countsFor(formName)).answers;
        },
        { timeout: 60_000, intervals: [2_000, 3_000, 5_000] },
      )
      .toBe(1); // [Sheet:重要機能テスト第7版 row573]
  });
});
