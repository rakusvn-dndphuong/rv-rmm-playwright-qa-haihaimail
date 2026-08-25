import { expect, test } from '@fixtures/index';

/**
 * Manual module 19 steps 1-9 — 日程調整の共通設定.
 *
 * The rest of module 19 is out of reach: step 20 links a real Google or Microsoft calendar and
 * step 61 reads a mail. These nine steps are just a settings screen, and they are worth having on
 * their own because everything else in the module is built on top of them.
 *
 * The settings are tenant-wide, so this reads what is there, changes all five values, checks the
 * change landed, and puts the originals back — the bargain `setting/BasicSetting.flow.spec.ts`
 * already makes for 配信リストを確定するタイミング. The manual module instead writes fixed values and
 * leaves them, which is why the screen no longer matches what its own rows 673 and 675 expect.
 */
test.describe('appointment common setting', () => {
  test('every field survives a save and can be put back', async ({ appointmentSetting }) => {
    test.slow();

    await appointmentSetting.gotoEdit();
    const original = await appointmentSetting.read();

    // Nothing here asserts a particular starting state — the tenant's is whatever the last manual
    // run left. What matters is that a change lands and reverses.
    expect(Number(original.maxPerAssignee)).toBeGreaterThan(0);

    const changed = {
      // Wraps at the dropdown's ceiling of 20, so it is always a different value and always one
      // the screen offers.
      maxPerAssignee: String((Number(original.maxPerAssignee) % 20) + 1),
      countingKeywords: ['e2e_counting'],
      fullDayIsFree: !original.fullDayIsFree,
      noPlanIsFree: !original.noPlanIsFree,
      excludingKeywords: ['e2e_excluding'],
    };

    try {
      await appointmentSetting.save(changed);

      await appointmentSetting.gotoEdit();
      expect(await appointmentSetting.read()).toEqual(changed);

      // The view screen prints the keywords as prose; that it agrees with the editor is the point.
      await appointmentSetting.goto();
      await expect(appointmentSetting.main).toContainText('e2e_counting');
      await expect(appointmentSetting.main).toContainText('e2e_excluding');
    } finally {
      // In a `finally`, because every assertion above is a way for the restore to be skipped — and
      // then five tenant-wide values stay changed, two of them holding `e2e_` keywords, until
      // somebody notices. That is the same shape as the group leak that disabled
      // 配信リストを確定するタイミング on 2026-08-19: a spec that only cleans up when it succeeds.
      await appointmentSetting.gotoEdit();
      await appointmentSetting.save(original);
    }

    await appointmentSetting.gotoEdit();
    expect(await appointmentSetting.read()).toEqual(original);
  });
});
