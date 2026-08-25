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

## Mail into the tenant works, and it never needed Gmail (2026-08-19)

The sheet tells the tester to send kara mail from a personal Gmail account, and that instruction is
what kept `M1-3`, `M3-step-register` and `M5-cancel` on the blocked list. It turns out the tenant
host runs Postfix on port 25 and answers this network in about 250ms, no credentials, no TLS.
Measured by stopping the SMTP conversation before `DATA`, so nothing was delivered:

```
> MAIL FROM:<e2e_w0_local@example.com>     < 250 2.1.0 Ok
> RCPT TO:<1052g1r@haihaivmrv32.hdomain>   < 250 2.1.5 Ok
```

`example.com`, `rakus.com.vn` and the host's own domain all returned 250, so the sender is ours to
choose — which matters, because kara mail registers **the sender**. Going through Gmail would drop a
real person's address into a shared group on every run. Sending directly lets the sender carry the
`dataNamespace` prefix, so teardown finds it again.

`src/mail/smtp.ts` is the whole mechanism: one file, no dependency, a socket and the six commands.
`src/mail/gmail.ts` stays for the case that needs an address outside this host, unused by any spec.

What this does not solve is reading mail the tenant sends out. 配信 results, 添付ファイル links and
サンクスメール are still blocked and still need either a readable mailbox or `gmail.readonly` on the
existing OAuth client.

**`tests/group/KaraMailRegistration.flow.spec.ts`** — module 1 item 3. Passed twice, 12.8s and 17.9s.
Reads the address off `action=ViewGroupKM&kmtype=0&gid=1` rather than hardcoding it, sends, then
finds the sender in the group and in 顧客レコード一覧. Registration is prompt; there is no batch.

Only gid=1 has kara mail configured. `kmtype=1`（解除）shows the setup invitation on every group, so
`M5-cancel` is blocked on configuration now, not on sending — worth asking Phương or Thúy whether
that tab is meant to be set up.

## A locator bug the probe found

`GroupListPage.groupRow(name)` filtered rows by `hasText`, and three of this tenant's four groups
carry `重要機能テストグループ１` as a substring. It matched **3 rows**, so `recordCounts()` read cells
off whichever came first. `GroupDeliveryList.flow.spec.ts:79` calls it with exactly that name.

Now filtered by the exact name link. The first attempt used the page object's own `groupLink`, which
is rooted at `main` — inside a `filter({ has })` that makes Playwright look for `main` *within each
row*, so it matched nothing and took two specs red. The inner locator has to be rooted at `page`.

## Full run and sweep (2026-08-19, close)

**79 passed / 3 failed.** All three are throttle: `PopupLifecycle` and `BasicSetting` both caught it
by name through `assertLanded`, and `GroupMailFormats` lost its draft to a submit that did not land.
Run alone it passes in 7.2s.

That run left rubbish behind, which is the usual shape — a throttled run drops whatever it was
holding. Removed with dhtanh's go-ahead: 配信グループ `e2e_w0_20260819045345_group5` (gid 48) and
`e2e_w0_20260819045407_copy` (gid 49), ポップアップ `e2e_w0_20260819045920_popup18` (id 81, 非公開).

Read back after deleting: **配信グループ 4 · フォーム 2 · ポップアップ 2 · ステップメールプラン 4 ·
来訪タグ 1 · 顧客レコード 17 · 一時保存メール(gid=1) 4**, no `e2e_` row on any of them. Baseline.
`CsvReportList` is at 28 rows of processing history, viewed and not counted.

The group stuck at データ確認中 yesterday — `e2e_w0_20260819031906_group5`, gid 44 — is **gone**. The
queue drained on its own; only its history line remains in `CsvReportList`.

`playwright/.auth/_sweep-scan.mjs` reads all seven screens in one pass and prints the count plus any
`e2e_` hit per screen. Gitignored, worth keeping. Watch the prefix shape: running one spec by hand
gives `e2e_w0_local`, while `npm test` gives `e2e_w0_<timestamp>`.

## Reading tenant mail is solved too (2026-08-19)

