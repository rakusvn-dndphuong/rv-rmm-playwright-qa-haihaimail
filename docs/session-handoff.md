# Session handoff

Written at the end of every session. Absolute dates only — "yesterday" is useless to whoever reads
this next week.

## Which sheet this repo tracks (settled 2026-08-18)

Two workbooks share the tab name `Important function test 7th version`, and picking the wrong one
shifts every row citation in this repo.

|              | Workbook                                                                     | Tab gid     | Rows                       |
| ------------ | ---------------------------------------------------------------------------- | ----------- | -------------------------- |
| **Use this** | `1bQx7Cb_jed5GZnZ23HK2PeAcgFit3cEVeL-4OBcA3Ug` — `重要機能テスト第7版_v10.4` | `824295084` | 872 grid, last case at 860 |
| Do not       | `1TURLbo4zuDDzKLTO2tgOH-3gyKEsMpoV6u29b0zqHBU` — `重要機能テスト第7版_v9.2`  | `672468725` | 788                        |

The trap: gid `672468725` exists in **both** files. In the v10.4 workbook it has been renamed to the
archive tab `..._v9.2.4`, so a gid alone does not tell the two apart — check the spreadsheet id.

Measuring both settles it on content. **v9.2 stops at module 18** — 680 cases across 18 modules, no
module 19 at all. v10.4 adds module 19 (189 cases, the largest single module) and trims modules 2,
16, 17 and 18 by 93 between them. Modules 17 and 18 are both automated here and both lost more than
a third of their cases; whether those were removed or merged is unknown, and no row-level diff has
been run. Worth checking before trusting row citations in those two areas.

## Verified now (2026-08-18)

`TEST_PASSWORD` is filled in and **works** — `itboost123` turns out to be correct for `TTAccount02`
on `haihaivmrv32.hdomain`, the same value the sheet gives for a different login id on a different
host. The `setup` project logs in cleanly; the stored session from 2026-08-10 had expired.

Full suite: **67 passed / 4 failed / 3 did not run**, 5.5 minutes. Then both changed specs re-run
green, twice each.

The four failures split into two causes, and only one of them was real:

| Spec                       | Cause                                                                            |
| -------------------------- | -------------------------------------------------------------------------------- |
| `popup/PopupLifecycle` :20 | Throttle — guard said `action=CreatePopup came back as 問題が発生したようです。` |
| `setting/BasicSetting` :11 | Throttle — same, on `action=EditBasicSetting`                                    |
| `smoke/login` :7           | Throttle — error-context holds `heading 問題が発生したようです。`                |
| `group/GroupMailDraft` :16 | **Real.** The mail format dialog lost an option                                  |

The three throttled specs are finding 18 happening again, and re-running them alone settled it:
**8 passed in 29 seconds**, no throttle. So every failure of the 5.5-minute run is accounted for —
three transient, one real and fixed. Nothing is left red.

`smoke/login` is worth a note: it asserts a nav link directly rather than going through `gotoAction`,
so it sidesteps `assertLanded` and reports `element(s) not found` instead of naming the throttle. The
guard exists; that spec does not use it.

The pattern worth carrying forward: the throttle hits when the whole suite runs back to back, and
clears within minutes. A failure list that is entirely 問題が発生したようです。 is a pacing problem,
not a regression — but that is only knowable by re-running, which is cheap and should be the first
move rather than reading traces.

## The format dialog changed twice in six days

`GroupMailDraft` failed because `use_ai_html` is **gone**. Probed live on 2026-08-18, the dialog
holds exactly three radios, all `name="use_html_editor"`:

| id                      | value | checked |
| ----------------------- | ----- | ------- |
| `use_html_editor2`      | 2     | **yes** |
| `use_html_editor0`      | 0     | no      |
| `use_html_editor0_text` | 0     | no      |

On 2026-08-12 there were four, with `use_ai_html` preselected. The app is back to the three the
manual sheet always described. Fixed in `MAIL_FORMAT` and in the spec, which now also pins the
**count** — without that, a fourth card coming back would pass silently, which is exactly what
happened last week. The preselection stays unpinned on purpose; it has moved twice.

