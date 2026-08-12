# What the manual suite says versus what the app does

Findings from reading 重要機能テスト第7版 v10.4 end to end while automating against
`haihaivmrv32.hdomain` / `TTAccount02`.

Two kinds of entry below. **Verified** means the app was opened and the DOM read — the sheet is
wrong or ambiguous and we know the answer. **Unresolved** means the sheet contradicts itself and
nobody has checked which side is right; those are questions for whoever owns the suite, not
something to guess at.

Nothing here is a complaint about the sheet. A 736-case procedure maintained across releases drifts;
the point is to write the drift down while it is cheap to fix.

---

## Verified against the live app

| #   | Sheet says                                                                                                                                        | App does                                                                                                                                                                                                                                                                                        | Where                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1   | 配信リストを確定するタイミング includes 「メール送信時」 (module 2 item titles)                                                                   | Only two options exist: **メール作成時** and **配信直前**                                                                                                                                                                                                                                       | `action=EditBasicSetting`                                                    |
| 2   | 基本設定 is reached via 各種設定 > 各種設定メニュー (module 2 No.9-12, module 0 row 20) _or_ via 各種設定 > システム設定 (No.3-7, module 0 row 9) | **システム設定** is correct. 各種設定 has two tabs, マスタ管理 and システム設定; there is no 各種設定メニュー                                                                                                                                                                                   | `action=MasterManagement` → `action=SettingHome` → `action=EditBasicSetting` |
| 3   | The button opening the format picker is 「メールの新規作成」 (8 rows) or 「テキスト/HTMLメールの新規作成」 (4 rows)                               | **メールの新規作成**                                                                                                                                                                                                                                                                            | 配信グループ管理, `action=StartEditGroupMail`                                |
| 4   | The control advancing STEP1 → STEP2 is never named                                                                                                | It is **「一時保存して次へ」** (`#btn_next`). Alongside it sit 「一時保存して閉じる」 and 「キャンセル」                                                                                                                                                                                        | STEP1 of the mail wizard                                                     |
| 5   | Nothing about the format picker being modal                                                                                                       | Choosing the format happens in a **ThickBox whose body is an iframe**, and an overlay blocks the page beneath until it is answered                                                                                                                                                              | `#selectMailTypeDialog`                                                      |
| 6   | CSV export "may take several minutes" (STEP1 warning text)                                                                                        | The export is a **direct download**, synchronous, and never appears on 一括登録・削除の処理結果                                                                                                                                                                                                 | `action=SelectExportCustCsvField`                                            |
| 7   | Nothing about export encoding                                                                                                                     | Default is **Shift_JIS**; UTF-8 only when 「日本語・英語以外を含む場合（UTF-8で書き出す）」 is ticked                                                                                                                                                                                           | downloaded file                                                              |
| 8   | `custcsv/import` returns `"status": "success"` and the next step reads the customer record (module 13 rows 470-472)                               | Success means **accepted, not registered**. A queue does the work; asking for the record straight afterwards gets 対象データが存在しません。                                                                                                                                                    | `custcsv/import` → `action=CsvReportList`                                    |
| 9   | Nothing distinguishes an API import from a wizard import on the result screen                                                                     | 処理内容 reads **【API連携】 顧客データベースへの一括登録** for the API path, and plain 顧客データベースへの一括登録 for the wizard                                                                                                                                                             | `action=CsvReportList`                                                       |
| 10  | Nothing about the two list endpoints treating a missing parameter differently                                                                     | `measuredatalist/get` rejects a missing `measuretype` with error **100** and names it in `errors.description`; `inquiryformanswerlist/get` answers a missing `formid` with error **200**, no complaint                                                                                          | both endpoints                                                               |
| 11  | Module 17 unpublishes a form as one step among many, with nothing said about why it matters                                                       | A published form **cannot be deleted at all**. Its delete dialog swaps the 削除 button for an OK and says 「公開中のフォームが含まれています」, so unpublishing is the only route to removing one                                                                                               | `action=InquiryFormList`                                                     |
| 12  | Module 5 turns 配信状態の自動同期 on and moves on, as if it were a setting like any other                                                         | It rewrites data. Switching it on propagates 配信停止 across every group and step-mail plan retroactively, and switching it off leaves the propagation in place. Rows 244-249 of the sheet are that rewrite happening                                                                           | `action=CustStatusMainte`                                                    |
| 13  | ポップアップ詳細 tells the reader to install the tag from 各種設定 > 各種設定メニュー > タグ設定                                                  | The app's own help text names a menu the app does not have — the same 各種設定メニュー finding 2 could not find. There are two tabs, マスタ管理 and システム設定                                                                                                                                | `action=ViewPopup`                                                           |
| 14  | Module 2 treats the mail format dialog as offering three choices                                                                                  | It offers **four**. The extra one is `use_ai_html`, and it is the one preselected today — this suite asserted 「HTMLメール（レスポンシブ対応エディタ）is preselected」, passed on it all morning, and then stopped. Which format arrives selected is not a stable thing to write a step against | `action=StartEditGroupMail`                                                  |
| 15  | Module 18 step 19 says to click the popup image, as if it went to 移動先URL                                                                       | The image links to **the tenant, not the destination**: `<host>:8002/popup/link/<uuid>`, `target="_blank"`. That hop is where リアクション数 is recorded; it answers 302 with 移動先URL. A step that checks the address bar is checking the second URL, not the link                            | rendered popup                                                               |
| 16  | Module 18 reads リアクション数 straight after the click                                                                                           | It is batched. Two minutes after a click the tenant answered with a 302 for, the counter was still 0 — the same delay the sheet already admits for フォーム表示回数 at row 572, but this time unstated                                                                                          | `action=PopupList`                                                           |
| 17  | Nothing about how the app refuses                                                                                                                | Every refusal is an **HTTP 200**. A dead session on a real screen renders the login form; a screen name the app does not have renders 「ページが見つかりません。」 — and so does a dead session on a bad name. Nothing in the response status separates any of it, which is why a tester who sees 「ページが見つかりません。」 should not assume the session died                                                                    | measured 2026-08-12, `index.php`                                             |
| 18  | Nothing about a rate limit                                                                                                                       | The app blocks a client it considers too fast: 「問題が発生したようです。」, with 「短期間に多くのアクセスをした」 among its own examples. It cleared within minutes both times. This is what failed the full automated suite — three specs, twice in a row — and a manual tester clicking briskly through a module would meet the same screen                                                                            | measured 2026-08-12, full-suite runs                                         |
| 19  | Module 14 opens 【特殊メールアドレス配信】重要機能テストグループ and registers a CSV into it                                                        | **That group is not on the tenant.** 配信グループ has exactly four rows — 重要機能テストグループ１, 配信リストコピー用グループ, 【A/Bテスト】重要機能テストグループ１, 【MA用】重要機能テストグループ１ — and none of them is it. Either the group was removed, or the module has never been run on this tenant. Worth asking before anyone creates it                                                                              | measured 2026-08-12, `action=GroupHome`                                      |

