import type { APIRequestContext, APIResponse } from '@playwright/test';

import { API_BASE_URL } from '@config/env';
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

/** Error codes the API returns in its JSON error body. */
export const API_ERROR = {
  missingToken: 11,
  malformedRequest: 202,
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
    return this.request.post(new URL(endpoint, API_BASE_URL).toString(), {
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
   * Same endpoint over GET. Exists only so a spec can pin the rejection — the API accepts POST
   * exclusively and answers anything else with error 202.
   */
  async callUsingGet(endpoint: string): Promise<APIResponse> {
    return this.request.get(new URL(endpoint, API_BASE_URL).toString());
  }
}
