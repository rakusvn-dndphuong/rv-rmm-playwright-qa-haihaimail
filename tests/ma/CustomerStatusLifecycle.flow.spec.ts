import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';

const GID = DELIVERY_GROUP.marketingAutomation.gid;

/**
 * Manual module 8 item 2 — 顧客ステータス設定. 初期値に設定する stays unticked: it would move the
 * group's default onto a row this test then deletes.
 */
test.describe('customer status', () => {
  test('a status is registered through the modal and removed again', async ({ customerStatusList, dataNamespace }) => {
    test.slow();

    const statusName = `${dataNamespace}_status8`;

    await customerStatusList.goto(GID);
    expect(await customerStatusList.countLine()).toContain('最大10個まで'); // [Sheet:重要機能テスト第7版 row357]

    await customerStatusList.createStatus(GID, statusName); // [Sheet:重要機能テスト第7版 rows 358-359]

    await customerStatusList.goto(GID);
    await expect(customerStatusList.rowFor(statusName)).toBeVisible(); // [Sheet:重要機能テスト第7版 row360]

    const statusId = await customerStatusList.statusId(statusName);
    try {
      await expect(customerStatusList.rowFor('未設定')).toBeVisible();
    } finally {
      await customerStatusList.deleteStatus(GID, statusId);
    }

    expect(await customerStatusList.exists(GID, statusId)).toBe(false);
    await expect(customerStatusList.rowFor('未設定')).toBeVisible();
  });
});
