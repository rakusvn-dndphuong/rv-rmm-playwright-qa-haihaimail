import type { GroupListPage } from '@pages/group/group-list.page';

/**
 * Records the delivery groups a test creates so they can be removed afterwards.
 *
 * The tenant allows 50 groups. A spec that creates one per run and never cleans up would take
 * about a month to fill that, which is exactly the kind of slow leak nobody notices until the
 * creation screen starts refusing.
 */
export type DeliveryGroupTracker = {
  track(gid: string): void;
};

export function createGroupTracker(): { tracker: DeliveryGroupTracker; tracked: string[] } {
  const tracked: string[] = [];
  return {
    tracked,
    tracker: {
      track(gid: string) {
        tracked.push(gid);
      },
    },
  };
}

export async function deleteTrackedGroups(list: GroupListPage, tracked: string[]): Promise<void> {
  for (const gid of tracked) {
    try {
      await list.deleteGroup(gid);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(`[teardown] could not delete delivery group ${gid}: ${reason}`);
    }
  }
}
