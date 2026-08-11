import { actionUrl } from '@config/env';
import { expect, test } from '@fixtures/index';

/**
 * Manual module 4 item 4, steps 1-2 — registering a step-mail plan.
 *
 * The module goes on to write a scenario, turn the plan on, register a delivery list and read the
 * mail that arrives. Everything from the mail onward is out of reach, and turning a plan on is not
 * something to leave behind: a live plan sends on its own schedule to whoever is in its list.
 * This spec therefore creates a plan, checks the state it lands in, and deletes it.
 *
 * That landing state is the interesting part. A new plan is スタンバイ with no scenario and no
 * records — it cannot send anything even if someone presses 「オンにする」 — and the module's later
 * steps only make sense read against it.
 */
test.describe('step mail plan lifecycle', () => {
  test('a new plan lands on standby with no scenario, and is removable', async ({
    page,
    stepMailPlanEdit,
    stepMailPlanList,
    stepMailPlans,
    dataNamespace,
  }) => {
    test.slow();

    const planName = `${dataNamespace}_plan4`;

    await stepMailPlanEdit.gotoCreate();
    await stepMailPlanEdit.create(planName);

    // Creation lands on ステップメールプラン管理 rather than back on the list.
    await expect(page.locator('main.contents')).toContainText('ステップメールプランを新規登録しました。');
    await expect(page.locator('main.contents')).toContainText('シナリオが設定されていません。');

    await stepMailPlanList.goto();
    const spid = await stepMailPlanList.planId(planName);
    stepMailPlans.track(spid);

    expect(await stepMailPlanList.rowValues(planName)).toEqual({ records: 0, steps: 0, state: 'スタンバイ' });

    // シナリオ管理 agrees with the list's ステップ数 of 0.
    await page.goto(actionUrl('StepList', { spid }));
    await expect(page.locator('main.contents')).toContainText('ステップはありません。');

    await stepMailPlanList.deletePlan(spid);

    const remaining = await stepMailPlanList.names();
    expect(remaining).not.toContain(planName);
    expect(remaining.length).toBeGreaterThan(0);
  });
});
