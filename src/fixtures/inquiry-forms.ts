import type { InquiryFormDetailPage } from '@pages/form/inquiry-form-detail.page';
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
 * Deletes the tracked forms, taking each off the air first.
 *
 * The app refuses to delete a published form: its delete dialog swaps the 削除 button for an OK
 * and says 「公開中のフォームが含まれています」. A teardown that goes straight to deleting therefore
 * fails on exactly the forms a test published — which is all of them.
 *
 * Reported but not thrown, like the customer-record teardown: an error here would mask whatever
 * the test was actually failing on, and the warning names what is left behind.
 */
export async function deleteTrackedForms(
  list: InquiryFormListPage,
  detail: InquiryFormDetailPage,
  tracked: string[],
): Promise<void> {
  for (const formId of tracked) {
    try {
      await detail.goto(formId);
      if ((await detail.status()) === '公開') {
        await detail.unpublish();
      }
      await list.deleteForm(formId);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(`[teardown] could not delete inquiry form ${formId}: ${reason}`);
    }
  }
}