Measured, not assumed: a kara mail sent from `rvtest04@wbmail01.tk.domain` registered, and the app's
`登録完了のお知らせ` arrived in that POP3 box, `From: admin02@user01.haihaivmrv32.hdomain`, body
carrying the registered address. The customer record was tracked and teardown removed it.

Probing this host's Postfix from a workstation gives `554 5.7.1 Relay access denied` for anything
outside `haihaivmrv32.hdomain`, which reads like a dead end and is not one — the app runs **on** that
host and sits inside `mynetworks`. That measurement answers a different question than the one that
matters; do not let it stand in for the app's own reach.

Mailboxes: `rvtest01`–`rvtest08` and `re-test`, all `<account>@wbmail01.tk.domain`, read by
`~/tools/mailcheck` (POP3, read-only, Python, credentials decrypted from the Thunderbird profile).
`rvtest04` is the quietest — 4 messages, nothing since 2026-08-17 — so it is the one to use.

No delivery latency recorded: the timestamp on the delivered mail sits 12 hours off the trigger, so
one clock is wrong and any number would be invented. Measure it properly before a spec polls on it.

`src/mail/pop3.ts` now reads that box from inside the suite. Read-only, no package, and it never
sends `DELE` — those boxes hold other people's evidence, and this suite's own mail is the cheaper
thing to leave behind. `waitForNew` anchors on the **message count**, not on the `Date` header,
precisely because of the clock skew above.

`KaraMailRegistration` grew a second test asserting the reply's subject and body. Both passed twice
(18.5s / 13.1s, then 17.8s / 12.0s).

Three things measured while wiring it up, each of which would have cost an hour to guess at:

- POP3 username is the **short form** `rvtest04`. `rvtest04@wbmail01.tk.domain` gets
  `-ERR Authentication failed`.
- Each `rvtest0N` box has its **own** password, 8 characters. It is not the tenant password.
  `python C:/Users/dhtanh/tools/mailcheck/tb_creds.py` lists the usernames and their lengths without
  printing any password; the one-liner in the session log writes it into `.env` without printing it
  either.
- `wbmail01` **rejects plus-addressing**: `550 5.1.1 … User unknown in local recipient table` for
  both `rvtest04+x@` and `rvtest04-x@`. So the sender in that test cannot carry a `dataNamespace`
  prefix, and a sweep grepping for `e2e_` will not see the customer record it creates. The sweep
  skill's baseline now says to look for `rvtest04` by name.

## Full run: 86 green once the tenant was clean (2026-08-19, close)

First attempt: **84 passed / 2 failed**, both in `PopupDisplay`. Re-running them alone failed the
same way, which is what separated this from the usual throttle — and the error said so outright:
`2 popups are showing on this page and only one of them is this test's`. Leftovers from the earlier
throttled run, not a regression. Deleted `e2e_w0_20260819064234_display` (id 84, 非公開) and
`e2e_w0_20260819063526_display` (id 82, **公開** — unpublish first, then delete), after which the
spec passed 3/3.

Worth keeping: a spec that fails identically on a rerun is not automatically a real bug here. Check
the tenant for leftovers before reading the trace — `PopupDisplay` names the condition in its own
failure message, which is why it was two minutes of work instead of an afternoon.

**And a green run can still leave rubbish.** That same rerun passed 3/3 and left
`e2e_w0_20260819064514_close` behind, 公開. `deleteTrackedPopups` catches its own failures and turns
them into a `console.warn`, deliberately — throwing in teardown would mask whatever the test was
really failing on. The cost is that a teardown which loses to the throttle says so in a line nobody
reads, especially when the run output is being grepped for `passed|failed`. Read the warnings, or
sweep after every run that ends near a throttle.

Tenant is at baseline at session close: 配信グループ 4 · フォーム 2 · ポップアップ 2 ·
ステップメールプラン 4 · 来訪タグ 1 · 顧客レコード 17 (no `e2e_`, no `rvtest04`) · 一時保存メール 4.
`CsvReportList` at 29 rows of history.

## Module 2 is past 一時保存 (2026-08-19)

