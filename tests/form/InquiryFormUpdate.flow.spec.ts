import { expect, test } from '@fixtures/index';
import { COMPLETION_TYPE } from '@pages/form/inquiry-form-design.page';
import { PublicInquiryFormPage } from '@pages/form/public-inquiry-form.page';

/**
 * Manual module 17 item 2 — updating a form that is already published.
 *
 * Step 14's 配布資料 attachment is left out: the repo carries no fixture file to upload.
 */
const DESIGN = {
  agreementName: '個人情報の取り扱いについて',
  agreementUrl: 'https://www.rakus.co.jp/',
  submitLabel: '送信する', // [Screenshot: rendered form, src/pages/form/public-inquiry-form.page.ts:33]
  buttonColor: '#0056b3',
  backgroundColor: '#ffffff',
  completionMessage: 'ご回答ありがとうございました。',
};

const REDIRECT_TARGET = 'https://www.rakus.co.jp/'; // [Sheet:重要機能テスト第7版 row581]

test.describe('inquiry form update', () => {
  test('a published form redirects on answer, and edits reach visitors only after フォームを更新', async ({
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

    const formName = `${dataNamespace}_form17b`;
    const email = `${dataNamespace}_update@example.com`;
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

    await inquiryFormDetail.unpublish();
    expect(await inquiryFormDetail.status()).toBe('非公開'); // [Sheet:重要機能テスト第7版 row575]

    await inquiryFormDesign.goto(formId);
    await inquiryFormDesign.fillAndSave({
      ...DESIGN,
      completionType: COMPLETION_TYPE.redirect,
      redirectUrl: REDIRECT_TARGET,
    });

    await inquiryFormDetail.goto(formId);
    await inquiryFormDetail.publish();
    expect(await inquiryFormDetail.status()).toBe('公開'); // [Sheet:重要機能テスト第7版 row582]

    const publicUrl = await inquiryFormDetail.publicUrl();

    const visitorContext = await browser.newContext({ ignoreHTTPSErrors: true, storageState: undefined });
    try {
      const visitorPage = await visitorContext.newPage();
      const publicForm = new PublicInquiryFormPage(visitorPage);
      await publicForm.goto(publicUrl);

      await publicForm.consentCheckbox.check();
      await publicForm.submitButton.click();
      await expect(publicForm.errorMessage).toBeVisible(); // [Sheet:重要機能テスト第7版 row588]
      expect(visitorPage.url()).toContain('/hai2form/');

      await publicForm.emailField.fill(email);
      await publicForm.submitButton.click();
      await expect(visitorPage).toHaveURL(/rakus\.co\.jp/, { timeout: 30_000 }); // [Sheet:重要機能テスト第7版 row589]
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
      .toBe(1); // [Sheet:重要機能テスト第7版 row593]

    await inquiryFormDesign.goto(formId);
    await inquiryFormDesign.fillAndSave({ ...DESIGN, completionType: COMPLETION_TYPE.showScreen });

    await inquiryFormDetail.goto(formId);
    await expect(inquiryFormDetail.staleWarning).toBeVisible(); // [Sheet:重要機能テスト第7版 row596]
    await expect(inquiryFormDetail.updateFormLink).toBeVisible();

    await inquiryFormDetail.updateFormLink.click();
    await inquiryFormDetail.goto(formId);
    await expect(inquiryFormDetail.staleWarning).toBeHidden(); // [Sheet:重要機能テスト第7版 row597]

    await inquiryFormDetail.unpublish();
  });
});
