import { actionUrl } from '@config/env';
import { expect, test } from '@fixtures/index';

/**
 * Structural checks for the modules that are not automated in depth yet.
 *
 * These read only. The point is to notice when a release renames a column, drops a tab, or breaks a
 * list — the kind of change that silently invalidates a manual test procedure and, later, whatever
 * specs get written against these screens.
 *
 * Column names and tab labels are taken verbatim from the live DOM
 * [LiveDOM:action=<as listed>, main.contents th / tab links].
 *
 * Counts are deliberately not asserted: the tenant's data changes as people work.
 */
const MODULES = [
  {
    action: 'StepMailHome',
    name: 'ステップメールプラン一覧',
    columns: [
      'ID',
      'ステップメールプラン名',
      '配信可能',
      '配信停止',
      '配信禁止',
      '配信レコード数',
      'ステップ数',
      '配信状態',
    ],
    tabs: [],
    hasCreateLink: true,
  },
  {
    action: 'AppointmentFormList',
    name: '日程調整フォーム一覧',
    columns: [
      'ID',
      '日程調整フォーム名',
      '状態',
      '担当者',
      '予約の受付期間',
      '表示数',
      '回答数',
      '最終回答日時',
      '配信グループ',
      'ステップメールプラン',
    ],
    tabs: ['日程調整フォーム一覧', '一時保存フォーム一覧', '日程調整の共通設定'],
    hasCreateLink: true,
  },
  {
    action: 'PopupList',
    name: 'ポップアップ一覧',
    columns: [
      'ID',
      'ポップアップ名',
      '状態',
      '表示する内容',
      'リアクション数',
      '反応率',
      '最終反応日時',
      '最終更新日時',
    ],
    tabs: [],
    hasCreateLink: true,
  },
  {
    action: 'SpotMailList',
    name: 'スポット配信',
    columns: [],
    tabs: ['配信メール一覧', '一時保存メール一覧', 'メールの新規作成'],
    hasCreateLink: false,
  },
  {
    action: 'CouponList',
    name: 'クーポン一覧',
    columns: [],
    tabs: [],
    hasCreateLink: true,
  },
] as const;

test.describe('module structure', () => {
  for (const module of MODULES) {
    test(`${module.action} keeps its columns and tabs`, async ({ page }) => {
      await page.goto(actionUrl(module.action));

      const main = page.locator('main.contents').first();
      await expect(main).toBeVisible();

      for (const column of module.columns) {
        await expect(main.locator('th').filter({ hasText: column }).first()).toBeVisible();
      }

      for (const tab of module.tabs) {
        await expect(main.getByRole('link', { name: tab }).first()).toBeVisible();
      }

      if (module.hasCreateLink) {
        await expect(page.getByRole('link', { name: /新規登録|新規作成/ }).first()).toBeVisible();
      }
    });
  }

  test('ReportHome lists the report menu entries', async ({ page }) => {
    await page.goto(actionUrl('ReportHome'));

    const main = page.locator('main.contents').first();
    for (const entry of ['月別最大顧客レコード数の集計', '顧客レコード数（すべて）の集計', 'HTMLメール開封率の集計']) {
      await expect(main.getByText(entry).first()).toBeVisible();
    }
  });

  test('MailList shows the delivery history list', async ({ page }) => {
    await page.goto(actionUrl('MailList'));

    await expect(page.locator('main.contents').first().getByText('配信メール一覧').first()).toBeVisible();
  });
});
