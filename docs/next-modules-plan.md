# What to automate next, and what is holding the rest back

Read of the eight manual modules that are not yet automated, taken from
`重要機能テスト第7版 v10.4` rows 217-860. Written before any of them was attempted, so treat the
step numbers as the plan's source and the screen names as unverified until a spec opens them.

> The grid runs to row 872, but rows 861-872 carry nothing — no expected result, no step. The last
> case in the sheet is at row **860**, which is where this file already stopped.

> **This file does not cover every module.** It was written from rows 217-860, which leaves out
> modules 3 (rows 209-216), 6 (278-281), 14 (479-486) and 16 (524-549) — all four found on
> 2026-08-12 by reading column A of the sheet rather than a file derived from it. `docs/feature_list.json`
> has all 19; this one is the deep read of eight.

## The module map, measured

Rebuilt from the grid on 2026-08-18 rather than from any file derived from it. **`cases` counts rows
carrying an expected result in column F, and that is the sheet's own unit** — `items` counts the
numbered cases in column A, `steps` the rows carrying a behaviour in column D.

The totals matter because two of them have been quoted wrongly. 776 cases, 81 items, 650 steps. The
sheet computes its own denominator in `I3`: `=countif(H3:H870,"ok")` returns **776**, and the set of
rows it counts is the same set, row for row — 776 rows have both an expected result and an OK, with
none on either side alone. So 776 is the number of cases in this sheet, every one of them run and
passing, 0 NG.

The 650 that `CLAUDE.md` and `tests/COVERAGE.md` quote is a count of column D, the step column. 736
is the team's figure and matches neither.

| Rows    | Module                                                       | cases | items | steps |
| ------- | ------------------------------------------------------------ | ----: | ----: | ----: |
| 3-23    | ０．Chuẩn bị trước                                           |    12 |     8 |    17 |
| 24-40   | １．Quản lý customer record Đăng ký (Group)                  |    15 |     5 |    15 |
| 41-208  | ２．Gửi mail (Group Mail)                                    |   154 |    13 |   120 |
| 209-216 | ３．Quản lý customer record Đăng ký (Step)                   |     7 |     3 |     7 |
| 217-242 | 4．Gửi Step Mail                                             |    25 |     5 |    21 |
| 243-277 | 5．Quản lý customer record Thay đổi Status                   |    32 |     6 |    34 |
| 278-281 | 6. A／B test mail（Đăng ký)                                  |     3 |     1 |     3 |
| 282-331 | 7．A／B test mail                                            |    49 |     2 |    31 |
| 332-364 | 8．Chức năng MA（Đăng ký dữ liệu cơ bản）                    |    32 |     7 |    32 |
| 365-395 | 10．MA function (operation check) new visit tag              |    21 |     4 |    25 |
| 396-418 | 11. Đo lường CV                                              |     8 |     1 |    17 |
| 419-443 | 12. Follow mail                                              |    19 |     4 |    15 |
| 444-478 | 13. Quản lý customer record (Đăng ký vào customer database)  |    25 |     7 |    26 |
| 479-486 | 14. Đăng ký, xóa mail address đặc biệt                       |     6 |     2 |     6 |
| 487-523 | 15. Liên kết API                                             |    36 |     6 |    30 |
| 524-549 | 16. Upload/download file attachment theo phương thức STORAGE |    24 |     1 |    18 |
| 550-597 | 17. Quản lý inquiry form (đăng ký answer data vào form)      |    47 |     2 |    33 |
| 598-670 | 18. Quản lý popup (thực hiện reaction trên popup)            |    72 |     2 |    48 |
| 671-860 | 19. Quản lý appointment form (đặt hẹn cuộc đàm phán)         |   189 |     2 |   151 |

Module 19 and module 2 hold 343 of the 776 cases between them — 44% of the sheet in two modules,
and both used to stop at the same wall, a delivered mail. **That wall came down on 2026-08-19.** The
app delivers to `rvtest04@wbmail01.tk.domain` and `src/mail/pop3.ts` reads it, so "we cannot see what
arrived" is no longer a reason to leave a case manual. Nine steps of module 19 are automated.

Three things decide whether a module can move into this repo at all.

**Does it need a delivered mail?** No longer a wall, but not free either. The suite reads one shared
POP3 box, so a mail it wants to assert on has to be addressed there, and 配信確定 commits a real
send — which means the recipient list has to be a group the spec built itself, never a shared one.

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

**Item 2's update flow did not reproduce, 2026-08-19.** The sheet has the tester press
「ポップアップを更新」 on a published popup and answer a 「計測データのリセット」 dialog offering
計測データをリセットする / 計測データを残す. Two probes on a popup this suite created and published
found **no such control** — not on ポップアップ詳細, not on ポップアップの編集, where the save button
still reads 保存. The detail screen carries two hidden anchors, `#updateHrefHidden` and
`#nonPublicHrefHidden`, which look related but were not exercised.

One more measurement from the same probe, unexplained: editing the published popup's name and
pressing 保存 left the name unchanged. Either the save was rejected and the error was never read, or
a published popup takes a different route entirely. Whoever picks this up should start by reading
what the edit screen says after that save, rather than by writing a locator.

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
