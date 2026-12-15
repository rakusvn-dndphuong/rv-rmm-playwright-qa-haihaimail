/**
 * 全機能テスト v4.4 – tab「7.API(DBレス)_E2E」(dịch từ tab gốc「7.API(DBレス)  」, 15 API)
 * Sheet: 1UmqwX_CwaqjCr2s5r9g-Zh-zLywiOdQKcESusId_mJQ (gid 1388678120)
 * Chỉ chạy trên project CuruDBLess (tab gốc chỉ có cột case1).
 *
 * cases.json SINH TỰ ĐỘNG từ tab gốc (gws-sheets/_e2e7_parse.js) – thứ tự = thứ tự tab gốc.
 * Mỗi API = 1 test, mỗi case = 1 test.step; dùng expect.soft để 1 case sai không chặn các case sau.
 *
 * Env:
 *   CURU_DBLESS_API_PW   API パスワード (各種設定 > API連携) – bắt buộc
 *   E2E_DBLESS_AREAID    ID エリア có sẵn – để trống thì skip case đăng ký vào エリア (L17)
 *   E2E_DBLESS_SHOPID    ID 店舗 có sẵn – để trống thì skip case đăng ký vào 店舗 (L18)
 *   E2E_MAIL_DOMAIN      domain nhận được mail (mặc định user01.haihaivmrv39.hdomain)
 *   E2E_DBLESS_CLICK_MAIL_ID  mail_id mail đã 配信完了 có クリックカウントURL – trống thì skip case thành công của API URLクリック
 *
 * Dữ liệu tạo ra: 配信リスト tên E2E7-* (API không có chức năng xoá);
 * mail 一斉配信 đặt lịch 30 ngày sau (kể cả mail tạo để test 日時変更 / キャンセル) → huỷ ở cuối mỗi test;
 * mail 個別配信 / テストメール gửi ngay tới domain nhận mail test.
 */
import { test, expect } from '../../../fixtures/account';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import cases from './cases.json';

type Case = {
  title: string; L: string; exp: string;
  set?: Record<string, string>; omit?: string[]; file?: Record<string, string>;
  special?: 'badUrl' | 'emptyUrl' | 'badAction' | 'emptyAction' | 'noAction'; needs?: 'AREA' | 'SHOP';
  ok?: boolean; code?: string; status?: string; notSend?: boolean; noExp?: boolean; note?: string;
};

const API_PW = process.env.CURU_DBLESS_API_PW ?? '';
const AREA = process.env.E2E_DBLESS_AREAID ?? '';
const SHOP = process.env.E2E_DBLESS_SHOPID ?? '';
const DOMAIN = process.env.E2E_MAIL_DOMAIN || 'user01.haihaivmrv39.hdomain';
// mail_id 1 mail 一斉配信 đã 配信完了, có クリックカウントURL (tạo trên màn hình) – để trống thì skip case thành công của API URLクリック
const CLICK_MAIL = process.env.E2E_DBLESS_CLICK_MAIL_ID ?? '';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
const futureDate = (days: number) => `${ymd(new Date(Date.now() + days * 86400_000))} 10:00`;

