# Coverage against 重要機能テスト第7版 v10.4

Source of truth: Google Sheet `1bQx7Cb_jed5GZnZ23HK2PeAcgFit3cEVeL-4OBcA3Ug`, tab
`Important function test 7th version` — the tab **without** a version suffix; six older tabs share
that prefix (`_v8.4` through `_v10.3`) and match it on a fuzzy search. 19 modules and **776 cases** —
a case being a row with an expected result in column F, which is how the sheet counts them too
(`I3` = `=countif(H3:H870,"ok")` = 776, over the same rows). 81 numbered items sit above them.

The 650 this file used to quote counted column D, the step column. See
`docs/e2e-coverage-haihai-v10.4.md` for the per-module split and the case-level E2E verdicts.

Read straight from column A on 2026-08-12, the module headers are numbered **0-19 with no 9** — the
sheet skips that number, the same way it skips 「Test item No.2」 inside module 2. Until that date
this file listed only the modules someone had already touched, so 3, 6, 14 and 16 were absent
entirely; they are in the Not automated table below now, with what blocks each one.

Per-feature detail lives next to the specs in `<Feature>.csv-coverage.md`.

## Automated

| Manual case                                          | Spec                                                | Notes                                                                                                                                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.事前準備 #1 Login                                  | `setup/auth.setup.ts`, `smoke/login.spec.ts`        | One login per suite, shared as storage state                                                                                                                                                                           |
| 0.事前準備 #2 Export customer record                 | `customer/CustomerCsvExport.flow.spec.ts`           | Direct download, not a queued job. Covers Shift_JIS default and the UTF-8 option                                                                                                                                       |
| 0.事前準備 #3 Clear customer record                  | `customer/CustomerCsv.flow.spec.ts`                 | Bulk delete, scoped to rows the run created                                                                                                                                                                            |
| 0.事前準備 #4 配信リスト確定タイミング               | `setting/BasicSetting.flow.spec.ts`                 | Switches the setting and restores it                                                                                                                                                                                   |
| 0.事前準備 #8 API setting                            | `setting/BasicSetting.flow.spec.ts`                 | Read-only: token exists, API IP restriction is しない. Regeneration deliberately not automated                                                                                                                         |
| 1.顧客登録 #1 CSV一括登録                            | `customer/CustomerCsv.flow.spec.ts`                 | Single column mapped to メールアドレス                                                                                                                                                                                 |
| 1.顧客登録 #2 Form registration                      | `form/InquiryFormRegistration.flow.spec.ts`         | Full path: public form on port 8002 → customer record → cleanup. Builds **its own** form rather than answering a shared one — an answer cannot be deleted, so the form is the only removable unit                      |
| 1.顧客登録 #3 空メール登録 + 登録完了のお知らせ      | `group/KaraMailRegistration.flow.spec.ts`           | Two tests. One sends over SMTP from a namespaced `example.com` sender and finds it in the group and in 顧客レコード一覧; the other sends from `rvtest04@wbmail01.tk.domain` and reads the app's reply back out of that POP3 box |
| 15. 連携API                                          | `api/TenantApi.flow.spec.ts`                        | All seven endpoints. See the note below on what "covered" means for `measuredatalist/get`                                                                                                                              |
| 13. CSV一括処理API + its result screen               | `api/TenantApi.flow.spec.ts`                        | `custcsv/import` through to 一括登録・削除の処理結果 showing 【API連携】 完了 成功1 失敗0                                                                                                                              |
| 2. Group mail — wizard to 一時保存                   | `group/GroupMailDraft.flow.spec.ts`                 | Format dialog, STEP1 fields, draft saved and deleted in teardown. Sending stays manual                                                                                                                                 |
| 17. Inquiry form — create to 回答数                  | `form/InquiryFormLifecycle.flow.spec.ts`            | Creates its own form, designs it, publishes it, answers it, deletes it. 通知設定 and 表示回数 excluded                                                                                                                 |
| 17. Inquiry form — item 2, updating a published form | `form/InquiryFormUpdate.flow.spec.ts`               | Unpublish, switch 完了画面 to 指定したURLへ移動する, republish, answer and land on 移動先URL, then edit again and prove the form stays stale until 「フォームを更新」. 配布資料 excluded — no fixture file in the repo |
| 7. A／B test — entry and STEP1                       | `group/AbTestWizard.flow.spec.ts`                   | `ABTestList` and `StartEditABTest`, the four STEP1 fields, and 判定基準 being 開封率/クリック率 rather than the sheet's ユニーククリック率. Stops before 次へ, which saves a record into a shared group                |
| 8. MA — 顧客ステータス設定                           | `ma/CustomerStatusLifecycle.flow.spec.ts`           | Registers a status through the ThickBox under 【MA用】重要機能テストグループ１, checks the 10-per-group cap the screen prints, and removes it. 初期値 is left where it was                                             |
| 2. Group mail — the other two formats                | `group/GroupMailFormats.flow.spec.ts`               | STEP1 shows only the editor the chosen format uses, and an HTML-source mail saves as a draft. The responsive editor's iframe is not typed into                                                                         |
| 2. Group mail — STEP2-4 + 予約配信 + 配信中止        | `group/GroupMailSchedule.flow.spec.ts`              | Builds its own group, imports one address, walks STEP2 → STEP3 (asserting 配信数) → STEP4, schedules a week out, then 配信中止 puts the mail back to 一時保存中                                                        |
| 2. Group mail — 配信禁止時間帯                       | `group/GroupMailBanTime.flow.spec.ts`               | Sets a window spanning the whole day, then asserts STEP4 **refuses** 配信確定. The group has a recipient on purpose: 即時配信 is also disabled on an empty list, so an empty group would look banned for the wrong reason |
| 2. Group mail — 即時配信 + the delivered mail        | `group/GroupMailSend.flow.spec.ts`                  | The only spec here that commits a real send. Its group has one member, the POP3 box the suite reads, and the mail is read back by subject and body                                                                     |
| 16. 添付ファイル（STORAGE 方式）                     | `group/GroupMailAttachment.flow.spec.ts`            | Attaches at STEP1, reads the `##__file_1__##` code out of 特殊リンク rather than hardcoding it, and finds the substituted `https://…/attachment/…` URL in the delivered body. Cleanup disables the download URL          |
| 18. Popup — administration half                      | `popup/PopupLifecycle.flow.spec.ts`                 | Image popup created, listed, read on its detail screen, deleted                                                                                                                                                        |
| 5. 配信状態 — items 4 and 6                          | `group/DeliveryStatus.flow.spec.ts`                 | Own group, own addresses, bulk move 配信可能 ⇄ 配信停止, counters and rows checked, group deleted                                                                                                                      |
| 18. Popup — display half, steps 12-19                | `popup/PopupDisplay.flow.spec.ts`                   | 共通タグ served from 127.0.0.1; renders, minimises, reopens, closes for good, and its link 302s                                                                                                                        |
| 1.顧客登録 #4/#5 Copy delivery list                  | `group/GroupDeliveryList.flow.spec.ts`              | Copies into a group of its own and checks the destination count, then deletes the group                                                                                                                                |
| 19. 日程調整の共通設定 — steps 1-9                   | `appointment/AppointmentCommonSetting.flow.spec.ts` | All five fields changed, read back from the editor and the view screen, then restored                                                                                                                                  |
| 4. Step mail — item 4 steps 1-2                      | `stepmail/StepMailPlanLifecycle.flow.spec.ts`       | Plan registered through both wizard screens, lands スタンバイ with no scenario, then deleted                                                                                                                           |
| 8. MA — 来訪タグ registration                        | `ma/VisitTagLifecycle.flow.spec.ts`                 | Tag registered through the modal, lands with 来訪回数 0, then deleted                                                                                                                                                  |
| (framework health)                                   | `smoke/ScreenHealth.smoke.spec.ts`                  | All twelve top-level screens render behind the session                                                                                                                                                                 |
| (module structure)                                   | `smoke/ModuleStructure.smoke.spec.ts`               | Columns and tabs of ステップメール, 日程調整, ポップアップ, スポット配信, クーポン, レポート, 配信履歴                                                                                                                 |
| (framework health)                                   | `smoke/SessionGuard.smoke.spec.ts`                  | A dead session and a bad action produce different errors, and a good navigation stays quiet                                                                                                                            |
| (helpers)                                            | `unit/csv.spec.ts`                                  | CSV parsing and escaping, no browser needed                                                                                                                                                                            |

