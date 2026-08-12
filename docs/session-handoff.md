# Session handoff

Written at the end of every session. Absolute dates only — "yesterday" is useless to whoever reads
this next week.

## Verified now (2026-08-12)

Full suite **66 passed, 0 failed** in 3.7 minutes, at commit `faf74a2`, on a tenant swept back to
baseline first. No rate-limit block hit during that run.

Baseline of the tenant at that moment: 4 delivery groups · 2 inquiry forms · 2 popups · 4 step-mail
plans · 1 visit tag. Customer records vary by design — filter by the `e2e_` prefix, not by total.

Covered: **18 rows in the Automated table** of `tests/COVERAGE.md` plus one under Partly covered
(0.事前準備 #5, read-only), spanning modules 0, 1, 2 (up to 一時保存), 4 (plan only), 5 (items 4 and
6), 8, 13, 15, 17, 18 (both halves), 19 (steps 1-9). Four more rows in that table are framework
health rather than manual cases.

## Changed this session

- `src/pages/base.page.ts` — `assertLanded` names which refusal happened (dead session / unknown
  action / rate limit), and `gotoAction` waits once and retries when the app is blocking. A submit
  gets no retry.
- `tests/smoke/SessionGuard.smoke.spec.ts` — proves the guard tells those apart rather than merely
  existing.
- `src/pages/popup/rendered-popup.page.ts` — a leftover published popup now fails with a sentence
  instead of a strict-mode violation.
- `docs/manual-suite-findings.md` — findings 17 and 18: every refusal is an HTTP 200; the app
  rate-limits.
- New: `CLAUDE.md`, `docs/feature_list.json`, this file.
- Outside the repo, in `~/.claude`: four RMM skills (`automate-module-rmm`,
  `triage-suite-failure-rmm`, `sweep-tenant-rmm`, `review-testcode-rmm`), their eight paired
  commands, and two agents (`explore-ui-rmm`, `rmm-suite-runner`). They are staged, not committed.
- Scratch left behind: five `_probe-*.mjs` in `playwright/.auth/` from today's DOM probing. The
  directory is gitignored, so they cannot reach a commit; delete them whenever.

## Broken or unverified

Nothing red. Two things are true but not tested, and worth knowing:

- **The rate-limit threshold is unknown.** 66 tests get through; a larger suite may not. Finding it
  by hammering the shared environment is not worth it — ask dev instead.
- **`.env` has no `TEST_PASSWORD` on this machine**, so the `setup` project cannot run. The stored
  session in `playwright/.auth/tenant.json` still works (measured: it survives at least two days).
  When it does expire, filling in the password is the only way forward — do **not** guess it, the
  app locks the account for 15 minutes to 24 hours.

## Found during the audit, 2026-08-12

Reading column A of the sheet directly — instead of trusting `tests/COVERAGE.md`, which is derived —
turned up four modules nobody had entered anywhere: **3** (顧客レコード登録 Step, rows 209-216),
**6** (A／B test 登録, 278-281), **14** (特殊メールアドレス, 479-486), **16** (添付ファイル STORAGE,
524-549). All four are now in `feature_list.json` as blocked, with what blocks each.

The sheet numbers its modules **0-19 with no 9**, so "19 modules" and "up to module 19" are both
true and easy to read as contradicting each other.

Module 14 names a group — 【特殊メールアドレス配信】重要機能テストグループ — that **is not on the
tenant**. Four groups exist and none is it. That is a question for whoever maintains the manual
suite, not something a spec should create quietly. Recorded as finding 19.

## Tenant state at session close (2026-08-12)

Swept read-only, using the saved session, after all work stopped. Six baseline screens plus
`AppointmentFormCommonSetting`: **clean** — no `e2e_` record anywhere, and the appointment settings
are back to their originals, so the spec that mutates them did restore.

`CsvReportList` (一括登録・削除の処理結果) holds **23 rows** named `e2e_w0_<timestamp>_group5`, dated
2026-08-10 to 2026-08-12. Those are not leftovers: the screen is a processing-history log, and the
groups those names refer to were deleted long ago. Left in place deliberately — module 13 of the
manual suite reads this screen as its import evidence, and whether a row can be removed at all is
unverified. Worth knowing that the sweep's own six-screen table did not include this screen, so
"clean" and "not looked at" read identically until someone asks.

## Open findings from the code review, not fixed

Reviewing the suite's own code turned up six blocking issues. Three were re-verified by hand and are
real; none were touched, because fixing them changes suite behaviour and needs a full run to confirm.

1. **`tests/setup/auth.setup.ts:20`** — the only gate on the whole suite is
   `expect(loginPage.form).toBeHidden()`, and Playwright counts *absent* as hidden. The account-lock
   screen and 問題が発生したようです。 render no `#loginForm`, so setup goes green without a login,
   writes an empty `storageState`, and every later spec dies at `assertLanded` instead. Fix by
   asserting something the logged-in page has.
2. **`tests/form/InquiryFormRegistration.flow.spec.ts:30`** — takes `formNames[0]`, which is the
   manual suite's own form, and submits a real answer into it. Answers cannot be deleted
   individually. Measured on 2026-08-12: `フォーム名_20260623_1` shows 表示数 28 / 回答数 27, and some
   of that is this suite. `CONTRIBUTING.md` forbids exactly this. `InquiryFormLifecycle` already
   creates its own form — follow that.
3. **`tests/appointment/AppointmentCommonSetting.flow.spec.ts:36-50`** — changes a tenant-wide
   setting, restores it at line 47, with five assertions in between and no `finally`. A failure in
   the middle leaves `e2e_counting` / `e2e_excluding` on the tenant for everyone.
   `tests/setting/BasicSetting.flow.spec.ts` has the right shape.

Fix order: 2 first — it dirties another team's data on every run. Then 1, then 3.

## Next best step

Ask dev two questions, in this order — both unlock more than any spec would:

1. **Can test deliveries go to a mailbox a test can poll?** That single change unblocks modules 2, 4,
   7 and 12, plus 1.顧客登録 #3, 5 items 2-3, 17's two mails, and two API data paths. Nine pieces of
   coverage for one environment change.
2. **What is the counter aggregation interval, and can it be forced?** Four features count things
   (フォーム表示回数 · リアクション数 · Webページ表示数 · 来訪回数) and all four are batched. The manual
   sheet admits the delay in exactly one place, which means the manual run is guessing at the other
   three.

If neither answer arrives, the next automatable thing is module 7's A/B wizard up to STEP3 — it
stops before the send, so it is reachable, but check `docs/next-modules-plan.md` first for what it
cannot cover.

## Commands

```text
Setup : npm ci && cp env.example .env && npx playwright install chromium
Test  : npm test
Open  : npm run test:ui
Trace : npm run trace test-results/<dir>/trace.zip
```
