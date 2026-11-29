import { test, expect } from '../../../fixtures/saucedemo.fixture';
import type { CustomerInfo } from '../../../pages/saucedemo/CheckoutPages';
import { products, TAX_RATE } from '../../../test-data/saucedemo/products';
import { formatCents, orderTotals } from '../../../utils/money';

test.use({ role: 'standard' });

const customer: CustomerInfo = { firstName: 'Asha', lastName: 'Rao', postalCode: '560001' };

test.describe('Checkout', () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.goto();
  });

  test(
    'completes an order end to end',
    { tag: '@smoke' },
    async ({
      page,
      inventoryPage,
      cartPage,
      checkoutInfoPage,
      checkoutOverviewPage,
      checkoutCompletePage,
    }) => {
      await inventoryPage.addToCart(products.backpack.name);
      await inventoryPage.header.openCart();
      await cartPage.checkout();
      await checkoutInfoPage.submit(customer);
      await expect(checkoutOverviewPage.itemNames).toHaveText([products.backpack.name]);

      await checkoutOverviewPage.finish();

      await expect(page).toHaveURL(/\/checkout-complete\.html$/);
      await expect(checkoutCompletePage.header).toHaveText('Thank you for your order!');
      await expect(checkoutCompletePage.backHomeButton).toBeVisible();
      await expect(inventoryPage.header.cartBadge).toBeHidden();
    },
  );

  test('summary shows correct item total, 8% tax and total', async ({
    inventoryPage,
    cartPage,
    checkoutInfoPage,
    checkoutOverviewPage,
  }) => {
    const order = [products.backpack, products.boltTShirt, products.onesie];
    // Expected values come from our own catalogue data, never from the page under test.
    const totals = orderTotals(
      order.map((p) => p.priceCents),
      TAX_RATE,
    );

    await inventoryPage.addToCart(...order.map((p) => p.name));
    await inventoryPage.header.openCart();
    await cartPage.checkout();
    await checkoutInfoPage.submit(customer);

    await expect(checkoutOverviewPage.itemTotal).toHaveText(
      `Item total: ${formatCents(totals.itemTotal)}`,
    );
    await expect(checkoutOverviewPage.tax).toHaveText(`Tax: ${formatCents(totals.tax)}`);
    await expect(checkoutOverviewPage.total).toHaveText(`Total: ${formatCents(totals.total)}`);
  });

  const requiredFields: { missing: keyof CustomerInfo; message: string }[] = [
    { missing: 'firstName', message: 'First Name is required' },
    { missing: 'lastName', message: 'Last Name is required' },
    { missing: 'postalCode', message: 'Postal Code is required' },
  ];
  for (const { missing, message } of requiredFields) {
    test(`blocks checkout without ${missing}`, async ({
      page,
      inventoryPage,
      cartPage,
      checkoutInfoPage,
    }) => {
      await inventoryPage.addToCart(products.bikeLight.name);
      await inventoryPage.header.openCart();
      await cartPage.checkout();

      await checkoutInfoPage.submit({ ...customer, [missing]: '' });

      await expect(checkoutInfoPage.error).toHaveText(`Error: ${message}`);
      await expect(page).toHaveURL(/\/checkout-step-one\.html$/);
    });
  }

  test('cancel on the summary returns to products and keeps the cart', async ({
    page,
    inventoryPage,
    cartPage,
    checkoutInfoPage,
    checkoutOverviewPage,
  }) => {
    await inventoryPage.addToCart(products.onesie.name);
    await inventoryPage.header.openCart();
    await cartPage.checkout();
    await checkoutInfoPage.submit(customer);

    await checkoutOverviewPage.cancelButton.click();

    await expect(page).toHaveURL(/\/inventory\.html$/);
    await expect(inventoryPage.header.cartBadge).toHaveText('1');
  });
});
