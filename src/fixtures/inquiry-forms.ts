import type { InquiryFormListPage } from '@pages/form/inquiry-form-list.page';

/**
 * Records the forms a test creates so they can be removed afterwards.
 *
 * Deleting a form takes its answers with it, which is the only way this suite has of undoing a
 * submission — an answer cannot be deleted on its own. That makes the tracker the difference
 * between a spec that cleans up after itself and one that leaves an inquiry form plus its answers
 * in the tenant on every run.
 */
export type InquiryFormTracker = {
  track(formId: string): void;
};

export function createFormTracker(): { tracker: InquiryFormTracker; tracked: string[] } {
  const tracked: string[] = [];
  return {
    tracked,
    tracker: {
      track(formId: string) {
        tracked.push(formId);
      },
    },
  };
}

/**
 * Deletes the tracked forms.
 *
 * Reported but not thrown, like the customer-record teardown: an error here would mask whatever
 * the test was actually failing on, and the warning names what is left behind.
 */
export async function deleteTrackedForms(list: InquiryFormListPage, tracked: string[]): Promise<void> {
  for (const formId of tracked) {
    try {
      await list.deleteForm(formId);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(`[teardown] could not delete inquiry form ${formId}: ${reason}`);
    }
  }
}
