import { env } from '@config/env';
import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { BAN_TIME_UNSET, type BanDeliveryWindow } from '@pages/setting/basic-setting.page';
import { MAIL_FORMAT } from '@pages/group/group-mail-wizard.page';
import { writeCsvFile } from '@utils/csv';

const IMPORT_TIMEOUT = 120_000;

// Hours are zero-padded two-digit strings and minutes come in tens only — the selects offer
// 00/10/20/30/40/50 and nothing between. [LiveDOM:action=EditBasicSetting, 2026-08-19]
//
// The window spans the whole day on purpose. The sheet uses 00:00 to one hour from now, but the app
// runs on JST while this machine does not, so a window computed from the local clock could sit
// beside the current time instead of around it — and then the test would pass while proving nothing.
const WHOLE_DAY: BanDeliveryWindow = { startHour: '00', startMinute: '00', endHour: '23', endMinute: '50' };

/**
 * Manual module 2 items 9-10 — 配信禁止時間帯, and what it does to 配信確定.
 * [Sheet:重要機能テスト第7版 v9.2 rows 167-174 — 「配信確定」button greyed out and unclickable]
 *
 * Tenant-wide, so the original value goes back in a `finally` even when the test fails. It was
 * unset on 2026-08-19 (all four parts `-1`).
 */
test.describe('delivery ban window', () => {
  test('a send inside the banned window cannot be committed', async ({
    basicSetting,
    groupEdit,
    groupList,
    csvWizard,
    groupMailWizard,
    deliveryGroups,
    customerRecords,
    dataNamespace,
  }, testInfo) => {
    test.slow();

    await basicSetting.goto();
    const original = await basicSetting.banDeliveryWindow();

    try {
      await basicSetting.setBanDeliveryWindow(WHOLE_DAY);
      await basicSetting.save();

      await basicSetting.goto();
      expect(await basicSetting.banDeliveryWindow()).toEqual(WHOLE_DAY);

      const groupName = `${dataNamespace}_ban`;
      await groupEdit.gotoCreate();
      await groupEdit.create(groupName);

      await groupList.goto();
      const gid = await groupList.groupId(groupName);
      deliveryGroups.track(gid);

      // A recipient is what makes the assertion mean something: 即時配信 is also disabled when the
      // delivery list is empty, so an empty group would look banned for the wrong reason.
      const recipient = env.pop3Address;
      customerRecords.track(recipient);

      const csvPath = writeCsvFile(
        testInfo.outputPath('ban-recipient.csv'),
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
      await groupMailWizard.fillTextMail(`${dataNamespace} ban window`, 'Written by the E2E suite.');
      await groupMailWizard.saveDraftAndContinue();
      await groupMailWizard.confirmContentAndContinue();
      await groupMailWizard.buildListAndContinue();

      await expect(groupMailWizard.banTimeNotice).toBeVisible();
      const notice = await groupMailWizard.banTimeNotice.innerText();
      expect(notice).not.toContain('設定されていません。');
      expect(notice).toMatch(/\d{1,2}:\d{2}/);

      await groupMailWizard.chooseImmediate();
      expect(await groupMailWizard.isSendBlocked()).toBe(true);
    } finally {
      await basicSetting.goto();
      await basicSetting.setBanDeliveryWindow(original);
      await basicSetting.save();
    }

    await basicSetting.goto();
    const restored = await basicSetting.banDeliveryWindow();
    expect(restored.startHour).toBe(BAN_TIME_UNSET);
  });
});
