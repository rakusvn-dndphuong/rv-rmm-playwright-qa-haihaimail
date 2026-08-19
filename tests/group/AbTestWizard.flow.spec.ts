import { expect, test } from '@fixtures/index';
import { AB_MEASURE_TYPE } from '@pages/group/ab-test-wizard.page';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';

const GID = DELIVERY_GROUP.abTest.gid;

/**
 * Manual module 7 (A／Bテスト配信) — steps 1 to 3. 次へ saves into a shared group, so nothing submits.
 */
test.describe('A/B test wizard', () => {
  test('the group opens its own A/B test list', async ({ abTestList }) => {
    await abTestList.goto(GID); // [Sheet:重要機能テスト第7版 row283]

    await expect(abTestList.createLink).toBeVisible(); // [Sheet:重要機能テスト第7版 row284]
  });

  test('STEP1 asks for a name, a ratio, a period and a 判定基準', async ({ abTestWizard }) => {
    await abTestWizard.goto(GID); // [Sheet:重要機能テスト第7版 row285]

    await expect(abTestWizard.testName).toBeVisible();
    await expect(abTestWizard.measureTime).toBeVisible();

    // テスト比率 is a slider; the posted value sits in a hidden input.
    await expect(abTestWizard.ratioSlider).toBeVisible();
    await expect(abTestWizard.ratioValue).toBeAttached();
    await expect(abTestWizard.ratioDisplay).toBeVisible();

    await expect(abTestWizard.measureType(AB_MEASURE_TYPE.openRate)).toBeChecked();
    await expect(abTestWizard.measureType(AB_MEASURE_TYPE.clickRate)).not.toBeChecked();
  });

  test('判定基準 offers 開封率 and クリック率, and no ユニーククリック率', async ({ abTestWizard }) => {
    await abTestWizard.goto(GID);

    const labels = (await abTestWizard.measureTypeLabels()).join(' | ');
    // [LiveDOM:action=StartEditABTest&gid=3, input[name="measure_type"] value=1 and value=2, 2026-08-19]
    expect(labels).toContain('開封率');
    expect(labels).toContain('クリック率');

    // Asserting the absence keeps the sheet/app mismatch visible.
    expect(labels).not.toContain('ユニーククリック率'); // [Sheet:重要機能テスト第7版 rows 285, 311]
  });

  test('opening STEP1 and leaving creates nothing', async ({ abTestList, abTestWizard }) => {
    await abTestList.goto(GID);
    const before = await abTestList.rows().count();

    await abTestWizard.goto(GID);
    await expect(abTestWizard.testName).toBeVisible();

    // Navigating away rather than pressing any of the three buttons. 次へ and 一時保存して閉じる
    // both save; this asserts the third path — the one this suite relies on — really is inert.
    await abTestList.goto(GID);
    await expect(abTestList.rows()).toHaveCount(before);
  });
});