## The sheet holds 776 cases, not 736 and not 650

A case is a row carrying an expected result in column **F** (`Nội dung xác nhận`). The sheet counts
them the same way — `I3` is `=countif(H3:H870,"ok")` and returns **776** — and the two sets are the
same rows, one for one: 776 rows have both an expected result and an OK, none on either side alone.
Every case is marked OK; 0 NG.

The 650 this repo carried until today counted column D, the step column. 736 is the team's figure
and matches neither.

## Changed this session

- `tests/form/InquiryFormRegistration.flow.spec.ts` — builds its own form instead of answering the
  manual suite's. An answer cannot be deleted, so the form is the only removable unit. **Passed
  twice.**
- `tests/group/GroupMailDraft.flow.spec.ts` + `src/pages/group/group-mail-wizard.page.ts` — three
  formats, not four; count now asserted. **Passed twice.**
- `docs/e2e-coverage-haihai-v10.4.md` — **new.** Case-level E2E verdicts for modules 7 and 19, 238
  of the 776 cases, from `triage-testcase-e2e-rmm` in `propose` mode. The sheet was not touched.
- `docs/manual-suite-findings.md` — what a plain values-read of the sheet loses (12 struck cells,
  9 notes, 133 run-level hyperlinks, 237 merges), and finding 14 rewritten for the format dialog.
- `docs/next-modules-plan.md` — the measured module map.
- `CLAUDE.md`, `tests/COVERAGE.md` — the 776 correction.
- In `~/.claude/skills/triage-testcase-e2e-rmm`: `probe-layout.sh` fixed (it reported all 17 tabs as
  non-conforming, because it looked for `想定結果` in row 2 while this workbook says
  `Nội dung xác nhận` in row 1), plus rubric, sheet-mapping, three gotchas, and a learnings entry.

## Triage result

| Module               | Rows    | Cases |   O |   △ |   - | 要確認 |
| -------------------- | ------- | ----: | --: | --: | --: | -----: |
| 7．A／B test mail    | 282-331 |    49 |   4 |   0 |  35 |     10 |
| 19. Appointment form | 671-860 |   189 |  12 |   9 | 168 |      0 |

16 of 238 are automatable end to end. Two blockers hold the rest: 141 cases of module 19 sit behind
linking a real Google or Microsoft calendar, and all 10 `要確認` in module 7 stop because nobody has
opened 「Ａ/Ｂテストの新規作成」.

## Tenant state at session close (2026-08-18)

Swept read-only across all seven screens. Six are at baseline: 配信グループ 4 · フォーム 2 ·
ステップメールプラン 4 · 来訪タグ 1 · 顧客レコード 17 with no `e2e_` row.

**One leftover, now removed.** ポップアップ read **3**, one above baseline: id 74,
`e2e_w0_20260818020354_close`, 非公開, content `e2e-popup.png` — left behind when the throttle cut
`PopupLifecycle` short. Deleted with dhtanh's go-ahead and read back: the list is at **2 件中** with
the two originals (ids 1 and 2) and no `e2e_` row. Tenant is at baseline on all six screens.

`CsvReportList` is at 24 rows, one more than the 23 recorded on 2026-08-12. That screen is
processing history, not leftovers, and module 13 of the manual suite reads it as evidence.

## 2026-08-19 — two more specs, and the sheet's E2E column

- `tests/group/AbTestWizard.flow.spec.ts` — module 7 entry and STEP1. 4 tests, passed twice.
  `action=ABTestList` and `action=StartEditABTest`; `EditABTest` alone is a 404. Nothing submits:
  次へ posts to `EditABTestExe` and saves into a shared group.
- `tests/form/InquiryFormUpdate.flow.spec.ts` — module 17 item 2. Passed twice. Covers the
  完了画面 redirect mode and the 「フォームを更新」 staleness rule.
- `src/pages/form/inquiry-form-design.page.ts` — two real fixes found by the new spec: `agreementUrl`
  matched two fields once 移動先URL appeared (both carry `placeholder="https://example.com/"`), and
  the two 完了画面 modes show different fields, so the radio has to be set before either is filled.
  `InquiryFormLifecycle` and `InquiryFormRegistration` re-run green after the change.
