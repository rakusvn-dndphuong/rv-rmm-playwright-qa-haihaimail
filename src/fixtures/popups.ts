import type { PopupDetailPage } from '@pages/popup/popup-detail.page';
import type { PopupListPage } from '@pages/popup/popup-list.page';
import { retryOnThrottle } from '@utils/throttle';

/**
 * Records the popups a test creates so they can be removed afterwards.
 *
 * The manual module never removes the two popups it registers per run, and each one carries an
 * uploaded image. This tracker is the whole reason the automated version does not add to that.
 */
export type PopupTracker = {
  track(popupId: string): void;
};

export function createPopupTracker(): { tracker: PopupTracker; tracked: string[] } {
  const tracked: string[] = [];
  return {
    tracked,
    tracker: {
      track(popupId: string) {
        tracked.push(popupId);
      },
    },
  };
}

/**
 * Deletes whatever the test did not delete itself.
 *
 * A spec that removes its own popup as part of what it asserts leaves nothing for this to do, so
 * a popup already gone is the good case, not an error.
 *
 * Wrapped in `retryOnThrottle`: a popup left behind here is not a warning nobody reads, it is the
 * next test failing on strict mode against two popups.
 */
export async function deleteTrackedPopups(
  list: PopupListPage,
  detail: PopupDetailPage,
  tracked: string[],
): Promise<void> {
  for (const popupId of tracked) {
    try {
      await retryOnThrottle(`deleting popup ${popupId}`, async () => {
        if (!(await list.exists(popupId))) {
          return;
        }
        await detail.goto(popupId);
        if ((await detail.status()) === '公開') {
          await detail.togglePublished();
        }
        await list.deletePopup(popupId);
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(`[teardown] could not delete popup ${popupId}: ${reason}`);
    }
  }
}
