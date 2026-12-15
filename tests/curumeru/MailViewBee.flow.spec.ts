import { expect, test } from '@fixtures/curumeru';
import { registeredReaderAddress, waitForMail } from '@mail/imap';
import { CuruBeeMailPage } from '@pages/curumeru/bee-mail.page';

/**
 * クルメル v4.4 全機能テスト仕様書 — tab `1. メール配信_DB`, Bee Editor mail (HTML, レスポンシブ対応エディタ).
 * Rows: 27 (HTMLデザイン集), 209–212 (メール閲覧), 217 (読者情報 › 配信メール › 形式).
 *
 * Bee stays ON (the account baseline), so unlike the `html` variant of MailCreateWizard this spec
 * changes no account setting. R27 is read-only. The other two tests PRESS 本番配信 once each: a real
 * mail to every reader and a 配信履歴 row that E2E cannot remove. Mail IDs are looked up by a unique
 * subject, never assumed.
 *
 * Reading of the sheet (flagged in column W): "system default template" is a design of the
 * HTMLデザイン集 dialog; "user-created template" is the tenant's own Bee template in 本部専用.
 */
const USER_TEMPLATE = 'Template Bee editor v4.5 (without system template)';
const HTML_FORMAT_LABEL = 'HTML （レスポンシブ対応エディタ）';
const flatten = (s: string): string => s.replace(/\s+/g, ' ').trim();
// What a reader sees of an HTML mail: tags dropped, whitespace collapsed.
const visibleText = (html: string): string => flatten(html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' '));

test.describe('メール配信(DB) › Bee Editor mail', () => {
  test('R27 [HTML]: [HTMLデザイン集] inserts the chosen design into 本文（HTML）', async ({ page }) => {
    const bee = new CuruBeeMailPage(page);
    await bee.start();

    await bee.chooseSystemDesign(1);

    expect(flatten(await bee.bodyFrameText())).toContain('こんにちは。株式会社〇〇の〇〇です。');
    expect(await bee.responsiveJsonLength()).toBeGreaterThan(0);
  });

  test('R209/R210/R217 [HTML]: a mail built from a system design shows correctly in メール閲覧 and 読者情報', async ({ page }) => {
    const bee = new CuruBeeMailPage(page);
    const unique = `e2e-bee-sys-${Date.now()}`;
    const text = 'e2e bee text body';
    await bee.start();
    await bee.fillSubjectAndText(unique, text);
    await bee.chooseSystemDesign(1);
    const editorBody = flatten(await bee.bodyFrameText());

    expect(await bee.sendToEveryone()).toContain('メールの配信を開始しました');
    const mid = await bee.mailIdBySubject(unique);

    await test.step('R209: 本文（HTML） is displayed as built', async () => {
      const view = await bee.viewMail(mid);
      expect(view.htmlBody).toBe(editorBody);
    });
    await test.step('R210: what was entered on the creation screen is displayed', async () => {
      const view = await bee.viewMail(mid);
      expect(view.screen).toContain(unique);
      expect(view.screen).toContain('メール形式 HTML');
      expect(view.screen).toContain('配信先店舗 すべての店舗');
      expect(view.textBody).toBe(text);
    });
    await test.step('R217: 読者情報 › 配信メール › 形式 shows HTML（レスポンシブ対応エディタ）', async () => {
      const row = await bee.readerMailRow(1, mid);
      expect(row).not.toBeNull();
      expect(row).toContain(unique);
      expect(row).toContain(HTML_FORMAT_LABEL);
    });
    await test.step('the reader received it', async () => {
      const mail = await waitForMail(unique, 40_000);
      expect(mail.to).toContain(registeredReaderAddress().split('@')[1]);
      expect(flatten(mail.html)).toContain('こんにちは。株式会社〇〇の〇〇です。');
      // R137/R154: the system design is displayed as chosen; R151: its images are in the mail.
      expect(visibleText(mail.html)).toContain(editorBody.slice(0, 20));
      expect(mail.html).toMatch(/<img[^>]+src=/i);
    });
  });

  test('R211/R212 [HTML]: a mail built from a user-created template shows correctly in メール閲覧', async ({ page }) => {
    const bee = new CuruBeeMailPage(page);
    const unique = `e2e-bee-usr-${Date.now()}`;
    const text = 'e2e bee text body';
    await bee.start();
    // The template carries its own subject and text, so it goes in first and the unique ones overwrite.
    await bee.insertUserTemplate(USER_TEMPLATE);
    await bee.fillSubjectAndText(unique, text);
    const editorBody = flatten(await bee.bodyFrameText());

    expect(await bee.sendToEveryone()).toContain('メールの配信を開始しました');
    const mid = await bee.mailIdBySubject(unique);
    const view = await bee.viewMail(mid);

    // R211
    expect(view.htmlBody).toBe(editorBody);
    // R212
    expect(view.screen).toContain(unique);
    expect(view.screen).toContain('メール形式 HTML');
    expect(view.screen).toContain('配信先店舗 すべての店舗');

    // R138/R155: the mail the reader gets shows the user-created template.
    const mail = await waitForMail(unique, 40_000);
    expect(visibleText(mail.html)).toContain(editorBody.slice(0, 20));
  });
});
