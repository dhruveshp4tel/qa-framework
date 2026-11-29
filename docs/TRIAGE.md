# Flaky test triage: `cart + checkout` spec

The reviewed spec is reproduced at the end of this file with line numbers. The corrected version is
[`tests/triage/cart-checkout.spec.ts`](../tests/triage/cart-checkout.spec.ts).

## Summary

The PR description says the spec "passes locally most of the time and fails randomly in CI". When I
ran it unchanged, **test 2 failed 5 out of 5 times and test 1 passed 5 out of 5** (`--repeat-each=5
--retries=0`). Test 2 is not flaky, it is **broken**: it depends on a login and a cart that test 1
created in a _different_ browser context. Test 1 does pass, but its assertions would also pass in
cases where the app is wrong. I could not reproduce "mostly passes" locally. The likeliest
explanation is that only test 1 was run (for example from the editor's run button), which is
consistent with what I saw.

The spec compiles cleanly under strict TypeScript, so there are no syntax errors. Every problem is
in how the test interacts with the browser.

## How I investigated

1. **Ran it exactly as written**, 5 times with no retries. Test 2 timed out after 30 seconds on
   `textContent()` every time. The failure snapshot shows the **login page** with _"You can only
   access '/cart.html' when you are logged in."_
2. **Checked what `.count()` returns.** With 2 items in the cart, `.shopping_cart_badge` `.count()`
   is **1**: it counts badge elements, not items.
3. **Checked what `div[1]` selects.** After sorting by price (high to low), the first card is the
   Fleece Jacket, not the Backpack, so the `$29.99` check would break.
4. **Ran our ESLint config on it.** It reports 3 errors (`waitForTimeout`, `force: true`,
   `textContent` with `toBe`) and 6 warnings. It does **not** catch the most serious problem (#1
   below), the shared state between tests, or the misleading test names. Tooling helps, but it does
   not replace review.

## Problems, ranked by impact

| #   | Lines        | Problem                                                          | Why it causes flakiness or a misleading result                                                                                                                                                                                                          |
| --- | ------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 5, 18–19     | Test 2 relies on test 1's login and cart                         | Each test gets a **new browser context** (no cookies, empty `localStorage`). `serial` mode only fixes the order and skips the rest after a failure; it does not share the page. Test 2 is always logged out, so it times out.                           |
| 2   | 12           | `waitForTimeout(3000)` instead of waiting for a state            | A guess. On a slow CI runner, 3 s can be too short (we measured `performance_glitch_user` at about 5 s), so the next click happens before the inventory renders. On a fast machine it wastes 3 s per run. Nothing checks that login actually succeeded. |
| 3   | 14–15, 20–21 | One-shot reads (`.count()`, `textContent()`) with plain `expect` | They read the page **once** and never retry. If the badge or price has not rendered yet, the test fails. These are timing-dependent, so they pass locally and fail on slower CI machines.                                                               |
| 4   | 14–15        | `.count()` on the badge measures the wrong thing                 | It counts badge elements (always 0 or 1), not items. The test would pass with 2, 5 or 50 items in the cart.                                                                                                                                             |
| 5   | 22–23        | `force: true` on checkout, then nothing is checked               | `force` skips Playwright's checks that the button is visible, enabled and not covered, so it can "click" something a user could not. Then the test asserts a variable, not the page, so it passes even if checkout is broken.                           |
| 6   | 3, 14, 23    | Shared mutable variable `cartCount`                              | Test 2's final assertion checks a value test 1 wrote, not anything on screen, so it can never catch a bug. On a retry in a new worker, the variable is reset. Hidden coupling like this makes failures hard to understand.                              |
| 7   | 13           | Positional XPath with an exact class match                       | `div[1]` is "whatever is first", which changes with sorting or catalogue changes. `@class="inventory_list"` breaks if a second class is added. The test silently starts checking a different product.                                                   |
| 8   | 8–10, 19     | Hard-coded URLs and credentials, login in the test body          | A password is committed to the repo. The URL cannot change per environment. Logging in through the UI in every test is slow and duplicated.                                                                                                             |
| 9   | 7, 18        | Test names don't match the checks                                | "checkout shows correct price" checks the **cart** price and never verifies checkout. A misleading name sends whoever debugs a failure to the wrong place.                                                                                              |
| 10  | 8–13, 19–22  | Legacy `page.fill` / `page.click` with CSS IDs                   | Works, but the locator API (`getByRole`, `getByTestId`) is the recommended, auto-waiting approach and reads more like what a user does.                                                                                                                 |

## PR review comments

> Written as I would leave them on the PR. The aim is to explain the _why_, so the next spec
> avoids the same traps.

---

**Overall**

Thanks for putting this together. Covering add-to-cart through checkout is exactly the flow worth
protecting, and splitting it into two named tests is a good instinct. The flakiness you're seeing
isn't your fault. It comes from a few Playwright behaviours that catch almost everyone at first. I've
marked the comments that need changing before merge as **blocker**. The rest are improvements.
I've also pushed a corrected version to `tests/triage/cart-checkout.spec.ts` so you can compare
side by side. Happy to pair on any of this.

---

**🔴 blocker: lines 5, 18–19: test 2 can't see test 1's browser**

This is the main reason test 2 fails. Playwright gives every test a brand-new browser context, like
a fresh incognito window: no login cookie and an empty cart. `mode: 'serial'` makes the tests run in
order, but it doesn't hand the page from one to the next. If you run test 2 on its own, it lands on
the login page with _"You can only access '/cart.html' when you are logged in."_ Could each test set
up what it needs itself? We have a `role` fixture that logs in once per worker and gives every test
a logged-in context: `test.use({ role: 'standard' })`. Then test 2 adds its own item and opens the
cart.

**🔴 blocker: line 12: `waitForTimeout(3000)`**

A fixed sleep is a guess about how fast the app is. On CI runners it's sometimes slower than 3 s, and
locally it wastes 3 s on every run. Wait for the thing you actually need instead, for example
`await expect(page).toHaveURL(/inventory/)` or the products title being visible. Playwright retries
until it's true, up to the timeout. (Our lint config flags `waitForTimeout` for this reason.)

**🔴 blocker: lines 14–15 and 20–21: one-shot reads**

`.count()` and `.textContent()` read the page once, at that exact moment. If React hasn't updated
the badge yet, you get the old value and the test fails, which is why it "fails randomly in CI".
Web-first assertions retry for you:
`await expect(cartBadge).toHaveText('1')` and `await expect(cartPrices).toHaveText(['$29.99'])`.

**🔴 blocker: lines 14–15: `.count()` counts badges, not items**

Worth knowing even beyond flakiness: the badge is a single element whose **text** is the number of
items. I tried it with two items in the cart and `.count()` returned 1. So this assertion would
pass with any number of items. Checking the badge text (above) fixes both problems at once.

**🔴 blocker: lines 22–23: `force: true`, then no check**

`force: true` tells Playwright to skip its checks that the button is visible, enabled and not
covered, so it can click things a real user couldn't, which hides real bugs. Then line 23 checks
`cartCount`, a variable from the other test, so nothing verifies that checkout opened. If the
checkout button broke tomorrow, this test would still pass. Suggest removing `force` and asserting
the result: `await expect(page).toHaveURL(/checkout-step-one/)`.

**🟡 suggestion: lines 3, 14, 23: avoid sharing variables between tests**

Once each test sets up its own state, `cartCount` isn't needed. In general, a test should only
assert what it can see on the page. Variables shared across tests create hidden ordering
dependencies, and they reset when a retry runs in a new worker.

**🟡 suggestion: line 13: pick the product by name, not position**

`//div[@class="inventory_list"]/div[1]//button` depends on the list order and on the exact class
string. If someone changes the default sort, the test silently adds a different product and the
`$29.99` check fails for a confusing reason. Something like
`inventoryPage.addToCart('Sauce Labs Backpack')` (finding the card by its name, then its "Add to
cart" button) says what you mean and survives layout changes.

**🟡 suggestion: lines 8–10, 19: no URLs or passwords in specs**

Use `page.goto('/cart.html')` with the project's `baseURL`, and take credentials from `config/env.ts`
(or, better, the role fixture). That keeps secrets out of git and lets the suite run against another
environment without edits.

**🟡 suggestion: lines 7 and 18: names that match the checks**

"checkout shows correct price" actually checks the cart. When a test fails, its name is the first
thing someone reads, so it's worth making it precise, for example _"cart shows the backpack at its
price and checkout opens"_.

**⚪ nit: lines 8–13, 19–22: prefer the locator API**

`page.fill('#user-name', …)` works, but locators (`page.getByTestId('username').fill(…)`,
`getByRole('button', { name: 'Checkout' })`) are what Playwright recommends now, and they match how a
user finds things. Our page objects already wrap these, so you rarely need raw selectors in a spec.

**⚪ nit: line 3: `let cartCount: number` is never initialised**

TypeScript doesn't flag it here, but reading it before test 1 runs gives `undefined`. This one
disappears with the shared-state fix.

---

## The corrected spec

[`tests/triage/cart-checkout.spec.ts`](../tests/triage/cart-checkout.spec.ts) runs in the
`saucedemo` project.

| Problem                          | Fix                                                                         |
| -------------------------------- | --------------------------------------------------------------------------- |
| 1, 6 shared state                | Each test builds its own cart; no `serial`, no shared variables             |
| 2 hard wait                      | Removed; web-first assertions wait for real states                          |
| 3, 4 one-shot reads, wrong count | `expect(cartBadge).toHaveText('1')`, `expect(itemPrices).toHaveText([...])` |
| 5 `force` without a check        | Normal click, then assert the URL and the first checkout field              |
| 7 positional XPath               | Product found by name via the page object                                   |
| 8 hard-coded values              | `baseURL`, role fixture, price from `test-data`                             |
| 9 names                          | Names describe exactly what is checked                                      |

**Verified:** 20 out of 20 passed (`--repeat-each=10 --workers=4 --retries=0`), and test 2 run on its
own passed 5 out of 5. The original version of test 2 could never pass that way.

## A related lesson from this repo's own CI

While building this suite I hit the same class of bug, and CI caught it. The first full run on GitHub
had **2 flaky tests** that never failed locally (not in 50 runs under load, nor with 6× CPU
throttling):

- An unscoped locator matched 6 elements for a moment during a page transition, and the
  strict-mode error fails at once instead of retrying.
- A long wait was placed on the URL instead of on what the user waits for (the page being drawn).

Both were fixed at the root cause (PR #3) and then confirmed with **310 out of 310** passing on CI
(the Sauce Demo suite × 10). The takeaway for the review above: "passes locally" says little about
timing; CI machines are slower, so tests must wait for **states**, never for **time**.

## Appendix: the reviewed spec

```ts
 1  import { test, expect } from '@playwright/test';
 2
 3  let cartCount: number;
 4
 5  test.describe.configure({ mode: 'serial' });
 6
 7  test('add item and verify cart', async ({ page }) => {
 8    await page.goto('https://www.saucedemo.com');
 9    await page.fill('#user-name', 'standard_user');
10    await page.fill('#password', 'secret_sauce');
11    await page.click('#login-button');
12    await page.waitForTimeout(3000);
13    await page.click('//div[@class="inventory_list"]/div[1]//button');
14    cartCount = await page.locator('.shopping_cart_badge').count();
15    expect(cartCount).toBe(1);
16  });
17
18  test('checkout shows correct price', async ({ page }) => {
19    await page.goto('https://www.saucedemo.com/cart.html');
20    const price = await page.locator('.inventory_item_price').textContent();
21    expect(price).toBe('$29.99');
22    await page.click('#checkout', { force: true });
23    expect(cartCount).toBe(1);
24  });
```