Three specs, each passed twice, and the full suite went **89 passed / 0 failed** afterwards — the
first clean full run of the day.

- `GroupMailSchedule` — builds its own group, imports one address, walks STEP2 → STEP3 (asserting
  `配信数： 1 件`) → STEP4, schedules a week out, then 配信中止 returns the mail to 一時保存中.
- `GroupMailBanTime` — sets 配信禁止時間帯 on 基本設定, reads it back on STEP4 as a notice, restores
  the tenant value in a `finally`.
- `GroupMailSend` — **commits a real send.** Its group holds one member, the POP3 box the suite
  reads, and the mail is read back by subject and body. 26s end to end, from empty group to a
  delivered message.

Four things measured on the way, none of which were guessable:

1. **配信中止 is `action=TempstoreMailExecute`**, reached from `action=ViewGroupMail`, not from the
   list. Plain JS confirm. It returns the mail to 一時保存中 rather than deleting it. The
   `StopGroupMailMail` action named in haihai-dev's own skill docs **does not exist** at 10.4.0 —
   one search hit, in that doc.
2. **Deleting a group takes its mails with it**, warning included:
   `※配信中・配信待ちのメールも削除されます。` That is what makes the whole design reversible.
3. **配信禁止時間帯 selects want `09`, not `9`**, and minutes only in tens — 00/10/20/30/40/50.
4. **Mail status codes**: `0` 一時保存中 · `1` 配信待ち · `2` 配信中 · `3` 配信完了 · `4` 一時停止中 ·
   `5` キャンセル. A mail at `2` can be neither cancelled nor deleted, which is the one state a
   teardown could get stuck behind.

**The failure worth remembering.** The first run of `GroupMailSchedule` failed at "mail is not in
配信メール一覧", and the wizard had silently not advanced: each step clicked and moved on without
waiting for the next screen. Every STEP method now waits for an element that only the following step
carries (`#btn_send_test_mail`, `#btnNext`, `#btnSendMail`), and `confirmSend` waits for the send
button to detach. Nothing else changed, and it went green. A wizard whose steps share `#btn_next`
gives no other signal that a click did anything.

Still open in module 2: **メモリー配信** — `is_memory_send` renders only for an HTML mail with the
feature enabled, and whether this tenant has it on is unmeasured. Entered as `M2-memory`.

## Module 16, and a spec that was passing for the wrong reason (2026-08-19)

`GroupMailAttachment` — attaches at STEP1, reads the `##__file_1__##` code out of 特殊リンク, sends,
and finds the substituted `https://…/attachment/…` URL in the delivered body. Passed twice.

**The tenant is on the STORAGE method.** `is_attachment_storage` is an account column with no
tenant-facing screen, so the only way to know was to attach a file and see whether 特殊リンク appears.
It does.

Three things this cost, each worth not rediscovering:

1. **特殊リンク is a JS dropdown (`ul.dropbutton`), not a `<select>`.** Its file entry is labelled with
   the *file name*, and the code itself lives in the element `insText('body_att_storage_file_code_1', …)`
   copies from. Scanning `<option>` values finds nothing, forever.
2. **The attachment input posts the form on `change`**, so it raises the confirm pair with no click.
   `BasePage.actThroughDialogs` now exists for exactly that; `clickThroughDialogs` delegates to it.
3. **Deleting a group that holds a sent mail with a live attachment opens a different dialog** —
   `hmThickBoxDialogSelectId`, asking `is_disable_dl_url` (`1` = すべて無効にする, `0` = 有効な状態で残す),
   with `#hmThickBoxBtnSelectNextId` as its button. `#hmThickBoxBtnDeleteGroupMailId` stays hidden, so
   the old teardown waited for a button that would never appear and left the group behind.
   `GroupListPage.deleteGroup` handles both shapes now and always picks すべて無効にする.

**What cannot be cleaned.** The uploaded file lives on a storage service, not on the tenant, and
survives the mail and the group for 30 days. Disabling the URL is the only lever, and it is
one-way: 「※無効にしたダウンロードURLは有効に戻せません。」 `sweep-tenant-rmm` cannot see any of it.
Every run of this spec leaves one dead file behind. dhtanh accepted that cost on 2026-08-19.

