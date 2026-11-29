# Reliability report

## Result

| Run                                       | Command                                           | Retries | Result                                                                                                        |
| ----------------------------------------- | ------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------- |
| Local, whole suite (40 tests)             | `npx playwright test --repeat-each=5 --workers=4` | 0       | **200 / 200 passed**, 0 flaky, 2.4 min                                                                        |
| CI, whole suite × 5                       | manual run, `repeat_each=5` (2 workers on CI)     | 2       | **200 / 200 passed**, 0 flaky ([run](https://github.com/dhruveshp4tel/qa-framework/actions/runs/46270370974)) |
| CI, Sauce Demo × 10 (after the fix below) | manual run, `repeat_each=10`                      | 2       | **310 / 310 passed**, 0 flaky ([run](https://github.com/dhruveshp4tel/qa-framework/actions/runs/46267916121)) |

Locally there are no retries (retries are CI-only), so any flaky test would have shown as a failure.

## What was flaky, and why

The challenge run above passed, but the **first full run on GitHub Actions** had 2 flaky tests:
each failed once and passed on retry. Neither failed locally, not in 50 runs with 8 workers and not
in 20 runs with 6× CPU throttling. Both were mistakes in my tests, not in the app.

| Test                                                                                     | Root cause                                                                                                                                                                                         | Change                                                                                                                                                  |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product detail page (since trimmed; the same locator is used by the `problem_user` file) | After a click the URL changes **before** the product list is removed, so `getByTestId('inventory-item-name')` briefly matched 6 elements. Strict-mode errors fail immediately instead of retrying. | `ProductPage` locators are scoped to the container **without** a product list, so they match nothing until the detail view exists and assertions retry. |
| `performance_glitch_user` login                                                          | The long (15 s) wait was on the URL, but CI then took over 5 s more to **draw** the page.                                                                                                          | The long wait is on the products title, which is what the user actually waits for.                                                                      |

Both fixes remove the race by design rather than make it less likely, because it could not be
reproduced locally. The proof is the CI run of 310 out of 310 above. The PR is
[#3](https://github.com/dhruveshp4tel/qa-framework/pull/3).

## Risks designed against

- **Timing:** no fixed sleeps (lint bans `waitForTimeout`); only web-first assertions that retry;
  `force: true` is banned. A longer wait is allowed on a single assertion, never raised globally.
- **Shared state:** every test gets a fresh browser context. The login is reused through
  `storageState` (saved straight after login, so every cart starts empty) and refreshed before
  Sauce Demo's 10-minute session expires, so long repeat runs don't fail halfway.
- **Shared public data:** each API test creates its own booking with a unique name and deletes it
  afterwards, even when the test fails. Nothing relies on existing data, because the service resets.
- **Order and parallelism:** no `serial` mode and no variables shared between tests;
  `fullyParallel` is on.
- **Self-checking expectations:** expected values come from test data, not from the page, and each
  `test.fail()` was control-run as `standard_user` to prove it fails only because of its bug.
- **Silent gaps:** an unknown `APP` value and an untagged or misspelled tag (`npm run check:tags`)
  both fail loudly instead of quietly running fewer tests.