- `tests/ma/CustomerStatusLifecycle.flow.spec.ts` — module 8 item 2. Passed twice. 顧客ステータス
  registers through `iframe#modal` and deletes through a **modal** whose confirm is
  `input[value="削除"]` — not a JS confirm, so `clickThroughDialogs` never sees it. The first run
  created a status it could not remove; that is what the fix is for.
- `tests/ma/TriggerSettingList.flow.spec.ts` — module 8 item 3 steps 1-3. Passed twice. Read-only:
  building a trigger and switching it ON would leave a live rule on a shared group.
- **The v9.2 sheet's `E2E` column now carries 90 `O`** (89 written here plus the one that was
  already there), 90/680 = 13,2%. Column I of the **v9.2** workbook is that column; v10.4 uses I for
  `Remark`. Per-row mapping and the exclusions are in `docs/e2e-coverage-haihai-v10.4.md`.

Where the remaining 590 cases sit, measured rather than guessed: a test mailbox, a Google or
Microsoft calendar account, the batched counters, four real browsers, and writes into the groups and
plans the manual run shares.

**Two decisions closed the last openings, 2026-08-19.** dhtanh declined both, so they are settled
rather than pending: the eight 顧客データベース items module 13 needs are **not** to be created (a
tenant schema change the manual run shares), and 配信状態の自動同期 is **not** to be switched on for
module 5 item 1 (retroactive, no way back, and it destroys the out-of-sync state that module itself
needs). Both stay `-`.

That makes **90/680 the ceiling for this configuration.** Raising it is an environment change, not
more spec code.

- `tests/group/GroupMailFormats.flow.spec.ts` — module 2 items 2-14. Passed twice. STEP1 ships every
  editor and shows only the one the chosen format uses, and an HTML-source mail saves as a draft.
  Two measured facts behind it: `#htmlbody` is **present but hidden** under the responsive editor,
  and `#body` is **hidden** under the HTML-source format, so presence tells you nothing — assert
  visibility.

## Red at session end, and it is the environment (2026-08-19)

`tests/group/DeliveryStatus.flow.spec.ts` fails, alone and in a group run, waiting for 2 imported
records that never arrive. **The `配信グループへの一括登録` queue is not draining.** `CsvReportList`
shows the job stuck at **データ確認中** since 02:42 with no completion time, while
`顧客データベースからの一括削除` jobs from 02:22-02:23 all read 完了. Nothing in today's changes
touches that path; the spec passed in yesterday's full run.

Because of it the tenant is **one group above baseline**: `e2e_w0_20260819031906_group5` (gid 44).
Teardown could not delete it — a group with a pending import appears not to be deletable. It should
go once the queue drains; if it has not, that is the first thing to check next session.

Rest of the tenant is at baseline: フォーム 2 · ポップアップ 2 · ステップメールプラン 4 ·
来訪タグ 1 · 顧客レコード 17, no `e2e_` row.

## Next best step

1. `explore-ui-rmm` on 「Ａ/Ｂテストの新規作成」. Turns module 7's ten `要確認` into real verdicts,
   and it is cheap — one screen, read-only. Three things to bring back: the action name, whether
   abandoning the wizard leaves a record, and how the responsive editor takes input.
2. `automate-module-rmm` for module 7 STEP1→STEP3, stopping before STEP4's 確定, which commits a real
   scheduled send into a shared group.

Two open items from 2026-08-12, untouched, both needing a full run to verify:

- `tests/setup/auth.setup.ts:20` gates on `expect(loginPage.form).toBeHidden()`, and Playwright
  counts _absent_ as hidden, so it passes on the account-lock screen.
- `tests/appointment/AppointmentCommonSetting.flow.spec.ts:36-50` restores a tenant-wide setting only
  on the happy path, with no `finally`.

And one found today: `tests/smoke/login.spec.ts:7` should route through `assertLanded` so a throttle
says so instead of reporting a missing element.

## Commands

```text
Setup : npm ci && cp env.example .env && npx playwright install chromium
Test  : npm test
Open  : npm run test:ui
Trace : npm run trace test-results/<dir>/trace.zip
```