### `GroupMailBanTime` was green and proved nothing

The first version set 配信禁止時間帯 to 09:00-10:30 and asserted the notice rendered. It passed. But
the sheet (v9.2 rows 167-174) says the real behaviour is that 配信確定 **greys out** — and the run
happened at ~17:30 JST, outside the window, so the button was never going to be blocked. A green
test that could not have failed.

Rewritten: the window now spans the whole day, so it contains whatever time the suite runs at
regardless of the JST/local offset, and the assertion is that the send is refused. The group is
given a recipient on purpose — 即時配信 is *also* disabled on an empty delivery list, so an empty
group would have looked banned for the wrong reason. `GroupMailSend` is the control: it commits
successfully with no window set.

### Sheet, workbook v9.2

Column I went from 90 to **110/680 (16,2%)** — 20 new marks across modules 1, 2 and 16. Row-level
mapping and the four places deliberately left unmarked are in `docs/e2e-coverage-haihai-v10.4.md`.

That file said this morning that 90 was the ceiling for this configuration. It was wrong by lunchtime:
the first item on its own list of blockers, "a test mailbox that can be polled", turned out to need no
environment change at all.

## The suite locked a tenant-wide setting, and the cause was one `.first()`

`BasicSetting.flow.spec.ts:42` failed the last two full runs with `element is not enabled` on the
配信リストを確定するタイミング radios. Not a throttle — it reproduced.

The app disables those radios when `isExistingReservedMail` is true, and says so in plain text above
them: 「設定を変更するには、グループ配信・スポット配信の「一時保存中」「配信待ち」「承認待ち」「差し戻し」の
メールを0件にしてください。」 The SQL behind it counts mails at `sendstatus=1`, or
`mailstatus=0 AND phase>=3`, or `mailstatus>=6`, in any group still `enable`.
[repo:haihaiSend/app/logic/MailLogic.class.php@10.4.0 checkExistingReservedMail]

`phase>=3` is set the moment the wizard saves at STEP3. So every spec that walks to STEP4 and stops
leaves a draft that trips the flag — and it only matters because the groups holding those drafts
**were not deleted**. Twelve of them had accumulated.

**Why teardown failed:** `deleteGroup` waited on
`attachmentDisposalNext.or(deleteDialogConfirm).first()`. Both buttons exist in the markup on every
delete dialog; `#hmThickBoxBtnSelectNextId` comes first in the DOM and is hidden unless the group
holds a live attachment. `.first()` therefore picked the hidden one and waited 15s for a button that
was never going to appear. It worked for the attachment case — the one it was written for and tested
against — and silently failed for every ordinary group. Now filtered `:visible` **before** `first()`.

Deleting the twelve groups unlocked the radios immediately, which is the measurement that closes it.
The next full run confirmed it: `BasicSetting` green, 配信グループ back to 4, radios still enabled
afterwards.

**A second teardown loop, this one environmental.** `PopupDisplay` has two tests; the first one's
teardown calls `action=PopupList`, and after an hour of back-to-back runs that call comes back
`問題が発生したようです。` every time. The popup survives, the second test then sees two popups and
fails on strict mode. Three attempts, same shape, each time with a fresh popup id. `deleteTrackedPopups`
catches the throttle and warns rather than retrying, so nothing recovers on its own.

This is not caused by anything in this branch — the run before it had `PopupDisplay` green. It is the
cost of running the suite ~15 times in an hour. Worth fixing anyway: teardown should back off and
retry once when it meets the throttle, the way reads already do.

**Two habits this changes.** Sweep **after** the full run, not before — the sweep that reported a
clean tenant ran before the suite that dirtied it, and reading it as "still clean afterwards" is how
this went unnoticed. And when a locator has to match one of two things, filter on visibility inside
the selector; `.or(...).first()` resolves by document order and will happily hand back something
hidden.

## Teardown now outlasts the throttle (2026-08-20)

