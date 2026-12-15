import type { StepMailPlanListPage } from '@pages/stepmail/step-mail-plan-list.page';

/**
 * Records the step-mail plans a test creates so they can be removed afterwards.
 *
 * The tenant allows 100. A plan left behind is worse than a stray group, because a plan that
 * someone later switches on starts sending on its own schedule.
 */
export type StepMailPlanTracker = {
  track(spid: string): void;
};

export function createPlanTracker(): { tracker: StepMailPlanTracker; tracked: string[] } {
  const tracked: string[] = [];
  return {
    tracked,
    tracker: {
      track(spid: string) {
        tracked.push(spid);
      },
    },
  };
}

/**
 * Deletes whatever the test did not delete itself. A plan already gone is the good case, since a
 * spec that removes its own as part of what it asserts leaves nothing here to do.
 */
export async function deleteTrackedPlans(list: StepMailPlanListPage, tracked: string[]): Promise<void> {
  for (const spid of tracked) {
    try {
      if (!(await list.exists(spid))) {
        continue;
      }
      await list.deletePlan(spid);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(`[teardown] could not delete step-mail plan ${spid}: ${reason}`);
    }
  }
}
