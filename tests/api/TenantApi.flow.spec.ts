import { API_ENDPOINT, API_ERROR } from '@api/rmm-api-client';
import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { API_BASE_URL } from '@config/env';
import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';

/**
 * Manual case 15. 連携API — currently exercised by hand through POSTMAN.
 *
 * Kept deliberately small. The tenant caps API traffic at 240 requests per day per API, so this
 * spec spends five and no more. Do not grow it into a data-seeding mechanism.
 */
test.describe('tenant API v1', () => {
  test('customer property list returns the tenant database fields', async ({ rmmApi }) => {
    const rows = await rmmApi.callForCsv(API_ENDPOINT.customerPropertyList);

    // Success comes back as text/csv, not JSON: header row then one row per field.
    expect(rows[0]).toEqual(['ID', '項目名']);

    const fieldNames = rows.slice(1).map((row) => row[1]);
    expect(fieldNames).toContain(CUSTOMER_FIELD.mailAddress);
  });

  test('group and step-mail list matches what the UI shows', async ({ rmmApi }) => {
    const rows = await rmmApi.callForCsv(API_ENDPOINT.groupAndStepMailList);

    expect(rows[0]).toEqual(['種別', 'ID', '名称']);

    const names = rows.slice(1).map((row) => row[2]);
    expect(names).toContain(DELIVERY_GROUP.importantFunctionTest1.name);
    expect(names).toContain(DELIVERY_GROUP.deliveryListCopySource.name);
  });

  test('a call without the token is rejected', async ({ playwright }) => {
    const anonymous = await playwright.request.newContext({ ignoreHTTPSErrors: true });
    try {
      const response = await anonymous.post(new URL(API_ENDPOINT.customerPropertyList, API_BASE_URL).toString(), {
        headers: { 'Content-Type': 'application/json' },
        data: {},
      });

      // Errors arrive as JSON even though success is CSV.
      expect(response.status()).toBe(400);
      const body = (await response.json()) as { status: string; errors: { code: number } };
      expect(body.status).toBe('error');
      expect(body.errors.code).toBe(API_ERROR.missingToken);
    } finally {
      await anonymous.dispose();
    }
  });

  test('a GET is rejected as a malformed request', async ({ rmmApi }) => {
    // Every endpoint is POST-only. Pinned rather than assumed, since a wrong method returns 400
    // with a JSON body that looks nothing like the CSV a working call produces.
    const response = await rmmApi.callUsingGet(API_ENDPOINT.customerPropertyList);

    expect(response.status()).toBe(400);
    const body = (await response.json()) as { status: string; errors: { code: number } };
    expect(body.status).toBe('error');
    expect(body.errors.code).toBe(API_ERROR.malformedRequest);
  });
});