`src/utils/throttle.ts` — `retryOnThrottle(what, step, {attempts, backoffMs})`. Three attempts, 30s
apart, and **only** for the throttle: a real failure is rethrown on the first try, because retrying
it just delays the message by a minute and a half. `THROTTLED_HEADING` moved here from
`base.page.ts`, which now imports it, so the helper carries no page-object dependency and can be
unit-tested.

Wrapped: `deleteTrackedPopups` and `deleteTrackedGroups`. Those are the two that have cost something
measurable — a surviving popup fails the next test on strict mode, and a surviving group holds a
draft at `phase>=3` that disables the 配信リストを確定するタイミング radios tenant-wide. The other
four trackers are unwrapped on purpose; the helper is there when one of them is shown to need it.

**Verified by a run that happened to hit the throttle, which is the only way this could be proved:**

```
[teardown] deleting popup 103 was blocked by the app (attempt 1/3); waiting 30s
  ok 2 ... a published popup renders on a page carrying the common tag (1.5m)
[teardown] deleting popup 104 was blocked by the app (attempt 1/3); waiting 30s
  ok 3 ... a popup set to 以降表示しない stays gone after a reload (1.4m)
```

That is the exact situation that failed the second test yesterday. It now recovers. The cost is
about 90 seconds on a test that meets the block; `gotoAction`'s own 20s retry stays as it is, since
widening that would slow every read in the suite.

`tests/unit/throttle.spec.ts` covers the logic without waiting: returns first result, retries and
recovers, gives up after the last attempt, and does not retry a non-throttle failure. The last one
is the point of the helper existing rather than a blanket retry.

**It does not close the popup leak completely.** The full run afterwards was 91 passed / 4 failed /
3 did not run, every failure a throttle — `action=CreatePopup` and `action=EditBasicSetting` named it
outright, and the two `smoke/login` failures are the same thing reported badly, because that spec
asserts a nav link directly instead of going through `gotoAction`. No teardown failed in that run.

But two popups survived it, both at **非公開** — meaning teardown had already unpublished them and
then died before deleting. A throttle would have been retried, so it was something else, and there is
no log to read: the background command piped `npm test` through `tail -20` and threw away everything
above the summary. **Do not pipe a background run through `tail`.** Redirect the whole thing and read
the file.

Next time it happens, the failure text is in `test-results/popup-*/error-context.md` before the next
run overwrites it — that is where the four throttle signatures above came from, and it is the only
copy that survived.

## Next best step

1. `M12-follow` — the last of the six that the mailbox unblocked, and the only one left that reuses
   the send-and-read shape without new mechanics. `M4-scenario` still has to deal with a plan that
   sends on its own schedule; `M15-data` needs a mail that was **opened**, which POP3 does not do.
2. Worth a pass of its own: every spec that walks the wizard shares STEP1's `#btn_next`, and the
   `GroupMailSchedule` failure showed what that costs. Check whether any other multi-screen flow in
   the repo advances without waiting for the next screen.
3. The four unwrapped trackers (`inquiry-forms`, `group-mail-drafts`, `step-mail-plans`,
   `customer-records`) will need `retryOnThrottle` the first time one of them is seen leaving
   something behind. Do not wrap them speculatively — wrap the one that fails, when it fails.
4. **`chromium` has no `testIgnore` for `tests/unit/`**, so every unit spec runs twice: once with no
   browser in the `unit` project, then again under `chromium`. Harmless but wasteful, and it makes
   the test count in `CLAUDE.md` hard to reconcile. One line on each browser project fixes it;
   deliberately left out of the teardown PR to keep that diff about one thing.
4. Ask Phương or Thúy whether 空メール設定（解除）is meant to be configured on gid=1. If it is, `M5-cancel`
   becomes one spec against the mechanism that already works.
5. `explore-ui-rmm` on 「Ａ/Ｂテストの新規作成」. Turns module 7's ten `要確認` into real verdicts,
   and it is cheap — one screen, read-only. Three things to bring back: the action name, whether
   abandoning the wizard leaves a record, and how the responsive editor takes input.
6. `automate-module-rmm` for module 7 STEP1→STEP3, stopping before STEP4's 確定, which commits a real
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
