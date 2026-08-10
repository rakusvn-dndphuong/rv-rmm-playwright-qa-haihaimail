import type { PopupListPage } from '@pages/popup/popup-list.page';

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

export async function deleteTrackedPopups(list: PopupListPage, tracked: string[]): Promise<void> {
  for (const popupId of tracked) {
    try {
      await list.deletePopup(popupId);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(`[teardown] could not delete popup ${popupId}: ${reason}`);
    }
  }
}
