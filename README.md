# QA automation framework (Playwright + TypeScript)

[![Tests](https://github.com/dhruveshp4tel/qa-framework/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/dhruveshp4tel/qa-framework/actions/workflows/tests.yml?query=branch%3Amain)

One framework that tests three public apps, chosen by configuration:

| App                                                    | Kind | What is tested                                                                  | Tests |
| ------------------------------------------------------ | ---- | ------------------------------------------------------------------------------- | ----- |
| [Sauce Demo](https://www.saucedemo.com)                | UI   | Login, sorting, cart, checkout, access control, slow user                       | 9     |
|                                                        |      | `problem_user` defects, documented with `test.fail()`                           | 5     |
|                                                        |      | Corrected flaky spec from the triage exercise ([`tests/triage/`](tests/triage)) | 2     |
| [Restful-Booker](https://restful-booker.herokuapp.com) | API  | Full CRUD lifecycle, auth, negative cases, schema checks                        | 20    |
| [TodoMVC](https://demo.playwright.dev/todomvc)         | UI   | Add, complete, filter, persistence                                              | 4     |

**40 tests**: 8 tagged `@smoke` (run on every PR), all 40 tagged `@regression` (run nightly).
Every test passed 5 times over at 4 workers ([reliability report](docs/RELIABILITY.md)).

## Setup (under 5 minutes)

Requires **Node 20.12 or newer** and Git. (The brief says Node 18+, but the framework reads `.env`
with Node's built-in `process.loadEnvFile()`, added in 20.12, instead of an extra dependency.
Node 18 is end-of-life.)

```bash
git clone https://github.com/dhruveshp4tel/qa-framework.git
cd qa-framework
npm ci
npx playwright install --with-deps chromium   # --with-deps is only needed on Linux
cp .env.example .env                           # then fill in the two passwords below
npm test
```

`.env` needs `SAUCE_PASSWORD` (`secret_sauce`) and `BOOKER_PASSWORD` (`password123`), the public
demo credentials. `.env` is git-ignored. Shell or CI variables override it. A missing password
fails only the tests that need it, with a message saying how to set it.

## Running tests

| By           | Command                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| Everything   | `npm test`                                                                                                         |
| **Tag**      | `npm run test:smoke` · `npm run test:regression` · or `npx playwright test --grep @smoke`                          |
| **Role**     | `npx playwright test --grep @problem_user` (also `@standard_user`, `@locked_out_user`, `@performance_glitch_user`) |
| **App**      | `APP=todomvc npx playwright test` · several: `APP=saucedemo,todomvc` · default `APP=all`                           |
| **Project**  | `npx playwright test --project=restful-booker` · or `npm run test:saucedemo` / `test:booker` / `test:todomvc`      |
| Debug        | `npm run test:headed` · `npm run test:debug` · then `npm run report` for the HTML report                           |
| Quality gate | `npm run check` (typecheck, lint, format, tag check)                                                               |

On Windows PowerShell, set the app with `$env:APP='todomvc'; npx playwright test`, or use
`--project`, which works everywhere.

## Project structure

```text
config/
  env.ts            Typed, lazy access to env vars (.env locally, secrets in CI)
  apps.config.ts    The app registry: base URL, roles, tags, spec globs per app
playwright.config.ts  Builds one Playwright project per registry entry
pages/<app>/        Page objects (locators and actions, no assertions)
api/clients/        BookerClient (typed wrapper around Playwright's request)
api/schemas/        Zod response schemas (strict: unexpected fields fail)
fixtures/           Typed fixtures: Sauce Demo roles, booking test data, TodoMVC page
test-data/          Users, catalogue and booking builders (expected values live here)
utils/              Small helpers (money in cents)
tests/ui/<app>/     UI specs        tests/api/<app>/  API specs
tests/triage/       Corrected spec from the flaky-test review
scripts/            check-tags.mjs (every test tagged, only declared tags)
docs/               TRIAGE.md, RELIABILITY.md, AI_USAGE.md
```

## Main design decisions

- **App registry drives everything.** Each app is one typed entry in `config/apps.config.ts`.
  Playwright projects, role tags and allowed tags are generated from it. An unknown `APP` value fails
  with the list of valid ones, so a typo can't produce a green run of zero tests.
- **Log in once per role per worker.** `test.use({ role: 'standard' })` and the fixture logs in
  once, saves `storageState`, and gives every test a **fresh** context loaded with it. That's fast,
  and isolated: carts start empty. Sessions refresh before Sauce Demo's 10-minute cookie expires.
- **Web-first assertions only.** ESLint bans `waitForTimeout`, `force: true`, floating promises
  and one-shot checks such as `isVisible()`. The one slow user gets a longer wait on **one**
  assertion; global timeouts stay at the defaults.
- **Locators a user would recognise:** role, label or placeholder first, then test IDs
  (`data-test` / `data-testid`, set per app in the registry). No XPath, no CSS chains.
- **Expected values come from test data, not the page.** Prices and totals are checked against
  our own catalogue, in cents.
- **API tests own their data.** The `newBooking()` fixture creates a booking with a unique name and
  deletes it after the test, even on failure. Every response is checked against a strict Zod schema.
- **Known defects stay visible.** `problem_user` bugs and one API bug use `test.fail()` with a
  `bug` annotation. API quirks (201 on DELETE, 405 for a missing ID, 500 for a bad payload) are
  asserted as they are, with a `quirk` annotation. Every status code was confirmed with curl first.
- **Retries only in CI** (2), so a flaky test fails right away locally and gets noticed. Traces,
  screenshots and video are kept on failure.

## CI (GitHub Actions)

| Trigger                      | Runs                                               |
| ---------------------------- | -------------------------------------------------- |
| Pull request, push to `main` | Quality gate, then `@smoke`                        |
| Nightly, 02:00 IST           | Quality gate, then everything                      |
| Manual ("Run workflow")      | Choose `full` or `smoke`, `APP`, and `repeat_each` |

npm dependencies are cached, and only Chromium is installed. The HTML report, JUnit XML, traces and
screenshots are uploaded as artifacts even when tests fail (saved login sessions are excluded).

**Successful runs:** [full suite on `main`, 40/40 passed](https://github.com/dhruveshp4tel/qa-framework/actions/runs/46270788876) ·
[whole suite × 5 on CI, 200/200 passed](https://github.com/dhruveshp4tel/qa-framework/actions/runs/46270370974) ·
[all runs on `main`](https://github.com/dhruveshp4tel/qa-framework/actions/workflows/tests.yml?query=branch%3Amain).
The CI configuration is in [`.github/workflows/tests.yml`](.github/workflows/tests.yml).

## Adding an app

1. Add an entry to `config/apps.config.ts`: `name`, `kind` (`ui` or `api`), `baseURL`,
   `testMatch`, `roles`, `tags` (via `tagsFor(roles)`), and `testIdAttribute` for UI apps.
2. Add its URL (and any secrets) to `config/env.ts` and `.env.example`.
3. Add page objects under `pages/<app>/` (or an API client under `api/clients/`), plus a fixture
   in `fixtures/`.
4. Add specs where `testMatch` points (e.g. `tests/ui/<app>/`), tagged `@regression` and, for
   critical paths, `@smoke`.
5. Run `APP=<app> npx playwright test` and `npm run check`. CI picks the app up automatically;
   `playwright.config.ts` never changes.

TodoMVC was added this way, with no change to the runner, even though it uses a different test-ID
attribute from Sauce Demo.

## Scope notes

- **Sauce Demo has 9 tests,** following the brief's "8–10, not more". The `problem_user` file and
  the triage spec are separate deliverables. **TodoMVC has 4.** Restful-Booker has more (20) because
  its negative cases are table-driven: one test per method × auth case.
- **Chromium only.** Adding Firefox and WebKit is a few lines in `playwright.config.ts`.

## With more time

- Cross-browser projects for the nightly run, and sharding when the suite grows.
- Accessibility checks (axe) on key pages, and visual checks for `visual_user`.
- An API contract published as OpenAPI, with schemas generated from it instead of written by hand.
- Seed UI tests through the API (for example, start TodoMVC with stored todos) to make them faster.
- Track flaky rates over time from the nightly JUnit results.

## Further reading

- [docs/TRIAGE.md](docs/TRIAGE.md): flaky spec review (ranked problems, PR comments, corrected spec)
- [docs/RELIABILITY.md](docs/RELIABILITY.md): repeat-run results, the two flaky tests CI found, risks designed against
- [docs/AI_USAGE.md](docs/AI_USAGE.md): how AI tools were used and checked
