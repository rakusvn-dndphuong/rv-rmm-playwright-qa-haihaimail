import type { TestInfo } from '@playwright/test';

import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import type { CsvBulkWizardPage } from '@pages/customer/csv-bulk-wizard.page';
import { writeCsvFile } from '@utils/csv';

/**
 * Records the addresses a test creates so they can be removed afterwards.
 *
 * The point of this living in a fixture rather than at the end of a test body: teardown runs even
 * when the test fails. A cleanup written inline is skipped by the very failures that most need
 * it — a broken run on six workers once left two customer records behind for exactly that reason.
 */
export type CustomerRecordTracker = {
  track(email: string): void;
};

export function createTracker(): { tracker: CustomerRecordTracker; tracked: string[] } {
  const tracked: string[] = [];
  return {
    tracked,
    tracker: {
      track(email: string) {
        tracked.push(email);
      },
    },
  };
}

/**
 * Deletes the tracked addresses through the bulk-delete wizard.
 *
 * Failures here are reported but not thrown: a teardown error would mask whatever the test was
 * actually failing on. The warning names every address left behind so it can be cleaned by hand.
 */
export async function deleteTrackedRecords(
  wizard: CsvBulkWizardPage,
  tracked: string[],
  testInfo: TestInfo,
): Promise<void> {
  if (tracked.length === 0) {
    return;
  }

  try {
    const csvPath = writeCsvFile(
      testInfo.outputPath('teardown-delete.csv'),
      [CUSTOMER_FIELD.mailAddress],
      tracked.map((email) => [email]),
    );

    await wizard.goto();
    await wizard.chooseBulkDelete();
    await wizard.uploadFile(csvPath);
    await wizard.deleteSkipHeaderCheckbox.check();
    await wizard.submitDelete();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(
      `[teardown] could not delete ${tracked.length} customer record(s): ${reason}\n` +
        `           left behind: ${tracked.join(', ')}`,
    );
  }
}
