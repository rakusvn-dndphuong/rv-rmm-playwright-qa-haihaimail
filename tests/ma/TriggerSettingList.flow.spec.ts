import { actionUrl } from '@config/env';
import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';

const GID = DELIVERY_GROUP.marketingAutomation.gid;

/**
 * Manual module 8 item 3, steps 1-3. Read-only: switching a trigger ON would leave a live rule on a
 * shared group. [LiveDOM:action=TriggerSettingList&gid=4, 2026-08-19]
 */
const COLUMNS = [
  'ID',
  'トリガー名',
  'トリガー発動回数',
  '顧客ステータス',
  'ステップメール登録',
  'トリガーメール配信',
  '通知メール送信',
  '状態',
];

test.describe('trigger settings', () => {
  test('the list names its columns, its cap, and its dependency on 来訪タグ', async ({ page }) => {
    await page.goto(actionUrl('TriggerSettingList', { gid: GID }));
    const main = page.locator('main.contents').first();
    await expect(main).toBeVisible();

    for (const column of COLUMNS) {
      await expect(main.locator('th').filter({ hasText: column }).first()).toBeVisible();
    }

    await expect(main.getByText('トリガー設定を行うには、来訪タグ設定が必要です。')).toBeVisible();
    expect((await main.innerText()).replace(/\s+/g, ' ')).toContain('最大10個まで');
  });

  test('＋新規登録 opens トリガー設定の新規作成', async ({ page }) => {
    await page.goto(actionUrl('TriggerSettingList', { gid: GID }));
    const createLink = page.locator('main.contents').first().getByRole('link', { name: '＋新規登録' });

    await expect(createLink).toHaveAttribute('href', /action=CreateTriggerSetting/);

    await createLink.click();
    await expect(page.locator('main.contents').first()).toBeVisible();
    expect(page.url()).toContain('CreateTriggerSetting');
  });
});
