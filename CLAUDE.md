# rv-rmm-playwright-qa — agent router

Short on purpose. Detail lives in the topic docs listed below; read them when the task needs them,
not before.

## Overview

End-to-end suite for **RMM (配配メール)**, automating the manual suite `重要機能テスト第7版 v10.4`
— 19 modules, run by hand today. The tenant is `TTAccount02` on a shared test host.

**The sheet holds 776 cases.** A case is a row carrying an expected result in column F, and the
sheet counts them the same way: `I3` is `=countif(H3:H870,"ok")` and returns 776 against the same
set of rows, one for one. Use 776 as the denominator. The 736 the team quotes matches nothing
measurable, and the 650 recorded here until 2026-08-18 was a count of column D — the step column,
not the case column.

Coverage is not the goal by itself. A case moves here when automating it says something a manual
run cannot say faster; the rest stays manual, with the reason written down.

## Tech stack

- Playwright `@playwright/test` **1.61.1** + TypeScript 5.9, page-object model, fixture-based teardown
- Node **>= 20** (developed on 24.x), npm
- ESLint 9 + `eslint-plugin-playwright`, Prettier 3

## Setup (first run)

```text
npm ci
cp env.example .env      # then fill TEST_PASSWORD — without it the setup project cannot log in
npx playwright install chromium
```

## Verification commands

```text
Lint/type  : npm run typecheck && npm run lint
Test 1 spec: npx playwright test tests/<feature>/<File>.spec.ts
Test full  : npm test                      # ~98 tests. The count drifts every session; read it off the run, not from here
Smoke      : npm run test:smoke
Open/debug : npm run test:ui
Trace      : npm run trace test-results/<dir>/trace.zip
```

## Hard Constraints (MUST / MUST NOT)

- **MUST NOT invent a Japanese label.** Copy it from the live DOM or from
  `haihaiSend/template/ja_JP/*.tpl` in `rakus-dev/haihai-dev` — note the default branch there is
  `10.4.0`, not `main`, so a `gh api` call without `?ref=10.4.0` returns a 404 that reads like the
  file is missing. A label that looks about right is how a suite goes green against a screen that
  does not exist.
- **MUST route every submit through `clickThroughDialogs`.** The app's buttons raise a JS confirm
  *and* leave a beforeunload armed; a plain `.click()` cancels the navigation and the page just sits
  there looking like the click missed.
- **MUST namespace created data** with the `dataNamespace` fixture, and register it with a tracker so
  teardown removes it even when the test fails.
- **MUST NOT assert a batched counter.** フォーム表示回数, リアクション数, Webページ表示数 and
  来訪回数 all lag; assert what is observable immediately instead.
- **MUST NOT leave `.only`, `console.log` or `debugger` in a commit.**
- **WIP = 1** — finish and verify one module before opening the next.

Everything else about writing tests here: `CONTRIBUTING.md`.

## Things about this app that will surprise you

Full list in `README.md` under "Things about this app that shape the tests". The three that cost the
most time so far:

1. **Every refusal is an HTTP 200** — a dead session, a misspelt action, and the app rate-limiting
   you all render an ordinary page. `BasePage.assertLanded` names which one happened.
2. **The app rate-limits.** Run the whole suite hard enough and it answers 「問題が発生したようです。」.
   A read waits once and retries; a submit does not.
3. **`workers: 1`, and the app is the reason** — one tenant session, one Ethna double-submit token.

## Required-state artifacts (read before you start)

- `docs/feature_list.json` — what "done" means per module, and which are blocked on what. Do not
  hand-edit `state`; let a verification run change it.
- `docs/session-handoff.md` — last verified state and the next best step.
- `tests/COVERAGE.md` — case-level mapping back to the manual sheet.

## Startup workflow (every session)

1. Read this file, `docs/feature_list.json`, `docs/session-handoff.md`.
2. Run the baseline: `npm run typecheck && npm run lint && npm test`. Red baseline gets fixed first —
   do not stack new work on a broken state.
3. If the run is red for a reason you cannot name in one sentence, use `/triage-suite-failure-rmm`
   before touching any spec.
4. Pick the next item (WIP = 1). Every entry in `feature_list.json` is either `passing` or `blocked` —
   38 items as of 2026-08-12, and no `not_started` backlog, because a module gets entered only once
   someone has read it. Pick from `blocked` only after re-reading what blocks it; otherwise the next
   module comes from `docs/next-modules-plan.md`, and entering it here is step one.

   Don't quote the split from memory — `node -e "const j=require('./docs/feature_list.json');const s={};for(const f of j.features)s[f.state]=(s[f.state]||0)+1;console.log(j.features.length,s)"` says what it is right now. The counts in this file went stale within an hour of being written, twice.

**Known state, 2026-08-12:** `.env` has no `TEST_PASSWORD`, so step 2 above fails at the `setup`
project and all 66 chromium tests report `did not run` — 1 failed / 7 passed / 66 did not run, in
about 15 seconds. That is not a red suite, it is an unconfigured one, and the two look nothing alike
once you read the first failure. Recorded runs of `66/66` were produced against the saved session in
`playwright/.auth/tenant.json` without the `setup` dependency. Until the password is filled in, that
detour is the only way to reproduce them.

## Definition of Done

An item is done when: the end-to-end run passes **twice**, the tenant is back to its baseline, the
evidence is recorded (commit hash + run result), and `COVERAGE.md` plus `feature_list.json` say so.

Lint and typecheck passing is necessary, not sufficient — every expensive bug in this repo so far
passed both.

## Session exit checklist

Build and lint green · every spec passes, including pre-existing ones · tenant swept back to
baseline (`/sweep-tenant-rmm`) · no debug code left · `feature_list.json` and `session-handoff.md`
updated.
