import type { APIRequestContext, APIResponse } from '@playwright/test';

import { urls } from '@config/env';
import { parseCsv } from '@utils/csv';

/**
 * Endpoints of the public API, `POST {tenant}/api/v1/{func}/{action}`.
 *
 * Named after what the manual suite calls them so the mapping stays obvious.
 */
export const API_ENDPOINT = {
  /** Customer database field list. */
  customerPropertyList: 'custpropertylist/get',
  /** Delivery group and step-mail plan names. */
  groupAndStepMailList: 'groupsteplist/get',
  /** Builds a customer view URL. */
  customerViewUrl: 'custurl/get',
  /** Effectiveness measurement results for a given date or time. */
  measurementData: 'measuredatalist/get',
  /** Inquiry form list. */
  inquiryFormList: 'inquiryformlist/get',
  /** Answers submitted to a form. */
  inquiryFormAnswerList: 'inquiryformanswerlist/get',
  /** CSV一括登録・削除API — bulk customer register and delete. */
  customerCsvImport: 'custcsv/import',
} as const;

/**
 * Error codes the API returns in its JSON error body.
 *
 * `invalidParameter` carries a `description` array naming each offending parameter, which makes it
 * the cheapest way to learn what an endpoint requires without any documentation.
 */
export const API_ERROR = {
  missingToken: 11,
  invalidParameter: 100,
  noMatchingData: 200,
  malformedRequest: 202,
} as const;

/** Shape of the JSON body returned on failure. */
export type ApiErrorBody = {
  status: string;
  code: number;
  errors: {
    code: number;
    msg: string;
    description?: { name: string; msg: string }[];
  };
};

/**
 * `list` values accepted by `groupsteplist/get`. An empty string returns both kinds.
 */
export const GROUP_STEP_LIST = {
  group: 'group',
  step: 'step',
  both: '',
} as const;

/** `import_type` / `is_overwrite` / `is_synchronize` of `custcsv/import`, as the manual suite sends them. */
export const CSV_IMPORT_SETTING = {
  registerWithoutOverwrite: {
    import_type: '0',
    is_overwrite: '0',
    is_synchronize: '0',
  },
} as const;

/**
 * Thin wrapper over the tenant API.
 *
 * Two things to know before using it.
 *
 * **Success and failure have different content types.** A successful call returns
 * `text/csv;charset=UTF-8` — the payload is a CSV table, not JSON. Errors return JSON with a
 * `status`/`code`/`errors` shape. Parsing every response as JSON therefore fails on exactly the
 * calls that worked.
 *
 * **Requests are rationed.** The tenant allows 240 requests per day per API
 * (`haihai.api.request_daily.limit.get/post`). That is a hard server-side ceiling, so keep API
 * specs lean and do not use these endpoints to seed data for unrelated tests.
 */
export class RmmApiClient {
  constructor(private readonly request: APIRequestContext) {}

  /** Every endpoint is POST; a GET is rejected with error 202. */
  async call(endpoint: string, data: Record<string, unknown> = {}): Promise<APIResponse> {
    return this.request.post(new URL(endpoint, urls.api).toString(), {
      headers: { 'Content-Type': 'application/json' },
      data,
    });
  }

  /** Rows of a successful call, header row included. */
  async callForCsv(endpoint: string, data: Record<string, unknown> = {}): Promise<string[][]> {
    const response = await this.call(endpoint, data);
    return parseCsv(await response.text());
  }

  /**
   * The parsed JSON of a call that was expected to fail.
   *
   * Errors are the one place this API speaks JSON, so a caller reaching for this is by definition
   * on the failure path — `callForCsv` on the same request would hand back the error text chopped
   * into nonsense cells.
   */
  async callForError(endpoint: string, data: Record<string, unknown> = {}): Promise<ApiErrorBody> {
    const response = await this.call(endpoint, data);
    return (await response.json()) as ApiErrorBody;
  }

  /**
   * `custcsv/import`, the only endpoint that takes a file and the only one whose success is JSON.
   *
   * `import_settings` travels as a JSON *string* in a multipart field rather than as a nested
   * object, which is what the manual suite's POSTMAN form does (module 13 rows 470-471).
   */
  async importCustomerCsv(
    settings: Record<string, string>,
    csv: { name: string; content: string },
  ): Promise<APIResponse> {
    return this.request.post(new URL(API_ENDPOINT.customerCsvImport, urls.api).toString(), {
      multipart: {
        import_settings: JSON.stringify(settings),
        customer_list: {
          name: csv.name,
          mimeType: 'text/csv',
          buffer: Buffer.from(csv.content, 'utf8'),
        },
      },
    });
  }

  /**
   * Same endpoint over GET. Exists only so a spec can pin the rejection — the API accepts POST
   * exclusively and answers anything else with error 202.
   */
  async callUsingGet(endpoint: string): Promise<APIResponse> {
    return this.request.get(new URL(endpoint, urls.api).toString());
  }
}
