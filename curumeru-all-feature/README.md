# curumeru-all-feature

E2E Playwright cho クルメル (Curumeru) – 全機能テスト v4.4, các tab 4. CSV / 5. その他 / 6.admin / 7.API(DBレス) / 11. メールテンプレート_E2E.
Bộ này độc lập với suite 配配メール ở gốc repo: `package.json`, `playwright.config.ts`, page object và fixture riêng.

## Cài đặt
```bash
cd curumeru-all-feature
npm install
npx playwright install chromium
cp .env.example .env   # điền host / ID / mật khẩu account test
```
Mạng công ty: set `NODE_EXTRA_CA_CERTS` tới file CA của proxy nếu npm lỗi SSL.

## Chạy
```bash
npm run test:all-feature                            # toàn bộ
npx playwright test bee-editor --project=CuruDBLess # case1 (DBレス)
npx playwright test bee-editor --project=CuruDB     # case2 (DB)
npx playwright test --project=Admin                 # システム管理
npx playwright show-report
```

## Cấu trúc
| Thư mục | Nội dung |
|---|---|
| `tests/all-feature/<số tab>-<tên>/` | 1 thư mục = 1 tab sheet (vd `11-mail-template` = tab「11. メールテンプレート_E2E」). Mỗi `test.step` = 1 bước n.m |
| `pages/` | Page object: Login, Admin, TemplateList, TemplateForm, TemplateView, BeeEditor |
| `fixtures/account.ts` | Đọc account theo project (CuruDBLess / CuruDB) từ `.env` |
| `fixtures/sjis.ts` | Encode Shift_JIS cho file CSV upload |
| `fixtures/images/` | Ảnh dùng cho「アップロード」(`e2e-image-1.png`) |
| `tools/` | Script dọn dữ liệu e2e |

## Tiền điều kiện môi trường
- Account phải bật option **HTMLエディタ** (システム管理 → アカウント → `is_html_editor`), nếu không sẽ không có「レスポンシブ対応エディタ」.
- Mỗi lần chạy 11-mail-template tạo 4 template tên `E2E-<account>-<n>-<timestamp>` (+ `_copy`); dọn bằng `npm run cleanup`.

## 11. メールテンプレート_E2E – `tests/all-feature/11-mail-template/`
- Chạy cả 2 project: `npx playwright test bee-editor`.

## 6.admin (システム管理) – `tests/all-feature/06-admin/`
- Chạy: `npx playwright test --project=Admin` (project riêng, không theo case1/case2).
- `.env` cần: `CURU_ADMIN_ID`, `CURU_ADMIN_PW` (tuỳ chọn `CURU_ADMIN_PATH`, mặc định `admin/`).
- Test「1. Luồng 配信ボックス」(1.1–1.3) và「2. Luồng アクセスログ」(2.1); tên step ghi dòng E2E-Rxx + dòng gốc 6.admin Lxx.
- Bước 1.1–1.2 (tạo 配信ボックス + đặt mật khẩu) tạo dữ liệu thật, không xoá được bằng màn hình → chỉ chạy khi `E2E_ADMIN_CREATE=1`; không bật thì 1.3 dùng box đầu tiên trên 一覧. Địa chỉ mail dùng domain `E2E_MAIL_DOMAIN`.
- Box mới ở trạng thái「作成中」vài phút, trong lúc đó trang user trắng → test tự thử lại tối đa 5 phút.

## 7.API(DBレス) – `tests/all-feature/07-api/`
- 15 API, 372 case. `cases.json` được sinh tự động từ tab gốc「7.API(DBレス)」– không sửa tay.
- Chỉ chạy trên CuruDBLess: `npx playwright test 07-api --project=CuruDBLess` (cần `CURU_DBLESS_API_PW`).
- Env tuỳ chọn: `E2E_DBLESS_CLICK_MAIL_ID` (mail có クリックURL; trống → skip case thành công của API URLクリック), `E2E_DBLESS_AREAID` / `E2E_DBLESS_SHOPID` (trống → skip case L17/L18).
- Mỗi case = 1 step, dùng `expect.soft`; response của mỗi case được attach vào report.
- Dữ liệu tạo ra: 配信リスト `E2E7-*` (API không xoá được), mail 一斉配信 đặt lịch 30 ngày sau → test tự huỷ bằng `CancelMailSchedule`; mail 個別配信 gửi ngay tới domain test.

## 5. その他 – `tests/all-feature/05-other/`
- Chạy cả 2 project: `npx playwright test 05-other`.
- 1. 多言語配信 / 5. CSV排他制御: thủ công → skip. 3. エラー解析: cần mail có「エラーレポートを表示する」, không có thì skip.
- 2. DKIM (CuruDB): đổi setting DKIM, tạo khoá e2e5* → `finally` trả về như cũ + xoá khoá. Dọn tay: `node tools/_cleanup5-dkim.mjs`.
- 4. サポートユーザ: đăng nhập システム管理 →「サポート」; kiểm tra không còn nút thao tác (nút bị vô hiệu là `span.noactive_btn`).
- 6. 本部/エリア/店舗 (CuruDB): tạo user E2E5-* → xoá ở `finally`. Dọn tay: `node tools/cleanup-e2e5-users.mjs`.

## 4. CSV – `tests/all-feature/04-csv/`
- Chạy: `npx playwright test 04-csv` (`csv.spec.ts` = phần A CuruDBLess, `csv-db.spec.ts` = phần B CuruDB).
- File CSV upload/import phải là **Shift_JIS** + dòng 1 là tên項目 – encode bằng `fixtures/sjis.ts`.
- A (DBレス): đổi 基本設定「配信リストのアップロード（アドレス重複チェック）」→ `finally` trả về như cũ; xoá 配信リスト `E2E4-*`.
- B (DB): tạo項目 読者DB `E2E4-*`, import 2 読者 `e2e4-*` vào 店舗「テスト用」→ `finally` xoá 読者 + 項目.
- L125 / L128: tab gốc ghi nhầm số Step → spec kiểm theo Step thực tế (Step 2 / Step 3).
