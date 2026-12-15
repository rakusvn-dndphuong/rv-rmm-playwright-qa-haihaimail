import { expect, test } from '@fixtures/curumeru';
import { charsetsOf, registeredReaderAddress, waitForMails } from '@mail/imap';
import { CuruBeeMailPage } from '@pages/curumeru/bee-mail.page';
import { type CuruMailWizardPage, VARIANT_LABEL, type Variant } from '@pages/curumeru/mail-wizard.page';

/**
 * クルメル v4.4 全機能テスト仕様書 — tab `1. メール配信_DB`, "Check mail sent" and "Delivery language".
 * Rows: 147/148 (who gets the mail, and as set), 162/164/166/168/170 (charset per 配信言語),
 * 198 (解除フォームURL(共通) is replaced by a link).
 *
 * EVERY test here PRESSES 本番配信 to every reader and reads the copies in the test mailbox over IMAP:
 * real mail, and a 配信履歴 row that E2E cannot remove. The mailbox is read-only for E2E (nothing is
 * deleted), so each send leaves one copy per reader there. Mails are found by a unique subject.
 * Only テキスト and HTML are covered: 絵文字/デコメ reach mobile-carrier addresses only, and the
 * tenant has none.
 */
type DeliveryVariant = Extract<Variant, 'text' | 'html'>;
const VARIANTS: readonly DeliveryVariant[] = ['text', 'html'];
const CANCEL_CODE = '##__CANCEL_ALL_URL__##';
// 配信言語 value → the charset the sheet expects in the mail (R162–R170). R166 says GBK for 簡体字.
const LANGUAGES = [
  { value: '0', name: '日本語', row: 162, charset: 'iso-2022-jp' },
  { value: '1', name: '繁体字', row: 164, charset: 'big5' },
  { value: '2', name: '簡体字', row: 166, charset: 'gbk' },
  { value: '3', name: '韓国語', row: 168, charset: 'euc-kr' },
  { value: '4', name: 'UTF-8', row: 170, charset: 'utf-8' },
] as const;

async function sendToEveryone(wizard: CuruMailWizardPage, input: { subject: string; body: string; language?: string }): Promise<number> {
  await wizard.start();
  if (input.language) {
    await wizard.selectDeliveryLanguage(input.language);
  }
  await wizard.fillMail({ subject: input.subject, body: input.body });
  const total = await wizard.tenantRecordTotal();
  await wizard.next();
  await wizard.next();
  await wizard.allStoresRadio.check();
  await wizard.next();
  await wizard.next();
  await expect(wizard.step4Marker).toBeVisible();
  expect(await wizard.sendNow()).toContain('メールの配信を開始しました');
  return total;
}

for (const variant of VARIANTS) {
  const label = VARIANT_LABEL[variant];

  test.describe(`メール配信(DB) › 配信済みメールの確認 [${label}]`, () => {
    test(`R147/R148/R198 ${label}: every reader gets the mail as set, with the 解除フォームURL code replaced`, async ({ mailWizardFor }) => {
      const unique = `e2e-deliv-${variant}-${Date.now()}`;
      const text = `e2e delivery body ${CANCEL_CODE}`;

      const total = await sendToEveryone(mailWizardFor(variant), { subject: unique, body: text });
      const mails = await waitForMails(unique, total, 90_000);

      await test.step('R147: one copy per reader, none twice', () => {
        const recipients = mails.map((mail) => mail.to.toLowerCase());
        expect(new Set(recipients).size).toBe(total);
      });

      await test.step('R148: subject and body are what was set', () => {
        for (const mail of mails) {
          expect(mail.subject).toBe(unique);
          expect(mail.text).toContain('e2e delivery body');
        }
      });

      await test.step('R198: the code is replaced by a link', () => {
        for (const mail of mails) {
          expect(mail.text).not.toContain(CANCEL_CODE);
          expect(mail.text).toMatch(/https?:\/\/\S+/);
        }
      });
    });

    for (const language of LANGUAGES) {
      test(`R${language.row} ${label}: 配信言語 ${language.name} is sent as charset ${language.charset}`, async ({ mailWizardFor }) => {
        const unique = `e2e-lang-${variant}-${language.value}-${Date.now()}`;

        await sendToEveryone(mailWizardFor(variant), { subject: unique, body: 'e2e language body', language: language.value });
        const [mail] = await waitForMails(unique, 1, 60_000);
        const charsets = charsetsOf(mail?.source ?? '');

        expect(charsets, `charsets in the raw mail: ${charsets.join(',')}`).toContain(language.charset);
      });
    }
  });
}

