# What to automate next, and what is holding the rest back

Read of the eight manual modules that are not yet automated, taken from
`重要機能テスト第7版 v10.4` rows 217-860. Written before any of them was attempted, so treat the
step numbers as the plan's source and the screen names as unverified until a spec opens them.

> **This file does not cover every module.** It was written from rows 217-860, which leaves out
> modules 3 (rows 209-216), 6 (278-281), 14 (479-486) and 16 (524-549) — all four found on
> 2026-08-12 by reading column A of the sheet rather than a file derived from it. `docs/feature_list.json`
> has all 19; this one is the deep read of eight.

Three things decide whether a module can move into this repo at all.

**Does it need a delivered mail?** Reading a real inbox is the wall. The suite can drive the wizard
up to 一時保存 and no further, because everything past 配信確定 lands in mailboxes people read by
hand.

**Does it write into shared state?** Tenant-wide settings and the shared groups are used by the
manual run. A spec may touch them only if it restores what it changed.

**Does it need an account we do not control?** Google or Microsoft calendar linkage, a Yahoo login,
a handset.

---

**Status.** 17 and the administration half of 18 are done — see `tests/COVERAGE.md`. What follows is
the read that led there, kept because the unfinished parts still need it.

## Ready to automate now

### 17. Inquiry form — answer registration and the counters (rows 550-597) — DONE

The best next target. `form/InquiryFormRegistration.flow.spec.ts` already walks the public form and
creates a customer record from it, so roughly half the plumbing exists. What is missing:

| Manual step | What the spec adds                                                  |
| ----------- | ------------------------------------------------------------------- |
| 1-4         | Create a form and its settings, rather than reusing an existing one |
| 5-9         | 通知設定 tab: internal notification mail and thanks mail bodies     |
| 10          | The publish switch                                                  |
| 11-12       | Submit the embedded form                                            |
| 16-18       | 回答一覧 tab, then 「フォーム表示回数」 and 「回答数（回答率）」    |

Steps 13-15 (download the answer, open the thanks mail) stay out — one is a file the manual tester
eyeballs, the other is a mailbox.

The counters are the interesting part and the reason to do this module: 回答数 and 表示回数 are
derived numbers, exactly the kind that drift silently. A spec that submits n answers and asserts the
counter moved by n is worth more than the click path around it.

Item 2 (unpublish, edit, republish, submit again) doubles the value for little extra work, since the
form is already ours to mutate.

Cleanup: delete the form the spec created. Nothing else is shared.

### 18. Popup (rows 598-670) — administration done, display half open

**The display half is done too, and the route that worked was not the one sketched here.** The
first idea was `page.route()` fulfilling a page on the tenant's own origin. That fails: a fulfilled
route has no address space as far as Chrome is concerned, so importing the popup client from the
tenant's port 8002 is refused with 「Permission was denied for this request to access the `local`
address space」 — Private Network Access, not CORS, and nothing the app is doing wrong. Serving the
same HTML from a real 127.0.0.1 server works, and `src/utils/local-page-host.ts` is that server.

What is left of module 18 is steps 15-21, the minimise/maximise/close icons.

Automatable end to end apart from the icon controls. Two popups get created — one linked to an
inquiry form, one linked to an uploaded image — then published, exercised on `common.html`, edited,
and switched off.

Two cautions carried over from `manual-suite-findings.md`:

- The manual module never deletes the popups it creates, and uploads an image alongside each one.
  Our version deletes both in teardown, or the tenant fills up the way it has been filling up.
- 「thu nhỏ」 and 「phóng to」 (steps 15-16) are Vietnamese placeholders for an icon-only control.
  A locator cannot be written from the sheet; whoever opens the screen first should record what the
  control actually is and put it in the page object with a note.

Item 2's switch sequence (ON→OFF→OK→ON→OFF) looks like it is probing a confirm dialog on unpublish.
Worth confirming that reading before writing assertions around it.

---

## Ready, but it has to put the tenant back