### Partly covered — read and confirm, stop before writing

This one drives shared group data that manual testers depend on, and this repo has no verified way
to undo the write. It goes as far as it can without leaving a mark:

| Manual case               | Spec                                   | How far it goes                                                                                                                            |
| ------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 0.事前準備 #5 Back number | `group/GroupDeliveryList.flow.spec.ts` | Confirms the back number of 重要機能テストグループ１ is published and its public URL has the expected shape. Does **not** toggle 公開/掲載 |

## Not automated, with the reason

| Manual case                                                                      | Why not                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.事前準備 #6/#7 Register customers into copy-source group/plan                  | Writes into groups the manual suite shares; needs an agreed way to undo it first                                                                                                                                                                         |
| 3. 顧客レコード登録 (Step) — rows 209-216                                        | Three registration paths into 重要機能テストプラン１, a plan the manual suite shares. Sending mail is no longer the obstacle; writing into a shared plan is                                                                                              |
| 6. A／B test mail（登録） — rows 278-281                                         | CSV bulk into 【A/Bテスト】重要機能テストグループ１, shared; and the sheet asks for a personal address in the CSV so a human can read what arrives                                                                                                       |
| 14. 特殊メールアドレスの登録・削除 — rows 479-486                                | The group it names, 【特殊メールアドレス配信】重要機能テストグループ, **is not on the tenant** — measured 2026-08-12, 配信グループ has 4 rows and none is it. Worth asking whoever maintains the manual suite before anything is created                 |
| 16. 添付ファイル — downloading the file, and the HTML variant                    | The spec asserts the URL's shape but never fetches it, and the download counter is batched on a 30-minute lag (row 566). The HTML variant needs the responsive editor iframe                                                                             |
| 2. Group mail — メモリー配信                                                     | The `is_memory_send` checkbox renders only for an HTML mail with the feature enabled. Whether this tenant has it on is unmeasured                                                                                                                        |
| 4. Step mail — the scenario, and everything after it                             | Writing a scenario means writing a mail body; turning the plan on means it starts sending on its own schedule to whoever is in its list. Neither belongs in a suite that cannot read the result                                                          |
| 10. MA — counting an actual visit                                                | The tag can be installed on a hosted page now that `src/utils/local-page-host.ts` exists, but 来訪回数 is batched like every other counter here, so a spec that visited and waited would prove nothing inside a run                                      |
| 7. A/B test, 11. CV, 12. Follow mail                                             | List structure is checked; the flows are not started. `docs/next-modules-plan.md` says what each one is blocked on                                                                                                                                       |
| 5. 配信状態 — item 1, 配信状態の自動同期                                         | Switching the sync on propagates 配信停止 across every group and step-mail plan in the tenant, retroactively, and switching it back off does not undo that. It would destroy the out-of-sync state the manual module itself depends on, with no way back |
| 5. 配信状態 — items 2 and 3                                                      | Cancelling from a form and from a kara mail. Sending is solved (`src/mail/smtp.ts`), but 空メール設定（解除） is not configured on gid=1 — `kmtype=1` still shows the setup invitation, so there is no 解除 address to send to |
| 15. API — the data path of `measuredatalist/get` and `inquiryformanswerlist/get` | Both need rows that only a delivered, opened mail produces. The specs pin each endpoint's parameter handling instead, which is not the same on both — see the note below                                                                                 |
| 17. 通知設定 / サンクスメール, and フォーム表示回数                              | Both mails are configurable but their only observable effect is a delivered mail. 表示回数 carries a five-minute lag the sheet states outright (row 572), too long to poll in a spec                                                                     |
| 18. Popup — リアクション数 and the other counters                                | Batched. Two minutes after a click the tenant answered with a 302 for, リアクション数 was still 0 — the same aggregation delay the sheet states for フォーム表示回数. The click is asserted by its redirect instead                                      |
| 19. Appointment form — steps 10 onward                                           | Step 20 links a real Google or Microsoft calendar, step 61 reads a mail. The common settings the rest of the module sits on are covered                                                                                                                  |

