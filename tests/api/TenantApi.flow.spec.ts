import { API_ENDPOINT, API_ERROR, CSV_IMPORT_SETTING, GROUP_STEP_LIST } from '@api/rmm-api-client';
import { CUSTOMER_FIELD } from '@data/factories/customer.factory';
import { env, urls } from '@config/env';
import { expect, test } from '@fixtures/index';
import { DELIVERY_GROUP } from '@pages/group/group-list.page';

/**
 * Manual case 15. 連携API — currently exercised by hand through POSTMAN.
 *
 * Kept deliberately small. The tenant caps API traffic at 240 requests per day per API, so a full
 * pass of this file spends roughly fifteen. Do not grow it into a data-seeding mechanism.
 *
 * Every request body here is copied from the POSTMAN bodies in the manual sheet rather than
 * inferred, because the API has no documentation this repo can reach.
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
      const response = await anonymous.post(new URL(API_ENDPOINT.customerPropertyList, urls.api).toString(), {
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

  test('the group/step filter actually partitions the list', async ({ rmmApi }) => {
    // Two calls rather than one: the point is that `list` narrows the result, which a single
    // response cannot show. Group and step names are asserted against the UI's known groups
    // instead of against the 種別 literal, which nothing here has seen.
    const groups = await rmmApi.callForCsv(API_ENDPOINT.groupAndStepMailList, {
      search: { list: GROUP_STEP_LIST.group }, // [Sheet:重要機能テスト第7版 row491]
    });
    const steps = await rmmApi.callForCsv(API_ENDPOINT.groupAndStepMailList, {
      search: { list: GROUP_STEP_LIST.step }, // [Sheet:重要機能テスト第7版 row493]
    });

    const kindsOf = (rows: string[][]) => new Set(rows.slice(1).map((row) => row[0]));
    const namesOf = (rows: string[][]) => rows.slice(1).map((row) => row[2]);

    expect(kindsOf(groups).size).toBe(1);
    expect(kindsOf(steps).size).toBe(1);
    expect([...kindsOf(groups)]).not.toEqual([...kindsOf(steps)]);

    expect(namesOf(groups)).toContain(DELIVERY_GROUP.importantFunctionTest1.name);
    expect(namesOf(steps)).not.toContain(DELIVERY_GROUP.importantFunctionTest1.name);
  });

  test('customer view URLs are built for every customer and for one', async ({ rmmApi }) => {
    // An empty string in the array means "all", which is easy to misread as "none".
    const all = await rmmApi.callForCsv(API_ENDPOINT.customerViewUrl, {
      search: { mailaddr: [''] }, // [Sheet:重要機能テスト第7版 row496]
    });

    expect(all[0]).toEqual(['顧客ID', 'メールアドレス', 'URL']); // [Sheet:重要機能テスト第7版 row496 expected]
    expect(all.length).toBeGreaterThan(1);

    const customerId = all[1]?.[0] ?? '';
    const address = all[1]?.[1] ?? '';
    const viewUrl = all[1]?.[2] ?? '';
    expect(address).not.toBe('');
    expect(viewUrl).not.toBe('');
    expect(new URL(viewUrl).hostname).toBe(env.hostname);

    const one = await rmmApi.callForCsv(API_ENDPOINT.customerViewUrl, {
      search: { mailaddr: [address] }, // [Sheet:重要機能テスト第7版 row497]
    });

    expect(one.slice(1)).toHaveLength(1);
    expect(one[1]?.[0]).toBe(customerId);
  });

  test('an address with no customer record is refused rather than given an empty URL', async ({ rmmApi }) => {
    const body = await rmmApi.callForError(API_ENDPOINT.customerViewUrl, {
      search: { mailaddr: ['error@error.com'] }, // [Sheet:重要機能テスト第7版 row500]
    });

    expect(body.status).toBe('error');
    expect(body.errors.code).toBe(API_ERROR.noMatchingData);
    expect(body.errors.msg).toContain('対象データが存在しません'); // [Sheet:重要機能テスト第7版 row500 expected]
  });

  test('the form list matches フォーム一覧, published or not', async ({ rmmApi, inquiryFormList }) => {
    const rows = await rmmApi.callForCsv(API_ENDPOINT.inquiryFormList, {}); // [Sheet:重要機能テスト第7版 row521]

    expect(rows[0]).toEqual(['ID', '名称']); // [Sheet:重要機能テスト第7版 row521 expected]

    await inquiryFormList.goto();
    const onScreen = await inquiryFormList.formNames();

    // The sheet is explicit that the API ignores publication state, so the two sides must agree
    // exactly — a shorter API list would mean non-public forms are being filtered out.
    expect(new Set(rows.slice(1).map((row) => row[1]))).toEqual(new Set(onScreen));
  });

  test('a measurement query without measuretype names the parameter it wants', async ({ rmmApi }) => {
    // The data path needs a mail that was delivered and opened, which this suite cannot produce.
    // The rejection is what stays deterministic, and its description is how the contract is
    // discoverable at all.
    const body = await rmmApi.callForError(API_ENDPOINT.measurementData, {
      search: { date: '2023-07-23', include_customer_data: '1' }, // [Sheet:重要機能テスト第7版 row508]
    });

    expect(body.status).toBe('error');
    expect(body.errors.code).toBe(API_ERROR.invalidParameter);
    expect(body.errors.description?.map((item) => item.name)).toContain('measuretype');
  });

  test('an answer query without formid finds nothing instead of complaining', async ({ rmmApi }) => {
    // Worth pinning because it contradicts its neighbour: measuredatalist/get rejects a missing
    // measuretype and names it, while this endpoint does not treat formid as required at all and
    // answers "no matching data". Two endpoints of the same API, two different contracts.
    const body = await rmmApi.callForError(API_ENDPOINT.inquiryFormAnswerList, {
      search: { fromdate: '2023-10-16', todate: '2023-10-18' }, // [Sheet:重要機能テスト第7版 row523]
    });

    expect(body.status).toBe('error');
    expect(body.errors.code).toBe(API_ERROR.noMatchingData);
  });

  test('CSV import queues a registration and the report screen confirms it', async ({
    rmmApi,
    customerList,
    csvReportList,
    customerRecords,
    dataNamespace,
  }) => {
    const email = `${dataNamespace}_api@example.com`;
    customerRecords.track(email);

    // No column-mapping step on this path, so the header carries the field name itself.
    const response = await rmmApi.importCustomerCsv(
      { ...CSV_IMPORT_SETTING.registerWithoutOverwrite, login_id: env.username }, // [Sheet:重要機能テスト第7版 row470]
      { name: 'api-import.csv', content: `${CUSTOMER_FIELD.mailAddress}\r\n${email}\r\n` },
    );

    // The one endpoint whose success is JSON rather than CSV — and success here means the file was
    // accepted, nothing more. A queue does the registering, so asking for the record immediately
    // afterwards finds nothing and says so with an error body.
    const body = (await response.json()) as { status: string; code: number };
    expect(body.status).toBe('success'); // [Sheet:重要機能テスト第7版 row470 expected]
    expect(body.code).toBe(200);

    await expect
      .poll(
        async () => {
          await customerList.searchFor(email);
          return customerList.rowByEmail(email).count();
        },
        { timeout: 60_000, intervals: [1_000, 2_000, 5_000] },
      )
      .toBe(1);

    // 一括登録・削除の処理結果, the screen the manual suite checks at module 13 step 472. API imports
    // are labelled 【API連携】 there; the wizard's are not.
    await csvReportList.goto();
    const latest = await csvReportList.latestResult();
    expect(latest.status).toBe('完了'); // [Screenshot: action=CsvReportList 2026-08-10]
    expect(latest.content).toContain('【API連携】'); // [Screenshot: action=CsvReportList 2026-08-10]
    expect(latest.success).toBe(1);
    expect(latest.failure).toBe(0);
  });
});
