# rv-rmm-playwright-qa

End-to-end tests for RMM (配配メール), built on Playwright and TypeScript.

The target is the **重要機能テスト第7版** suite — 19 modules, run by hand. The team quotes 736 cases;
counting the sheet directly on 2026-08-12 gave 650 behaviour rows, so treat that figure as a scale
rather than a denominator (see `tests/COVERAGE.md`). This repo automates the full-app path: real
login, real admin screens, real data.

## What already exists elsewhere

Worth knowing before you add anything here, so we don't build the same thing twice:

| Where                                  | What it covers                                                        | State                         |
| -------------------------------------- | --------------------------------------------------------------------- | ----------------------------- |
| `haihai-dev/haihaiSend/test/e2e_core/` | popup + coupon only                                                   | alive but idle since May 2026 |
| `haihai-frontend/tools/e2e/`           | built widgets/forms on a static server with MSW mocks — never logs in | active                        |
| `haihai-frontend/tools/vrt/`           | visual regression on components                                       | active                        |
| `haihai-dev/haihaiSend/test/e2e/`      | Puppeteer                                                             | dead since 2022               |

This repo fills the gap none of them touch: logging into a tenant and driving the admin UI.

## Requirements

- Node.js 20 or newer
- Network access to the test host (it lives on the internal `.hdomain` network)
- A tenant account. **Read the warning about account lockout below before your first run.**

## Setup

```bash
npm install
cp env.example .env      # then fill in TEST_PASSWORD
npx playwright install chromium   # only if the browser is not cached yet
```

`.env` holds credentials and is git-ignored. The variable names match `e2e_core` in haihai-dev on
purpose, so code moves between the two without renaming anything:

| Variable         | Example                | Meaning                             |
| ---------------- | ---------------------- | ----------------------------------- |
| `TEST_HOSTNAME`  | `haihaivmrv32.hdomain` | test host, no scheme                |
| `TEST_LOGIN_URL` | `TTAccount02`          | path segment identifying the tenant |
| `TEST_USERNAME`  | `TTAccount02`          | login id                            |
| `TEST_PASSWORD`  | —                      | password                            |

> **Check the password before your first run.** Account lockout is a tenant setting under
> 各種設定 → システム設定 → アカウントロックの設定. On `TTAccount02` it currently reads 利用しない, so
> lockout is **off** — but the stored values behind it are 3 failures, unlock after 15 minutes,
> and anyone can switch it back on at any time. Treat the off state as luck, not as licence.
> This is also why the suite logs in once in a setup project and shares the session: workers
> never touch the login form on their own.

## Running

```bash
npm test              # unit + chromium, the day-to-day command
npm run test:unit     # pure helpers, no browser and no environment needed
npm run test:smoke    # smoke tests
npm run test:ui       # Playwright UI mode
npm run test:debug    # step through with the inspector
npm run test:all      # add firefox and webkit
npm run report        # open the last HTML report

npm run typecheck
npm run lint
npm run format
```

Artifacts land in `playwright-report/` (HTML) and `test-results/` (traces, screenshots, video).
Traces are captured on first retry; screenshots and video only on failure.

## Layout

```
src/
  config/env.ts          environment variables, base URLs, actionUrl() helper
  fixtures/              the `test` and `expect` every spec imports
  pages/                 page objects — locators and actions, no assertions
  components/            reusable pieces of chrome (global nav, modals)
  data/factories/        test data builders
  utils/                 CSV, files, dates
tests/
  setup/auth.setup.ts    logs in once, writes playwright/.auth/tenant.json
  unit/                  pure helpers, runs without a browser or a session
  smoke/                 does the framework still reach the app at all
  <module>/              one folder per module of the 重要機能テスト suite
```

Projects in `playwright.config.ts`: `setup` (login) → `chromium` (default), plus `firefox` and
`webkit` standing by for cross-browser runs, and `unit` which needs neither browser nor session.

The Firefox and WebKit projects were run against the real environment, not just declared —
`--project=firefox` and `--project=webkit` both pass the smoke suite, and the session captured in
Chromium is reused as-is.

## Things about this app that shape the tests

- **Front-controller routing.** Screens are `index.php?action=<X>`, not paths. Use
  `actionUrl('CustHome')` and jump straight there instead of clicking down menus.
- **A bare `index.php` is always the login screen**, even with a live session. Navigating there
  to "go home" will look like a broken login.
- **Self-signed certificate**, so `ignoreHTTPSErrors: true` is not optional.
- **No `data-testid` anywhere in production UI.** Locators lean on roles, labels and text, with
  `[name="..."]` as the fallback the Smarty templates make available.
- **Japanese labels are hard-coded in `.tpl` templates**, with no locale file to import. We keep
  our own copies in `src/components/` and `src/pages/`, taken verbatim from the live DOM, and
  they need re-checking each release.
- **Modal mail previews live in an iframe** (ThickBox) — reach them with `frameLocator()`.
- **One browser worker, and the app is the reason.** All browser projects share a single tenant
  session, and the app keeps its double-submit token in that session. Concurrent tabs overwrite
  each other's token, posts start returning the login screen, and the failure lands on whichever
  test was unlucky rather than the one that caused it. Measured on the full suite: 6 workers gave
  16 failures, 1 worker gave 33 passes, repeatedly. Raising it needs one login per worker, which
  needs tenant accounts we do not have.
- **The public inquiry form is a separate origin** — same host, port 8002, no login, and its
  fields live inside an `<iframe srcdoc>` running Vue. Nothing there is reachable from the top
  document.
- **Every refusal is an HTTP 200.** A dead session, a misspelt action, and the app deciding you
  are hammering it all come back as a perfectly ordinary page, so the first thing that notices is
  a locator finding nothing, several steps later. `BasePage` checks each navigation and names
  which of the three happened; the signatures it keys on are in `assertLanded`, measured against
  the live tenant.
- **The app rate-limits.** Run the whole suite and it will eventually answer
  「問題が発生したようです。」 — its own examples include 「短期間に多くのアクセスをした」. A read
  waits once and asks again; a submit does not, because sending it twice is how you get two of
  whatever it created. If a run reports the block, give the tenant a few minutes.

## What this suite will not do

Some checks in the manual suite cannot move here, and pretending otherwise would be worse than
saying so:

- Receiving mail on a docomo feature phone, an `@softbank.ne.jp` SMS address, or checking for
  broken glyphs per handset. The manual sheet marks that behaviour as expected, not a defect.
- Anything needing a yahoo or softbank sign-in — the VN team cannot log into those and relies on
  JP support.

Click and open counts _can_ be automated, but they lag behind the action. Poll for them with
`expect.poll`; never paper over the delay with a fixed wait.