/**
 * R152 — "Opened mail": a reader who opens an HTML mail is counted. The count is on メール閲覧 (「HTMLメール開封」:
 * 開封した読者数 / 開封していない読者数); the 開封 column of 読者情報 stays `-`. The open is the tracking pixel
 * in the reader's own copy (ho.php?t=m<mid>x0x<cid>x<hash>). Only HTML mail carries a pixel. REAL MAIL to every reader.
 */
test('R152 [HTML]: opening the tracking pixel counts the reader as having opened the mail', async ({ page, mailWizardFor }) => {
  test.setTimeout(25 * 60_000);
  const unique = `e2e-open-${Date.now()}`;
  const total = await sendToEveryone(mailWizardFor('html'), { subject: unique, body: 'e2e open body' });
  const mails = await waitForMails(unique, total, 90_000);
  const mine = mails.find((mail) => mail.to.toLowerCase().includes(registeredReaderAddress().toLowerCase()));
  const pixel = /https?:\/\/[^"' ]*ho\.php\?t=m[^"' ]*/.exec(mine?.html ?? '')?.[0].replace(/&amp;/g, '&');
  expect(pixel, 'the tracking pixel in the reader’s copy').toBeDefined();

  const bee = new CuruBeeMailPage(page);
  const mid = await bee.mailIdBySubject(unique);
  expect(await bee.openedReaderCounts(mid)).toEqual({ opened: 0, notOpened: total });

  const response = await page.request.get(pixel ?? '');
  expect(response.status()).toBe(200);

  const openedAt = Date.now();
  await expect.poll(() => bee.openedReaderCounts(mid), { timeout: 20 * 60_000, intervals: [15_000] }).toEqual({ opened: 1, notOpened: total - 1 });
  // The count is filled in by a batch, not on the hit: the delay is recorded so the cadence can be read off a run.
  test.info().annotations.push({ type: 'open-count-delay-s', description: String(Math.round((Date.now() - openedAt) / 1000)) });
});

/**
 * R145 — 予約配信: the mail is sent at the time set. The form steps minutes by 10, so the mail is booked
 * for the first 10-minute mark at least 3 minutes away, and the test waits for it: up to ~15 minutes.
 * テキスト and HTML are booked for the same mark so the wait is paid once. It SENDS REAL MAIL at that time.
 * If the test fails before the mail goes out, `scheduledMail` removes the booking.
 */
test.describe('メール配信(DB) › 予約配信の送信時刻', () => {
  test.setTimeout(25 * 60_000);

  test('R145 [テキスト][HTML]: a scheduled mail is sent at the time set, not before', async ({ mailWizardFor, scheduledMail }) => {
    // An absolute instant on a 10-minute mark; the form is filled in JST by scheduleAt.
    const mark = new Date(Math.ceil((Date.now() + 3 * 60_000) / 600_000) * 600_000);
    const stamp = Date.now();
    const subjects: Record<DeliveryVariant, string> = { text: `e2e-sched-text-${stamp}`, html: `e2e-sched-html-${stamp}` };

    for (const variant of VARIANTS) {
      scheduledMail(subjects[variant]);
      const wizard = mailWizardFor(variant);
      await wizard.start();
      await wizard.fillMail({ subject: subjects[variant], body: 'e2e scheduled body' });
      await wizard.next();
      await wizard.next();
      await wizard.allStoresRadio.check();
      await wizard.next();
      await wizard.next();
      await expect(wizard.step4Marker).toBeVisible();
      expect(await wizard.scheduleAt(mark)).toContain('メールの配信を予約しました');
    }

    const bookedAt = Date.now();
    expect(bookedAt, 'both mails must be booked before their mark').toBeLessThan(mark.getTime());
    for (const variant of VARIANTS) {
      const [mail] = await waitForMails(subjects[variant], 1, mark.getTime() - Date.now() + 5 * 60_000);
      expect(mail?.subject).toBe(subjects[variant]);
    }
    // Not before the time set: the mail cannot have been sent before its mark (a minute of slack for clocks).
    expect(Date.now()).toBeGreaterThanOrEqual(mark.getTime() - 60_000);
  });
});
