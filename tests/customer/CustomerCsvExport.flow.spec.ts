import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { expect, test } from '@fixtures/index';
import { readCsvFileAs } from '@utils/csv';
import { captureDownload } from '@utils/download';

/**
 * Manual case 0.事前準備 #2 — Export customer record.
 *
 * The manual step insists the export must include 「メールアドレス」. It already sits among the six
 * default columns, so the requirement is met without touching the field picker — but the test
 * proves it rather than assuming it, on the screen and again in the downloaded bytes.
 */
test.describe('customer CSV export', () => {
  test('default export includes the mail address column', async ({ csvExport }) => {
    await csvExport.gotoFromCustomerList();

    // [LiveDOM:action=SelectExportCustCsvField, #outputTarget default options]
    await expect(csvExport.exportedFields).toBeVisible();
    expect(await csvExport.exportedFieldLabels()).toContain(CUSTOMER_FIELD.mailAddress);

    // Step 2 renders column headers only when the header row was requested — without it the
    // preview is bare data, so this is the only configuration where the assertion is meaningful.
    await csvExport.writeHeaderRowCheckbox.check();
    await csvExport.goToStep2();

    await expect(csvExport.step2Heading).toBeVisible();
    await expect(csvExport.columnHeader(CUSTOMER_FIELD.mailAddress)).toBeVisible();
  });

  test('export downloads a Shift_JIS file with the expected header', async ({ csvExport }, testInfo) => {
    await csvExport.gotoFromCustomerList();
    await csvExport.writeHeaderRowCheckbox.check();
    await csvExport.goToStep2();

    await expect(csvExport.exportButton).toBeVisible();

    const { path, suggestedFilename } = await captureDownload(
      csvExport.page,
      () => csvExport.exportButton.click(),
      testInfo.outputPath('export-sjis.csv'),
    );

    // customer_data_{tenantId}_{n}_{YYYYMMDD}_{HHMMSS}.csv
    expect(suggestedFilename).toMatch(/^customer_data_\d+_\d+_\d{8}_\d{6}\.csv$/);

    // Shift_JIS is the DEFAULT here. Reading this as UTF-8 yields mojibake that still parses,
    // so the assertion below would fail in a way that hides the real cause.
    const rows = readCsvFileAs(path, 'shift_jis');
    const header = rows[0] ?? [];

    expect(header).toContain(CUSTOMER_FIELD.mailAddress);
    expect(rows.length).toBeGreaterThan(1);
  });

  test('ticking the UTF-8 option switches the file encoding', async ({ csvExport }, testInfo) => {
    await csvExport.gotoFromCustomerList();
    await csvExport.writeHeaderRowCheckbox.check();
    await csvExport.outputUtf8Checkbox.check();
    await csvExport.goToStep2();

    const { path } = await captureDownload(
      csvExport.page,
      () => csvExport.exportButton.click(),
      testInfo.outputPath('export-utf8.csv'),
    );

    const header = readCsvFileAs(path, 'utf-8')[0] ?? [];
    expect(header).toContain(CUSTOMER_FIELD.mailAddress);
  });
});
