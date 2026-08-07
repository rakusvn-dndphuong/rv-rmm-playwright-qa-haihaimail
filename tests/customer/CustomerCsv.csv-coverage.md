# Coverage — customer CSV bulk operations

Maps the specs in this folder back to the manual suite
(**重要機能テスト第7版 v10.4**, sheet `Important function test 7th version`).

## Covered

| Manual case                                 | Spec                                                                         | Notes                                                        |
| ------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 0. 事前準備 / 1. Login                      | `tests/setup/auth.setup.ts`, `tests/smoke/login.spec.ts`                     | Login runs once per suite and is shared as storage state     |
| 1. 顧客登録 / 1. Đăng ký đồng loạt bằng CSV | `CustomerCsv.flow.spec.ts` — _bulk import registers every uploaded address_  | Single column mapped to メールアドレス, header row skipped   |
| 0. 事前準備 / 3. Clear customer record      | `CustomerCsv.flow.spec.ts` — _bulk delete removes the addresses it is given_ | Deletes only the rows this run created, not the whole tenant |

## Not covered yet

| Manual case                                 | Why                                                                                                                           |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 0. 事前準備 / 2. Export customer record     | Export queues a job and the file is fetched from レポート > 一括登録・削除の処理結果. Needs a download-handling helper first. |
| 0. 事前準備 / 4. 配信リスト確定タイミング   | Lives under 各種設定 > システム設定 > 基本設定, whose submenu renders through JS — not mapped yet.                            |
| 0. 事前準備 / 5. Back number public setting | Belongs to グループ配信, a later module.                                                                                      |
| 0. 事前準備 / 8. API setting                | Creating an API token writes to the tenant and may overwrite an existing one. Needs a decision before automating.             |
| 1. 顧客登録 / 2. Form đăng ký, 3. Kara mail | Registration through the public form and by empty mail. Kara mail needs a mail-sending path the suite does not have.          |
| 1. 顧客登録 / 4-5. Copy haishin list        | Depends on groups and step-mail plans, covered by later modules.                                                              |

## Behaviour worth knowing before extending these specs

Learned the hard way while writing them, each one cost a debugging round:

1. **The confirm step ticks 配信グループに登録する by default.** Submitting with it ticked and no
   group chosen fails with 「グループを選択してください。」 — and the failure looks like a click that
   did nothing, since the page just re-renders.
2. **The final button raises two dialogs**, the onclick confirm and a beforeunload prompt.
   Playwright dismisses anything unhandled, so the listener has to stay attached across the
   whole submit. See `CsvBulkWizardPage.submitThroughDialogs`.
3. **The register and delete branches differ.** Register has a column-mapping step
   (`select[name="csvcol_N"]`); delete goes straight from upload to confirm.
4. **Import applied within seconds** on this environment, not minutes. The specs still poll
   rather than assume — the home screen shows CSV一括処理中 / CSV一括処理完了 states, so queueing is
   possible under load.
5. **The tenant's database fields** offered in the mapping dropdown are メールアドレス, 会社名111,
   役職, 住所, 電話番号, 会社名 (change1). Everything except メールアドレス is tenant-specific and
   should not be hard-coded into shared helpers.
