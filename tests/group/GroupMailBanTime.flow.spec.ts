import { expect, test } from '@fixtures/index';
import { BAN_TIME_UNSET, type BanDeliveryWindow } from '@pages/setting/basic-setting.page';
import { MAIL_FORMAT } from '@pages/group/group-mail-wizard.page';

// Hours are zero-padded two-digit strings and minutes come in tens only — the selects offer
// 00/10/20/30/40/50 and nothing between. [LiveDOM:action=EditBasicSetting, 2026-08-19]
const WINDOW: BanDeliveryWindow = { startHour: '09', startMinute: '00', endHour: '10', endMinute: '30' };

/**
 * Manual module 2 — 配信禁止時間帯, set on 基本設定 and read back on the wizard's STEP4.
 *
 * Tenant-wide, so the original value goes back in a `finally` even when the test fails. It was
 * unset on 2026-08-19 (all four parts `-1`), which is what makes the 設定されていません。 branch
 * assertable at all.
 * [LiveDOM:action=EditBasicSetting, 2026-08-19]
 */
test.describe('delivery ban window', () => {
  test.describe.configure({ mode: 'serial' });

  test('the window reaches STEP4 as a notice', async ({
    basicSetting,
    groupEdit,
    groupList,
    groupMailWizard,
    deliveryGroups,
    dataNamespace,
  }) => {
    test.slow();

    await basicSetting.goto();
    const original = await basicSetting.banDeliveryWindow();

    try {
      await basicSetting.setBanDeliveryWindow(WINDOW);
      await basicSetting.save();

      await basicSetting.goto();
      expect(await basicSetting.banDeliveryWindow()).toEqual(WINDOW);

      const groupName = `${dataNamespace}_ban`;
      await groupEdit.gotoCreate();
      await groupEdit.create(groupName);

      await groupList.goto();
      const gid = await groupList.groupId(groupName);
      deliveryGroups.track(gid);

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
