import type { GroupMailListPage } from '@pages/group/group-mail-list.page';

/** One draft a test created, identified by the group it lives in and its mail id. */
export type TrackedDraft = {
  gid: number;
  mailId: string;
};

export type DraftTracker = {
  track(draft: TrackedDraft): void;
};

export function createDraftTracker(): { tracker: DraftTracker; tracked: TrackedDraft[] } {
  const tracked: TrackedDraft[] = [];
  return {
    tracked,
    tracker: {
      track(draft: TrackedDraft) {
        tracked.push(draft);
      },
    },
  };
}

/**
 * Deletes the drafts a test created, grouped per delivery group.
 *
 * Runs in teardown so it happens even on failure. Errors are reported rather than thrown: masking
 * the test's own failure with a cleanup error would cost more than it saves, and the warning names
 * every draft left behind.
 */
export async function deleteTrackedDrafts(list: GroupMailListPage, tracked: TrackedDraft[]): Promise<void> {
  if (tracked.length === 0) {
    return;
  }

  const byGroup = new Map<number, string[]>();
  for (const draft of tracked) {
    byGroup.set(draft.gid, [...(byGroup.get(draft.gid) ?? []), draft.mailId]);
  }

  for (const [gid, mailIds] of byGroup) {
    try {
      await list.gotoDrafts(gid);
      await list.deleteMails(mailIds);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(
        `[teardown] could not delete draft(s) ${mailIds.join(', ')} in group ${gid}: ${reason}\n` +
          `           delete them by hand from 一時保存メール一覧`,
      );
    }
  }
}