// ---- File đính kèm / CSV ----
type FilePart = { name: string; mimeType: string; buffer: Buffer };
type Params = Record<string, string | FilePart>;
const csv = (body: string, name = 'e2e7.csv'): FilePart => ({ name, mimeType: 'text/csv', buffer: Buffer.from(body, 'utf8') });
const NORMAL_CSV = () => csv(`メールアドレス\r\ne2e7-list@${DOMAIN}\r\n`);
function makeFile(kind: string): FilePart {
  switch (kind) {
    case 'big30': { // > 30MB
      const line = `e2e7-big@${DOMAIN}\r\n`;
      return csv('メールアドレス\r\n' + line.repeat(Math.ceil((31 * 1024 * 1024) / line.length)), 'e2e7-big.csv');
    }
    case 'blankCol': return csv(`メールアドレス,,名前\r\ne2e7-list@${DOMAIN},,E2E\r\n`, 'e2e7-blank.csv');
    case 'big3': return { name: 'e2e7-attach.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(3 * 1024 * 1024 + 1024, 0x61) };
    case 'empty': return { name: '', mimeType: 'application/octet-stream', buffer: Buffer.alloc(0) };
    default: throw new Error('kind file không hỗ trợ: ' + kind);
  }
}

// ---- Tham số bình thường của từng API ($RESERVED / $SENT được thay khi gửi) ----
function baseParams(key: string, stamp: string): Params {
  const c = { transport_password: API_PW, charset: '1', return_format: 'xml' };
  const body = { subject: `E2E7 ${key} ${stamp}`, html_part: `<p>E2E7 ${stamp}</p>`, text_part: `E2E7 ${stamp}` };
  const from = { from_address: `e2e7@${DOMAIN}`, from_name: 'E2E7' };
  const today = new Date();
  const range = { from_date: ymd(new Date(Date.now() - 90 * 86400_000)), to_date: ymd(today) };
  switch (key) {
    case 'list': {
      const { return_format, ...rest } = c; // tab gốc: API 配信リスト登録 không chỉ định return_format (mặc định csv)
      return { ...rest, csvfile: NORMAL_CSV(), list_name: `E2E7-${stamp}`, list_target: '1', report_option: '1' };
    }
    case 'mail':
      return { ...c, mail_lang: '0', csvfile: NORMAL_CSV(), list_name: `E2E7-${stamp}`, ...from, ...body,
        schedule_type: '2', schedule_date: futureDate(30), report_option: '1' };
    case 'lite':
      return { ...c, ...from, to_address: `e2e7-lite@${DOMAIN}`, replacement_data: '名前\nE2E7',
        mail_group_code: 'E2E7', ...body, schedule_type: '1', report_option: '1' };
    case 'edit': return { ...c, mail_id: '$RESERVED', schedule_type: '2', schedule_date: futureDate(31) };
    case 'cancel': return { ...c, mail_id: '$RESERVED' };
    case 'test': return { ...c, test_address: `e2e7-test@${DOMAIN}`, ...from, ...body };
    case 'err': case 'monthly': return { ...c };
    case 'maillist': return { ...c, mail_status: '3', mail_type: '2', ...range };
    case 'litelist': return { ...c, ...range, mail_group_code: 'E2E7', delivery_results: '', open_html_mail: '' };
    case 'info': case 'sender': case 'failure': return { ...c, mail_id: '$SENT' };
    case 'read': return { ...c, mail_id: '$SENT', read_flag: 'read' };
    case 'click': return { ...c, mail_id: '$SENT', click_flag: 'clicked' };
  }
  throw new Error(key);
}

function resolve(v: string): string {
  switch (v) {
    case '$AREA': return AREA;
    case '$SHOP': return SHOP;
    case '$LONG901': return 'あ'.repeat(901);
    case '$LONG991': return 'a'.repeat(991);
    case '$REPL_MISMATCH': return '名前,年齢\nE2E7'; // 2 dòng nhưng số cột tên mục (2) ≠ số cột dữ liệu (1)
    default: return v;
  }
}

// ---- Đọc response: XML hoặc CSV, encoding theo charset (UTF-8 / SJIS / EUC-JP) ----
type Parsed = { http: number; body: string; code: string; status: string; mailId: string };
function decode(buf: Buffer): string {
  const u = new TextDecoder('utf-8').decode(buf);
  if (!u.includes('�')) return u;
  for (const enc of ['euc-jp', 'shift_jis']) {
    const s = new TextDecoder(enc).decode(buf);
    if (!s.includes('�')) return s;
  }
  return u;
}
async function parse(res: APIResponse): Promise<Parsed> {
  const body = decode(await res.body()).trim();
  const x = (t: string) => body.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1] ?? '';
  let code = x('code'), status = x('status'), mailId = x('mail_id') || x('lite_mail_id');
  if (!code && /^CODE,STATUS/.test(body)) {
    const [hdr, row] = body.split(/\r?\n/);
    const h = hdr.split(','), r = (row ?? '').split(',');
    code = r[0] ?? ''; status = r[1] ?? '';
    const i = h.findIndex((c) => /MAIL_ID/i.test(c));
    if (i >= 0) mailId = r[i] ?? '';
  }
  return { http: res.status(), body, code, status, mailId };
}

