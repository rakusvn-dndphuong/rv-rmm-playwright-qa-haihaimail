import { env } from '@config/env';
import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { MAIL_FORMAT } from '@pages/group/group-mail-wizard.page';
import { writeCsvFile } from '@utils/csv';

const IMPORT_TIMEOUT = 120_000;
const BODY = 'Written by the E2E suite. Sent to a mailbox nobody reads by hand.';

/**
 * Manual module 2 — 即時配信 and the delivered mail.
 *
 * This is the one spec in the repo that commits a real send. Two things keep it safe: the group is
 * built by the test and deleted afterwards, and its only member is the POP3 box the suite reads,
 * so the mail lands nowhere a person is looking. Never point it at a shared group.
 */
test.describe('group mail send', () => {
  test('a mail sent to its own group arrives in the mailbox', async ({
    groupEdit,
    groupList,
    csvWizard,
    groupMailWizard,
    mailbox,
    deliveryGroups,
    customerRecords,
    dataNamespace,
  }, testInfo) => {
    test.slow();

    const groupName = `${dataNamespace}_send`;
    const subject = `${dataNamespace} delivered mail`;

    await groupEdit.gotoCreate();
    await groupEdit.create(groupName);

    await groupList.goto();
    const gid = await groupList.groupId(groupName);
    deliveryGroups.track(gid);

    const recipient = env.pop3Address;
    customerRecords.track(recipient);

    const csvPath = writeCsvFile(
      testInfo.outputPath('send-recipient.csv'),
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

    // Snapshot before the send, because waitForNew counts messages rather than trusting timestamps.
    const baseline = await mailbox.count();

    await groupMailWizard.goto(Number(gid));
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.text);
    await groupMailWizard.fillTextMail(subject, BODY);
    await groupMailWizard.saveDraftAndContinue();

    await groupMailWizard.confirmContentAndContinue();
    expect(await groupMailWizard.deliveryCount()).toBe(1);
    await groupMailWizard.buildListAndContinue();

    await groupMailWizard.chooseImmediate();
    await groupMailWizard.confirmSend();

    const delivered = await mailbox.waitForNew(baseline, (message) => message.subject.includes(subject));

    expect(delivered.to).toContain(recipient);
    expect(delivered.body).toContain(BODY);
  });
});
