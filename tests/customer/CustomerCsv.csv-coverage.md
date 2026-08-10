# Coverage — customer CSV bulk operations

Maps the specs in this folder back to the manual suite
(**重要機能テスト第7版 v10.4**, sheet `Important function test 7th version`).

## Covered

| Manual case                            | Spec                                                                         | Notes                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 0.事前準備 / 1. Login                  | `tests/setup/auth.setup.ts`, `tests/smoke/login.spec.ts`                     | One login per suite, shared as storage state                       |
| 1.顧客登録 / 1. Bulk register by CSV   | `CustomerCsv.flow.spec.ts` — _bulk import registers every uploaded address_  | Single column mapped to メールアドレス, header row skipped         |
| 0.事前準備 / 3. Clear customer record  | `CustomerCsv.flow.spec.ts` — _bulk delete removes the addresses it is given_ | Deletes only the rows this run created, never the whole tenant     |
| 0.事前準備 / 2. Export customer record | `CustomerCsvExport.flow.spec.ts`                                             | Direct download; covers the Shift_JIS default and the UTF-8 option |

Cases that used to be listed here as blocked have since moved to their own specs: the delivery-list
timing setting is in `tests/setting/`, back number and delivery-list copy are in `tests/group/`, and
form registration is in `tests/form/`. See `tests/COVERAGE.md` for the whole picture.

## Not covered by these specs

| Manual case                        | Why                                                                                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.顧客登録 / 3. Kara mail          | Registration by sending an empty mail. The suite has no way to send mail from a test                                                           |
| 0.事前準備 / 8. API token creation | Regenerating the token would break anything else using the current one. The read-only checks live in `tests/setting/BasicSetting.flow.spec.ts` |

## Behaviour worth knowing before extending these specs

Each of these cost a debugging round to find:

1. **The confirm step ticks 配信グループに登録する by default.** Submitting with it ticked and no
   group chosen fails with 「グループを選択してください。」 — and the failure looks like a click that
   did nothing, because the page just re-renders.
2. **The final button raises two dialogs**, the onclick confirm and a beforeunload prompt.
   Playwright dismisses anything unhandled, so the listener has to stay attached across the whole
   submit. `BasePage.clickThroughDialogs` handles it.
3. **Register and delete are different shapes.** Register has a column-mapping step
   (`select[name="csvcol_N"]`); delete goes straight from upload to confirm.
4. **Import applied within seconds** on this environment, not minutes. The specs still poll rather
   than assume — the home screen shows CSV一括処理中 / CSV一括処理完了 states, so queueing is possible
   under load.
5. **Export is not queued at all.** It streams the file back and never appears on
   一括登録・削除の処理結果. An earlier note here claimed the opposite; it was wrong.
6. **Export defaults to Shift_JIS.** Reading those bytes as UTF-8 still parses and still yields
   rows, just filled with mojibake.
7. **The tenant's database fields** in the mapping dropdown are メールアドレス, 会社名111, 役職, 住所,
   電話番号, 会社名 (change1). Everything except メールアドレス is tenant-specific and must not be
   hard-coded into shared helpers.
