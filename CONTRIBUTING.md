# Writing tests in this repo

Read this before your first pull request. It is short on purpose.

## Locators

Pick the first one that works, in this order:

1. `getByRole('button', { name: '登録' })`
2. `getByLabel('ログインID')`
3. `getByText('配信完了')`
4. `locator('#id')` or `locator('[name="cust_prop_1001"]')`
5. `nth()`, `first()`, CSS descent — last resort, and it needs a comment saying why

This mirrors what the team already uses in `haihaisend-e2e-impl`. The admin UI ships no
`data-testid`, so roles and labels are what we have. Smarty templates do give us a lot of stable
`name` attributes — reaching for one is fine when nothing above it fits.

Never invent a Japanese label. Copy it from the live DOM or from `template/ja_JP/*.tpl` in
haihai-dev. A label that "looks about right" is how a suite ends up green against a screen that
does not exist.

## Page objects

```ts
export class CustomerListPage extends BasePage {
  readonly csvImportLink: Locator;

  constructor(page: Page) {
    super(page);
    this.csvImportLink = page.getByRole('link', { name: 'CSV一括登録・削除' });
  }

  async openCsvImport(): Promise<void> {
    await this.csvImportLink.click();
  }
}
```

- Live in `src/pages/<feature>/<screen>-page.ts`, class named `<Screen>Page`.
- Hold locators and actions. **No `expect` inside a page object** — assertions belong in specs,
  where a reader can see what the test claims.
- Extend `BasePage` to get `page`, `main`, `gotoAction()` and `clickThroughDialogs()`.
- Public methods get a JSDoc line when the behaviour is not obvious from the name.

### Submitting a form

Use `clickThroughDialogs(control)` for anything that submits. The app's buttons call
`buttonDeSubmit()`, which raises a JS confirm and leaves the beforeunload prompt armed —
two dialogs, both needing acceptance. Playwright dismisses whatever nobody handles, so a plain
`.click()` cancels the navigation and the page just sits there looking like the click missed.

```ts
async submitRegister(): Promise<void> {
  await this.clickThroughDialogs(this.registerButton);
}
```

## Specs

```ts
import { expect, test } from '@fixtures/index';

test.describe('customer import', () => {
  test('bulk CSV import registers every row', async ({ customerListPage, dataNamespace }) => {
    // ...
  });
});
```

- Import `test` and `expect` from `@fixtures/index`, never from `@playwright/test` directly.
  That is what wires page objects and `dataNamespace` into your test.
- File names follow `<Feature>.<aspect>.spec.ts` — `smoke`, `flow`, `validation`, `error`.
- Test titles in English, one clear claim each.
- Authentication is a given. Do not write login steps; the setup project handles it.
- Put a `<Feature>.csv-coverage.md` next to the specs mapping them back to case numbers in the
  重要機能テスト sheet.

## Assertions

Only web-first assertions:

```ts
await expect(page.getByText('登録が完了しました')).toBeVisible(); // yes
expect(await page.getByText('登録が完了しました').isVisible()).toBe(true); // no
```

The second form reads the value once and never waits, which is exactly how a passing test starts
failing at random. For values that arrive late — open counts, click counts, batch results — use
`expect.poll` with a generous timeout.

`waitForTimeout` is banned and ESLint will stop you. Wait on a condition instead.

## Test data

Every worker shares one tenant account, so tests carve out their own space rather than their own
login. Take the `dataNamespace` fixture and prefix anything you create with it:

```ts
test('...', async ({ dataNamespace }) => {
  const email = `${dataNamespace}_01@example.com`;
});
```

Two rules that follow from sharing an account:

- Only touch rows carrying your own prefix.
- Anything that sweeps the whole tenant — `CSV一括削除`, clearing all customer records — cannot
  run in parallel with the rest. Keep it in its own file and say so in a comment.

The manual suite relies on a fixed set of mail addresses (`rakusdev@gmail.com`,
`test@test.rakus.co.jp` for the error case, `dummy1/2@rakus.co.jp` for addresses meant to be
excluded). Those carry meaning — use them as-is rather than generating random addresses.

## Nothing reaches main without a second pair of eyes

A spec is not a test asset until someone other than its author has approved it. That holds whether
the spec was hand-written or generated: generated code is easier to produce than to read, so it
needs the review more, not less.

What that means in practice:

- Every change lands through a pull request. `main` is not pushed to directly.
- The approver is not the author. An approval from the person who wrote the branch is a stamp, not
  a review.
- An approval says which of the checklist items below were actually checked. `LGTM` on its own
  tells the next reader nothing about what was looked at, and a large diff waved through in a few
  minutes is indistinguishable from one nobody opened.
- A spec sitting in an unmerged PR is not part of the suite. Coverage claims count merged specs.

`main` currently has no branch protection rule, so the first two points are held by agreement
rather than by the server. Worth turning on: require a pull request, require one approving review,
dismiss stale approvals on push.

## Review checklist

Before asking for review:

- [ ] `npm run typecheck` and `npm run lint` are clean
- [ ] The test passes twice in a row, not just once
- [ ] Every Japanese label traced to the live DOM or a `.tpl` file
- [ ] No `waitForTimeout`, no `force: true`, no assertion on a value read into a variable
- [ ] The test passes when run alone _and_ as part of the suite
- [ ] Created data is namespaced, and cleaned up if it would otherwise pile up
- [ ] `csv-coverage.md` updated

## When a test turns flaky

Look for the cause before adding a wait:

1. Read the trace — `npm run trace test-results/<...>/trace.zip`. It shows the DOM at each step.
2. Ask whether the assertion is really web-first.
3. Ask whether another test is competing for the same data.
4. Check whether the app is genuinely slow here (batch jobs, mail delivery) — that is what
   `expect.poll` is for.

A longer timeout that hides a real race just moves the failure to someone else's afternoon.
