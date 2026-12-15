import { env } from '@config/env';
import { sendMail } from '@mail/smtp';
import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';

const GROUP = DELIVERY_GROUP.importantFunctionTest1;
const REGISTRATION_TIMEOUT = 120_000;

/**
 * Manual module 1 item 3 — registration by sending an empty mail, and the mail the app answers with.
 * [Sheet:重要機能テスト第7版 module 1 #3] [LiveDOM:action=ViewGroupKM&kmtype=0&gid=1, 2026-08-19]
 * [Mail:rvtest04@wbmail01.tk.domain 2026-08-19 — subject 登録完了のお知らせ]
 */
test.describe('kara mail registration', () => {
  test.slow();

  test('an empty mail registers its sender into the group', async ({
    karaMailSetting,
    groupCustomerList,
    customerList,
    customerRecords,
    dataNamespace,
  }) => {
    await karaMailSetting.goto(GROUP.gid);
    await expect(karaMailSetting.status).toHaveText('有効');
    await expect(karaMailSetting.pattern).toBeVisible();

    const karaMailAddress = await karaMailSetting.karaMailAddress();
    expect(karaMailAddress).toMatch(/^\S+@\S+$/);

    // example.com is reserved by RFC 2606, so the 登録完了メール the app answers with bounces
    // instead of reaching anyone.
    const sender = `${dataNamespace}_kara@example.com`;
    customerRecords.track(sender);

    await sendMail({ from: sender, to: karaMailAddress });

    await expect(async () => {
      await groupCustomerList.goto(String(GROUP.gid));
      await expect(groupCustomerList.rowByEmail(sender)).toBeVisible();
    }).toPass({ timeout: REGISTRATION_TIMEOUT, intervals: [2_000, 3_000, 5_000, 10_000] });

    await customerList.searchFor(sender);
    await expect(customerList.rowByEmail(sender)).toBeVisible();
  });

  test('the app answers the registration with 登録完了のお知らせ', async ({
    karaMailSetting,
    groupCustomerList,
    customerRecords,
    mailbox,
  }) => {
    // The sender has to be a mailbox we can read back, so it carries no dataNamespace. Tracked
    // immediately, because nothing else would find it again.
    const sender = env.pop3Address;

    await karaMailSetting.goto(GROUP.gid);
    const karaMailAddress = await karaMailSetting.karaMailAddress();
    const baseline = await mailbox.count();

    customerRecords.track(sender);
    await sendMail({ from: sender, to: karaMailAddress });

    await expect(async () => {
      await groupCustomerList.goto(String(GROUP.gid));
      await expect(groupCustomerList.rowByEmail(sender)).toBeVisible();
    }).toPass({ timeout: REGISTRATION_TIMEOUT, intervals: [2_000, 3_000, 5_000, 10_000] });

    const reply = await mailbox.waitForNew(baseline, (message) => message.subject.includes('登録完了'));

    expect(reply.subject).toContain('登録完了のお知らせ');
    expect(reply.body).toContain(sender);
  });
});
