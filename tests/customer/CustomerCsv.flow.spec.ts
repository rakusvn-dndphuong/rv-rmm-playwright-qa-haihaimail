import { CUSTOMER_FIELD, buildCustomers, toCsvRows } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { writeCsvFile } from '@utils/csv';

const CUSTOMER_COUNT = 3;

/**
 * Serial by design: the delete case removes exactly the rows the import case created, so the
 * order matters and both need the same namespace. This is the documented exception to the
 * "tests must be independent" rule, not a shortcut.
 *
 * These two deliberately do NOT use the `customerRecords` teardown fixture the other specs use.
 * Bulk delete is the case under test here — having teardown remove the rows first would leave
 * the second test asserting that nothing happened to nothing. If the import case fails partway,
 * its rows stay behind under the run's namespace; that is the accepted trade.
 */
test.describe.serial('customer CSV bulk operations', () => {
  test('bulk import registers every uploaded address', async ({ csvWizard, customerList, dataNamespace }, testInfo) => {
    test.slow(); // The import is queued as a background job, not applied inline.

    const customers = buildCustomers(dataNamespace, CUSTOMER_COUNT);
    const csvPath = writeCsvFile(
      testInfo.outputPath('customers.csv'),
      [CUSTOMER_FIELD.mailAddress],
      toCsvRows(customers),
    );

    await csvWizard.goto();
    await csvWizard.chooseBulkRegister();
    await csvWizard.uploadFile(csvPath);

    await csvWizard.mapColumn(0, CUSTOMER_FIELD.mailAddress);
    await csvWizard.skipHeaderCheckbox.check();
    await csvWizard.nextButton.click();

    await expect(csvWizard.registerButton).toBeVisible();

    // This case is about the customer records themselves, not group membership. The checkbox
    // arrives ticked, and leaving it that way without picking a group fails validation.
    await csvWizard.groupRegistrationCheckbox.uncheck();

    await csvWizard.submitRegister();
    await expect(csvWizard.registerButton).toBeHidden();

    // The list catches up once the job finishes. Poll rather than guess at a fixed wait.
    await expect
      .poll(
        async () => {
          await customerList.goto();
          const found = await Promise.all(customers.map((c) => customerList.rowByEmail(c.email).count()));
          return found.filter((count) => count > 0).length;
        },
        { timeout: 120_000, intervals: [2_000, 3_000, 5_000] },
      )
      .toBe(CUSTOMER_COUNT);
  });

  test('bulk delete removes the addresses it is given', async ({
    csvWizard,
    customerList,
    dataNamespace,
  }, testInfo) => {
    test.slow();

    const customers = buildCustomers(dataNamespace, CUSTOMER_COUNT);
    const csvPath = writeCsvFile(
      testInfo.outputPath('customers-to-delete.csv'),
      [CUSTOMER_FIELD.mailAddress],
      toCsvRows(customers),
    );

    await csvWizard.goto();
    await csvWizard.chooseBulkDelete();
    await csvWizard.uploadFile(csvPath);

    await csvWizard.deleteSkipHeaderCheckbox.check();
    await expect(csvWizard.deleteButton).toBeVisible();
    await csvWizard.submitDelete();
    await expect(csvWizard.deleteButton).toBeHidden();

    await expect
      .poll(
        async () => {
          await customerList.goto();
          const found = await Promise.all(customers.map((c) => customerList.rowByEmail(c.email).count()));
          return found.filter((count) => count > 0).length;
        },
        { timeout: 120_000, intervals: [2_000, 3_000, 5_000] },
      )
      .toBe(0);
  });
});
