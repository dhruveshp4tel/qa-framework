import { test, expect } from '../../../fixtures/saucedemo.fixture';
import { products } from '../../../test-data/saucedemo/products';

test.use({ role: 'standard' });

test.describe('Cart', () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.goto();
  });

  test('every test starts with an empty cart', async ({ inventoryPage }) => {
    // Guards the fixture: a saved session must never carry items between tests.
    await expect(inventoryPage.header.cartBadge).toBeHidden();
  });

  test(
    'adding an item updates the badge and button',
    { tag: '@smoke' },
    async ({ inventoryPage }) => {
      await inventoryPage.addToCart(products.backpack.name);

      await expect(inventoryPage.header.cartBadge).toHaveText('1');
      await expect(inventoryPage.removeButton(products.backpack.name)).toBeVisible();
    },
  );

  test('cart lists exactly the items added', async ({ inventoryPage, cartPage }) => {
    await inventoryPage.addToCart(products.backpack.name, products.onesie.name);
    await expect(inventoryPage.header.cartBadge).toHaveText('2');

    await inventoryPage.header.openCart();

    await expect(cartPage.title).toHaveText('Your Cart');
    await expect(cartPage.itemNames).toHaveText([products.backpack.name, products.onesie.name]);
  });

  test('removing an item from the cart page updates the cart', async ({
    inventoryPage,
    cartPage,
  }) => {
    await inventoryPage.addToCart(products.backpack.name, products.bikeLight.name);
    await inventoryPage.header.openCart();

    await cartPage.remove(products.backpack.name);

    await expect(cartPage.itemNames).toHaveText([products.bikeLight.name]);
    await expect(cartPage.header.cartBadge).toHaveText('1');
  });

  test('removing the last item hides the badge', async ({ inventoryPage }) => {
    await inventoryPage.addToCart(products.bikeLight.name);
    await expect(inventoryPage.header.cartBadge).toHaveText('1');

    await inventoryPage.removeButton(products.bikeLight.name).click();

    await expect(inventoryPage.header.cartBadge).toBeHidden();
    await expect(inventoryPage.addToCartButton(products.bikeLight.name)).toBeVisible();
  });

  test('cart survives a page reload', async ({ page, inventoryPage, cartPage }) => {
    await inventoryPage.addToCart(products.fleeceJacket.name);
    await expect(inventoryPage.header.cartBadge).toHaveText('1');

    await page.reload();
    await cartPage.goto();

    await expect(cartPage.itemNames).toHaveText([products.fleeceJacket.name]);
  });
});
