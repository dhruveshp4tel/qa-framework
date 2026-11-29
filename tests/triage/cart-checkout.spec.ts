import { test, expect } from '../../fixtures/saucedemo.fixture';
import { products } from '../../test-data/saucedemo/products';
import { formatCents } from '../../utils/money';

/**
 * Corrected version of the flaky spec reviewed in docs/TRIAGE.md.
 *
 * What changed, briefly:
 * - Each test builds its own state (no serial mode, no shared variables), so either
 *   test can run alone, in any order, in parallel, or on a retry.
 * - Login comes from the role fixture (once per worker, via storageState), not the test body.
 * - No hard waits: every assertion is web-first and retries until the page catches up.
 * - The product is chosen by name, not by its position in the list.
 * - Expected values come from test data, and the checkout step is actually verified.
 */
test.use({ role: 'standard' });

const backpack = products.backpack;

test.describe(
  'Cart and checkout (corrected triage spec)',
  { tag: ['@regression', '@standard_user'] },
  () => {
    test.beforeEach(async ({ inventoryPage }) => {
      await inventoryPage.goto();
    });

    test('adding the backpack puts exactly one item in the cart', async ({ inventoryPage }) => {
      await inventoryPage.addToCart(backpack.name);

      // The badge's TEXT is the number of items; counting badge elements would always give 1.
      await expect(inventoryPage.header.cartBadge).toHaveText('1');
      await expect(inventoryPage.removeButton(backpack.name)).toBeVisible();
    });

    test('cart shows the backpack at its price and checkout opens', async ({
      page,
      inventoryPage,
      cartPage,
      checkoutInfoPage,
    }) => {
      // This test sets up its own cart instead of relying on the previous test.
      await inventoryPage.addToCart(backpack.name);
      await inventoryPage.header.openCart();

      await expect(cartPage.itemNames).toHaveText([backpack.name]);
      await expect(cartPage.itemPrices).toHaveText([formatCents(backpack.priceCents)]);

      await cartPage.checkout();

      // Prove the click did something: we are on the first checkout step.
      await expect(page).toHaveURL(/\/checkout-step-one\.html$/);
      await expect(checkoutInfoPage.firstName).toBeVisible();
    });
  },
);