### 5. Delivery status (rows 243-277) — items 4 and 6 done, item 1 will not be

The only module in the 4/5/7/11/12 group that does not depend on receiving mail. Items 4 and 6, the
bulk status changes, are automated: the spec builds its own group, imports its own addresses, moves
them 配信可能 → 配信停止 → 配信可能, and deletes the group. Nothing shared is touched.

**Item 1 is not a restore-and-move-on case, and this plan said otherwise before anyone looked.**
配信状態の自動同期 is not a setting whose effect ends when you switch it back. Switching it on
propagates 配信停止 across every group and step-mail plan in the tenant, retroactively — the sheet's
own rows 244-249 walk through exactly that, with dummy1 and dummy2 going from 配信可能 in
重要機能テストプラン１ to 配信停止 the moment the sync is enabled. Switching it off afterwards leaves
them stopped. The out-of-sync starting state the manual module needs would be gone, and nothing in
the UI puts it back.

Both toggles read 自動同期オフ today. Automating item 1 needs either an explicit decision that
destroying that state is acceptable, or a tenant this suite owns outright.

Items 2 and 3 (cancel from a form, cancel by kara mail) need an inbound mail and stay out.

---

## Blocked on a delivered mail

| Module                         | How far a spec could get                                                                    | Where it stops                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 4. Step mail (217-242)         | Create a plan, add a scenario, write the body, turn the plan on, register the delivery list | Step 8 「Kiểm tra mail đã nhận」 and the 効果測定 checks that follow it |
| 7. A/B test (282-331)          | STEP1 to STEP3 of the A/B wizard for both mails                                             | STEP4 commits a real send; every step from 10 on reads an inbox         |
| 12. Follow mail (419-443)      | Nothing useful on its own                                                                   | The whole module is "send, then check what arrived"                     |
| 19. Appointment form (671-860) | 日程調整の共通設定 screens, steps 1-9                                                       | Step 20 links a real Google/Microsoft calendar, step 61 reads a mail    |

**The one change that would open all of these.** Right now delivery goes to addresses the team reads
by hand. If the tenant sent its test deliveries to a mailbox a test can poll instead, modules 2, 4, 7
and 12 stop being blocked — that is four modules and the whole back half of the group-mail wizard,
unlocked by a mailbox rather than by any test code. Worth raising before writing more page objects
for screens the suite cannot finish.

## Blocked on something else entirely

**11. Conversion measurement (rows 396-418)** needs the CV tag pasted into an HTML page that the
tenant can reach, then the same journey repeated in Chrome, Edge, Firefox and Safari with cookies
carried between visits. The 「コンバージョンタグ設定」 screen and the copy button are automatable;
the measurement itself needs a hosted page and four browsers, and the sheet says so.

---

## Suggested order

1. ~~**17**~~ — done.
2. ~~**18**~~ — done, both halves. Only the batched counters are left, and those are a wait, not a gap.
3. ~~**5**~~ — items 4 and 6 done. Item 1 needs a decision, not more test code.
4. ~~**19**, steps 1-9~~ — done. The rest of the module needs a real calendar account.
5. Raise the mailbox question. Everything else waits on the answer.

## What is left, and what each one is waiting for

- **A mailbox a test can poll** — modules 2, 4, 7, 12, plus 1.顧客登録 #3, 5 items 2-3, 17's two
  mails, and the data path of two API endpoints. One change, nine pieces of coverage.
- **A decision on 配信状態の自動同期** — module 5 item 1. Destructive and irreversible as it stands.
- **A calendar account we control** — module 19 from step 10.
- **A hosted page and four browsers** — module 11, conversion measurement.
- **Patience, or a way to force the aggregation** — every batched counter: フォーム表示回数,
  リアクション数, Webページ表示数, 来訪回数. Four features, four counters, one behaviour. The sheet
  admits the delay in exactly one place (row 572, five minutes for the form), which means the manual
  run is guessing at the other three. Asking dev for the aggregation interval, and whether it can be
  forced, would open a whole class of assertions for both runs.