async function send(request: APIRequestContext, url: string, action: string | null, params: Params) {
  const multipart: Params = action === null ? { ...params } : { action, ...params };
  return request.post(url, { multipart, ignoreHTTPSErrors: true, timeout: 120_000 });
}

/** Chờ mail đạt trạng thái `want` (メール情報詳細取得 → mail_status). Mail vừa tạo cần vài giây xử lý (mail_status trống). */
async function waitStatus(request: APIRequestContext, url: string, id: string, want: string, timeoutMs: number) {
  let last = '';
  await expect(async () => {
    const p = await parse(await send(request, url, 'GetMailInfo', { transport_password: API_PW, charset: '1', return_format: 'xml', mail_id: id }));
    last = p.body.match(/<mail_status>([^<]*)/)?.[1] ?? '';
    expect(last).toBe(want);
  }).toPass({ timeout: timeoutMs, intervals: [2_000, 5_000, 10_000] }).catch(() => {
    throw new Error(`mail_id ${id}: chờ「${want}」quá ${timeoutMs / 1000}s, hiện tại「${last}」`);
  });
}

/** Tiền đề API 日時変更 / キャンセル: 1 mail 一斉配信 đặt lịch 30 ngày sau, trạng thái 配信待ち */
async function createReserved(request: APIRequestContext, url: string) {
  const p = await parse(await send(request, url, 'CreateNewMail', baseParams('mail', `rsv-${Date.now()}`)));
  if (!p.mailId) throw new Error('Không tạo được mail đặt lịch: ' + p.body.slice(0, 200));
  await waitStatus(request, url, p.mailId, '配信待ち', 60_000);
  return p.mailId;
}

/** Tiền đề các API 取得 theo mail_id: 1 mail 一斉配信 tạo bằng API, gửi ngay (即時配信) và đã 配信完了 */
async function createSentMail(request: APIRequestContext, url: string) {
  const p = await parse(await send(request, url, 'CreateNewMail', { ...baseParams('mail', `sent-${Date.now()}`), schedule_type: '1', schedule_date: '' }));
  if (!p.mailId) throw new Error('Không tạo được mail 即時配信: ' + p.body.slice(0, 200));
  await waitStatus(request, url, p.mailId, '配信完了', 5 * 60_000);
  return p.mailId;
}

