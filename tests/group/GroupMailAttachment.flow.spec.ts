import { env } from '@config/env';
import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { MAIL_FORMAT } from '@pages/group/group-mail-wizard.page';
import { writeCsvFile } from '@utils/csv';

const IMPORT_TIMEOUT = 120_000;
const ATTACHMENT = {
  name: 'e2e-attachment.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

/**
 * Manual module 16 — 添付ファイル under the STORAGE method (sheet rows 524-549).
 *
 * The tenant is on STORAGE: the 特殊リンク pulldown renders after a file is attached, which it only
 * does when `is_attachment_storage` is set. Measured 2026-08-19.
 *
 * Cleanup is partial and cannot be otherwise. Deleting the mail and its group leaves the uploaded
 * file on the storage service for 30 days, so the test disables the download URL first —
 * irreversible on purpose: 「※無効にしたダウンロードURLは有効に戻せません。」
 * [repo:haihaiSend/app/common/common_val_mail.inc@10.4.0 — DL_URL_FILE_CODE]
 */
test.describe('group mail attachment', () => {
  test('a STORAGE attachment reaches the recipient as a download URL', async ({
    groupEdit,
    groupList,
    csvWizard,
    groupMailWizard,
    groupMailList,
    groupMailDetail,
    mailbox,
    deliveryGroups,
    customerRecords,
    dataNamespace,
  }, testInfo) => {
    test.slow();

    const groupName = `${dataNamespace}_attach`;
    const subject = `${dataNamespace} attached mail`;

    await groupEdit.gotoCreate();
    await groupEdit.create(groupName);

    await groupList.goto();
    const gid = await groupList.groupId(groupName);
    deliveryGroups.track(gid);

    const recipient = env.pop3Address;
    customerRecords.track(recipient);

    const csvPath = writeCsvFile(
      testInfo.outputPath('attachment-recipient.csv'),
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

    const baseline = await mailbox.count();

    await groupMailWizard.goto(Number(gid));
    await groupMailWizard.selectMailFormat(MAIL_FORMAT.text);
    await groupMailWizard.fillTextMail(subject, 'Written by the E2E suite.');
    await groupMailWizard.attachFile(ATTACHMENT);

    const downloadCode = await groupMailWizard.fileDownloadCode();
    await groupMailWizard.body.fill(`Written by the E2E suite.\n${downloadCode}`);

    await groupMailWizard.saveDraftAndContinue();
    await groupMailWizard.confirmContentAndContinue();
    await groupMailWizard.buildListAndContinue();

    await groupMailWizard.chooseImmediate();
    await groupMailWizard.confirmSend();

    const delivered = await mailbox.waitForNew(baseline, (message) => message.subject.includes(subject));

    // The placeholder is substituted at send time; what arrives is an https URL under /attachment/.
    expect(delivered.body).not.toContain(downloadCode);
    expect(delivered.body).toMatch(/https:\/\/[^/\s]+\/attachment\/\S+/);

    await groupMailList.gotoSent(Number(gid));
    const [mailId] = await groupMailList.listedMailIds();
    expect(mailId).toBeDefined();

    await groupMailDetail.goto(gid, mailId ?? '');
    await groupMailDetail.disableDownloadUrl();
  });
});
