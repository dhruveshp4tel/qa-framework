import { test, expect } from '../../../fixtures/saucedemo.fixture';
import { allProducts, products } from '../../../test-data/saucedemo/products';
import { formatCents } from '../../../utils/money';

test.use({ role: 'standard' });

test.describe('Inventory', { tag: ['@regression', '@standard_user'] }, () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.goto();
  });

  test('sorting by price, low to high, orders every product by price', async ({
    inventoryPage,
  }) => {
    // Expected order comes from our own catalogue data, not from the page under test.
    const expected = [...allProducts]
      .sort((a, b) => a.priceCents - b.priceCents)
      .map((p) => formatCents(p.priceCents));

    await inventoryPage.sortBy('lohi');

    // One retrying assertion over the whole list, in order.
    await expect(inventoryPage.itemPrices).toHaveText(expected);
  });

  test('adding and removing items keeps the badge and buttons in step', async ({
    inventoryPage,
  }) => {
    const { header } = inventoryPage;
    await expect(header.cartBadge).toBeHidden(); // each test starts with an empty cart

    await inventoryPage.addToCart(products.backpack.name, products.bikeLight.name);
    await expect(header.cartBadge).toHaveText('2');
    await expect(inventoryPage.removeButton(products.backpack.name)).toBeVisible();

    await inventoryPage.removeButton(products.backpack.name).click();
    await expect(header.cartBadge).toHaveText('1');
    await expect(inventoryPage.addToCartButton(products.backpack.name)).toBeVisible();

    await inventoryPage.removeButton(products.bikeLight.name).click();
    await expect(header.cartBadge).toBeHidden();
  });
});