## Unresolved contradictions inside the sheet

Each of these has two readings and the sheet supports both.

**Module 2 — Group mail**

1. **Test item No.2 does not exist.** Column A goes 1 → 3 with no hidden or merged row. Either a
   case was removed without renumbering, or it lives somewhere else.
2. **The STEP4 submit button has two names**: 「配信確定」 (8 rows) and 「確定」 (5 rows). Only one can
   be the label. Unverified here — reaching STEP4 means committing to a real send.
3. **No.5, No.6, No.7 have no STEP2 row at all** — STEP1 jumps straight to STEP3.
4. **Step numbers are broken** in places: No.5 runs 6 → 7 → 9; No.3 uses step 10 twice after 11 and
   12 have already been used.
5. **No.3's title says FROM setting（normal）** but its instruction specifies
   固定のFromアドレス（DKIM署名Fromアドレス）.
6. **The easy-click expectation contradicts the URL inserted**: No.6, No.7, No.13, No.14 insert
   `https://www.rakus.co.jp/` but expect the HaiHai home page to open.
7. **No.13 and No.14 set 即時配信** but expect 「Được đặt lịch gửi thành công」 (scheduled).
8. **The extraction count drops 9 → 7 → 6.** The 9 → 7 step is explained by two records being set to
   配信停止; nothing accounts for 7 → 6.
