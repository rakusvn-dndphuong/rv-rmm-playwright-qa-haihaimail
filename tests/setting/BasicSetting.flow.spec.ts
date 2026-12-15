import { expect, test } from '@fixtures/index';
import { DELIVERY_LIST_TIMING } from '@pages/setting/basic-setting.page';

/**
 * Manual case 0.事前準備 #4 — 配信リストを確定するタイミング.
 *
 * Serial and self-restoring: this screen writes tenant-wide settings that manual testing also
 * depends on, so the mutating case puts the original value back even when it fails.
 */
test.describe.serial('基本設定 — system settings', () => {
  test('delivery list timing offers exactly two options', async ({ basicSetting }) => {
    await basicSetting.goto();

    // [LiveDOM:action=EditBasicSetting, radios of the 配信リストを確定するタイミング row]
    await expect(basicSetting.timingOption(DELIVERY_LIST_TIMING.atMailCreation)).toBeVisible();
    await expect(basicSetting.timingOption(DELIVERY_LIST_TIMING.justBeforeDelivery)).toBeVisible();

    // The manual suite also refers to a 「メール送信時」 option. It does not exist on this screen —
    // worth failing loudly here rather than letting a spec quietly test something else.
    await expect(basicSetting.page.getByRole('radio', { name: 'メール送信時' })).toHaveCount(0);
  });

  test('API IP restriction is scoped to its own row', async ({ basicSetting }) => {
    await basicSetting.goto();

    // Eight radios on this page are labelled する/しない. Unscoped lookups are ambiguous, and the
    // neighbouring pair controls login-level IP restriction — changing that locks people out.
    await expect(basicSetting.page.getByRole('radio', { name: 'する' })).not.toHaveCount(1);
    await expect(basicSetting.apiIpRestrictionOption(false)).toHaveCount(1);
    await expect(basicSetting.apiIpRestrictionOption(false)).toBeChecked();
  });

  test('an API token already exists for this tenant', async ({ basicSetting }) => {
    await basicSetting.goto();

    // Reading only. Regenerating fires an immediate AJAX write and would break anything else
    // using the current token.
    await expect(basicSetting.apiToken).toBeVisible();
    expect((await basicSetting.apiToken.innerText()).trim()).toMatch(/^[A-Za-z0-9]{32,}$/);
  });

  test('delivery list timing can be switched and put back', async ({ basicSetting }) => {
    await basicSetting.goto();

    const original = await basicSetting.currentTiming();
    const target =
      original === DELIVERY_LIST_TIMING.atMailCreation
        ? DELIVERY_LIST_TIMING.justBeforeDelivery
        : DELIVERY_LIST_TIMING.atMailCreation;

    try {
      await basicSetting.selectTiming(target);
      await basicSetting.save();

      await basicSetting.goto();
      await expect(basicSetting.timingOption(target)).toBeChecked();
    } finally {
      await basicSetting.goto();
      await basicSetting.selectTiming(original);
      await basicSetting.save();

      await basicSetting.goto();
      await expect(basicSetting.timingOption(original)).toBeChecked();
    }
  });
});