for (const api of cases.apis) {
  test(`${api.no}. ${api.title}`, async ({ request, account }, info) => {
    test.skip(info.project.name !== 'CuruDBLess', 'Tab 7.API(DBレス) chỉ có case1 (DBレス)');
    test.skip(!API_PW, 'Chưa set CURU_DBLESS_API_PW (API パスワード của account DBレス)');
    test.setTimeout(15 * 60_000);
    const url = account.baseURL + 'api/index.php';
    const toCancel: string[] = [];
    const sent = ['info', 'sender', 'failure', 'read', 'click'].includes(api.key) ? await createSentMail(request, url) : '';
    if (sent) info.annotations.push({ type: 'mail_id 配信完了', description: sent });
    let n = 0;

    for (const g of api.groups) {
      for (const [i, c] of (g.cases as Case[]).entries()) {
        const stepNo = `${api.no}.${g.no}.${i + 1}`;
        await test.step(`${stepNo} ${c.title} (7.API ${c.L})`, async () => {
          if (c.needs === 'AREA' && !AREA) return void info.annotations.push({ type: 'skip', description: `${stepNo}: chưa set E2E_DBLESS_AREAID` });
          if (c.needs === 'SHOP' && !SHOP) return void info.annotations.push({ type: 'skip', description: `${stepNo}: chưa set E2E_DBLESS_SHOPID` });

          const params = baseParams(api.key, `${Date.now()}-${++n}`);
          for (const [k, v] of Object.entries(c.set ?? {})) params[k] = resolve(v);
          for (const [k, kind] of Object.entries(c.file ?? {})) params[k] = makeFile(kind);
          // API 個別配信: base là 即時配信 (không để mail chờ gửi tồn đọng) → case kiểm tra schedule_date thì đổi sang 予約配信
          const touches = [...Object.keys(c.set ?? {}), ...(c.omit ?? [])];
          if (api.key === 'lite' && touches.includes('schedule_date') && !touches.includes('schedule_type')) {
            params.schedule_type = '2';
            if (!('schedule_date' in (c.set ?? {})) && !(c.omit ?? []).includes('schedule_date')) params.schedule_date = futureDate(30);
          }
          for (const k of c.omit ?? []) delete params[k];
          if (params.mail_id === '$RESERVED') { params.mail_id = await createReserved(request, url); toCancel.push(params.mail_id as string); }
          if (params.mail_id === '$SENT') {
            // API URLクリック: chỉ trả dữ liệu cho mail có クリックカウントURL – loại URL này chỉ gắn được khi tạo mail trên màn hình
            if (api.key === 'click' && CLICK_MAIL) params.mail_id = CLICK_MAIL;
            else if (api.key === 'click' && c.ok) return void info.annotations.push({ type: 'skip', description: `${stepNo}: chưa set E2E_DBLESS_CLICK_MAIL_ID` });
            else params.mail_id = sent;
          }

          // リクエストサーバ / 取得API sai, trống, bị xoá → request không tới được API
          if (c.special === 'emptyUrl') {
            await expect.soft(request.post('', { multipart: { action: api.action } })).rejects.toThrow();
            return;
          }
          if (c.special) {
            const target = c.special === 'badUrl' ? account.baseURL + 'api-wrong/index.php' : url;
            const action = c.special === 'badAction' ? api.action + 'Wrong' : c.special === 'emptyAction' ? '' : c.special === 'noAction' ? null : api.action;
            const p = await parse(await send(request, target, action, params));
            await info.attach(`${stepNo} response`, { body: `HTTP ${p.http}\n${p.body.slice(0, 1000)}`, contentType: 'text/plain' });
            expect.soft(p.http, `${stepNo} HTTP`).toBe(404);
            expect.soft(p.code, `${stepNo} không có response API`).toBe('');
            return;
          }

          const p = await parse(await send(request, url, api.action, params));
          await info.attach(`${stepNo} response`, { body: `HTTP ${p.http}\n${p.body.slice(0, 2000)}`, contentType: 'text/plain' });
          if (api.key === 'mail' && p.mailId) toCancel.push(p.mailId);
          const actual = `thực tế: ${p.body.slice(0, 200)}`;
          if (c.notSend) {
            expect.soft(p.code, `${stepNo} mong đợi request không được gửi – ${actual}`).toBe('');
          } else if (c.ok) {
            expect.soft(p.http, `${stepNo} HTTP`).toBe(200);
            // Thành công: XML trả 10200/success; CSV thành công có thể trả body rỗng hoặc dữ liệu
            const okCode = p.code === '10200' || (!p.code && !/^CODE,STATUS/.test(p.body));
            expect.soft(okCode, `${stepNo} mong đợi thành công – ${actual}`).toBe(true);
          } else if (c.code) {
            expect.soft(p.code, `${stepNo} CODE – ${actual}`).toBe(c.code);
            expect.soft(p.status.trim(), `${stepNo} STATUS`).toBe(c.status);
          } else {
            info.annotations.push({ type: 'no-expected', description: `${stepNo}: tab gốc không ghi Expected – ${actual}` });
          }
        });
      }
    }

    // Dọn: huỷ các mail 一斉配信 còn đang đặt lịch (không phải bước của sheet)
    for (const id of toCancel) {
      await send(request, url, 'CancelMailSchedule', { transport_password: API_PW, charset: '1', return_format: 'xml', mail_id: id });
    }
  });
}