### Two endpoints, two contracts

Measured on 2026-08-10, and the reason the two specs above do not look alike:

- `measuredatalist/get` without `measuretype` → error **100**, and `errors.description` names the
  missing parameter. The endpoint validates.
- `inquiryformanswerlist/get` without `formid` → error **200**, 対象データが存在しません。 It does
  not treat `formid` as required at all; it just finds nothing.

Anyone writing a client against this API on the assumption that a missing required parameter is
always reported as one will get it wrong on the second endpoint.

### `measuretype`, for whoever automates the measurement data path

The six values the manual suite sends to `measuredatalist/get` (rows 508-519), which are short codes
rather than the Japanese names the CSV prints back:

`openhtml` · `clickurl` · `pv` · `cv` · `dlurl` · `sendingerror`

The CSV header differs per type: `pv` returns 計測日時, メールアドレス, 効果測定種別, タグ名;
`clickurl` adds URL to the common header; `dlurl` adds ファイル名.

## Things the manual suite says that the app does not do

Worth raising with the team rather than quietly working around:

1. **「メール送信時」 does not exist.** 配信リストを確定するタイミング offers exactly two options,
   メール作成時 and 配信直前. Manual steps referring to a third value need re-mapping.
   `setting/BasicSetting.flow.spec.ts` asserts the absence, so this stays visible.

## Checks that cannot move here at all

- Receiving mail on a docomo feature phone, on an `@softbank.ne.jp` SMS address, or checking for
  broken glyphs per handset — the manual sheet itself marks that behaviour as expected.
- Anything requiring a yahoo or softbank sign-in; the VN team cannot log into those accounts and
  relies on JP support (tab `JP_Support` of the sheet).