9. **`##__prop_1__##` resolves inconsistently** — rendered as [お名前] in No.1 and [会社名] in
   No.3-No.7, while No.3's instruction calls it the （お名前） merge tag.
10. **Two different login URLs**: module 0 gives `…/imp_func_test/index.php`, the support notes
    inside module 2 give `…/imp_func_test_3/index.php`.
11. **Subject prefixes mix separators** — `2_1`, `2_3`, `2_4` … versus `2-10`, `2-11`, `2-13`.
    No.8 refers to No.1's mail as "2-1" while No.1 created it as "2_1".

**Module 18 — Popup**

12. **The module never deletes the popups it creates.** Two new popup records per run, kept
    forever, with image uploads alongside them.
13. **「thu nhỏ」 and 「phóng to」 are Vietnamese words inside Japanese corner brackets** where every
    other bracketed token is a verbatim JP label. **Resolved:** they are icon buttons with no text
    at all, and their aria-labels are 「ポップアップを最小化」 and 「ポップアップを開く」 — open,
    not maximise. Read off a rendered popup, and now used by
    `popup/PopupDisplay.flow.spec.ts`. The steps would be followable if the sheet said that.
14. **Minimize/maximize is exercised on the wrong popup** — the steps act on popup _1, but the
    minimise behaviour was configured on popup _2.
15. **Webページ表示数 = 3 is unexplained**: the module loads the page twice.
16. **The save button of the popup editor is never named** anywhere in the module.

**Modules 6 and 7 — A/B test**

17. **The winner contradicts itself.** The module header says 「Mail Win は mail B」 and the steps
    make B win, but step 14 of both items notes 「Mail A は Win」.
18. **STEP numbering collides** — two consecutive rows both labelled STEP4.
19. **Full-width and half-width are mixed in the same feature name**: 「A／Bテスト配信」 in the menu
    versus 「Ａ/Ｂテスト一覧」 on the screens. A locator cannot assume either normalisation.
20. **The easy-click URL registered differs from the one inserted** — `http://hai2mail.jp` versus
    `https://www.hai2mail.jp/`.

---

## Two things worth acting on regardless

**Live credentials are pasted into the sheet.** A Gmail account with its password, and a Yahoo
account with its password, sit in plain cells of module 2. Anyone with read access to the sheet has
them. They are deliberately not reproduced here and must never be copied into a spec file — this
repo reads secrets from `.env` and from the app itself for exactly that reason.

**Several modules leave the tenant dirtier than they found it.** Module 2 flips
配信リストを確定するタイミング and 配信禁止時間帯 tenant-wide and never restores them, changes two
customer records to 配信停止 permanently, and registers new customers into the shared test group.
Module 18 accumulates popups and uploads. That is survivable for a procedure run once per release by
one person, but it means a later run does not start from the same state as an earlier one — which is
also why the automated specs here restore what they change and clean up what they create.

---

## How this maps to the automated suite

Where the app was verified, the spec encodes the app's behaviour and asserts loudly if it changes.
`setting/BasicSetting.flow.spec.ts` asserts that 「メール送信時」 does **not** exist, so if a future
release adds it the suite says so rather than quietly passing.

Where the sheet is ambiguous and checking would mean sending real mail, nothing is automated and
`tests/COVERAGE.md` records why.
