import { test, expect } from '../../../fixtures/saucedemo.fixture';
import type { CustomerInfo } from '../../../pages/saucedemo/CheckoutPages';
import { products, TAX_RATE } from '../../../test-data/saucedemo/products';
import { formatCents, orderTotals } from '../../../utils/money';

test.use({ role: 'standard' });

const customer: CustomerInfo = { firstName: 'Asha', lastName: 'Rao', postalCode: '560001' };

test.describe('Cart and checkout', { tag: ['@regression', '@standard_user'] }, () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.goto();
  });

  test(
    'a purchase goes from cart to confirmation with correct totals',
    { tag: '@smoke' },
    async ({
      page,
      inventoryPage,
      cartPage,
      checkoutInfoPage,
      checkoutOverviewPage,
      checkoutCompletePage,
    }) => {
      const order = [products.backpack, products.onesie];
      // Expected totals come from our catalogue data (in cents), never from the page.
      const totals = orderTotals(
        order.map((p) => p.priceCents),
        TAX_RATE,
      );

      await inventoryPage.addToCart(...order.map((p) => p.name));
      await inventoryPage.header.openCart();
      await expect(cartPage.itemNames).toHaveText(order.map((p) => p.name));

      await cartPage.checkout();
      await checkoutInfoPage.submit(customer);

      await expect(checkoutOverviewPage.itemNames).toHaveText(order.map((p) => p.name));
      await expect(checkoutOverviewPage.itemTotal).toHaveText(
        `Item total: ${formatCents(totals.itemTotal)}`,
      );
      await expect(checkoutOverviewPage.tax).toHaveText(`Tax: ${formatCents(totals.tax)}`);
      await expect(checkoutOverviewPage.total).toHaveText(`Total: ${formatCents(totals.total)}`);

      await checkoutOverviewPage.finish();

      await expect(page).toHaveURL(/\/checkout-complete\.html$/);
      await expect(checkoutCompletePage.header).toHaveText('Thank you for your order!');
      await expect(inventoryPage.header.cartBadge).toBeHidden();
    },
  );

  test('checkout is blocked when the postal code is missing', async ({
    page,
    inventoryPage,
    cartPage,
    checkoutInfoPage,
  }) => {
    await inventoryPage.addToCart(products.bikeLight.name);
    await inventoryPage.header.openCart();
    await cartPage.checkout();

    await checkoutInfoPage.submit({ ...customer, postalCode: '' });

    await expect(checkoutInfoPage.error).toHaveText('Error: Postal Code is required');
    await expect(page).toHaveURL(/\/checkout-step-one\.html$/);
  });
});
