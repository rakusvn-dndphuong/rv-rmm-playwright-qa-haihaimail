import { env } from '@config/env';
import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { MAIL_STATUS } from '@pages/group/group-mail-detail.page';
import { MAIL_FORMAT } from '@pages/group/group-mail-wizard.page';
import { writeCsvFile } from '@utils/csv';

const IMPORT_TIMEOUT = 120_000;

/**
 * Manual module 2 — the wizard past 一時保存: STEP2 メール内容確認, STEP3 配信リストの作成,
 * STEP4 配信方法の選択, and 予約配信 with the 配信中止 that undoes it.
 *
 * Everything happens inside a group this test creates. 配信確定 commits for real, so the recipient
 * list must never be a group the manual suite shares — and the schedule is a week out, cancelled
 * before it can fire.
 * [repo:haihaiSend/template/ja_JP/viewGroupMailForm.tpl@10.4.0 — 配信中止 → TempstoreMailExecute]
 */
test.describe('group mail schedule', () => {
  test('a mail is scheduled against its own group and 配信中止 takes it back to draft', async ({
    groupEdit,
    groupList,
    csvWizard,
    groupMailWizard,
    groupMailList,
    groupMailDetail,
    deliveryGroups,
    customerRecords,
    dataNamespace,
  }, testInfo) => {
    test.slow();

    const groupName = `${dataNamespace}_sched`;
    const subject = `${dataNamespace} scheduled mail`;

    await groupEdit.gotoCreate();
    await groupEdit.create(groupName);

    await groupList.goto();
    const gid = await groupList.groupId(groupName);
    deliveryGroups.track(gid);

    const recipient = env.pop3Address;
    customerRecords.track(recipient);

    const csvPath = writeCsvFile(
      testInfo.outputPath('schedule-recipient.csv'),
      [CUSTOMER_FIELD.mailAddress],
      [[recipient]],
    );

    await csvWizard.gotoGroupImport(gid);
    await csvWizard.uploadFile(csvPath);
    await csvWizard.mapColumn(0, CUSTOMER_FIELD.mailAddress);
    await csvWizard.skipHeaderCheckbox.check();
    await csvWizard.confirmColumnMapping();
    await csvWizard.submitRegister();

    await expect
      .poll(async () => (await groupList.recordCounts(groupName)).total, {
        timeout: IMPORT_TIMEOUT,
        intervals: [2_000, 3_000, 5_000],
      })
      .toBe(1);

    await groupMailWizard.goto(Number(gid));
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.text);
    await groupMailWizard.fillTextMail(subject, 'Written by the E2E suite. Scheduled, then cancelled.');
    await groupMailWizard.saveDraftAndContinue();

    await groupMailWizard.confirmContentAndContinue();
    expect(await groupMailWizard.deliveryCount()).toBe(1);
    await groupMailWizard.buildListAndContinue();

    const scheduledAt = new Date();
    scheduledAt.setDate(scheduledAt.getDate() + 7);
    scheduledAt.setHours(10, 0, 0, 0);
    await groupMailWizard.chooseSchedule(scheduledAt);
    await groupMailWizard.confirmSend();

    await groupMailList.gotoSent(Number(gid));
    await expect(groupMailList.rowBySubject(subject)).toContainText(MAIL_STATUS.waiting);

    const [mailId] = await groupMailList.listedMailIds();
    expect(mailId).toBeDefined();

    await groupMailDetail.goto(gid, mailId ?? '');
    await groupMailDetail.cancelDelivery();

    await groupMailList.gotoDrafts(Number(gid));
    await expect(groupMailList.rowBySubject(subject)).toContainText(MAIL_STATUS.draft);
  });
});
