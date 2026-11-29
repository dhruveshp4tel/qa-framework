import { test, expect } from '../../../fixtures/saucedemo.fixture';
import { products } from '../../../test-data/saucedemo/products';

/**
 * problem_user has deliberate bugs. Each one was reproduced by hand on the live site
 * (compared against standard_user) before being written down here.
 *
 * test.fail() = "this test is EXPECTED to fail". The run stays green while the bug exists,
 * and goes red the day the bug is fixed, telling us to turn it into a normal test.
 */
test.use({ role: 'problem' });

test.describe('problem_user known bugs', { tag: ['@regression', '@problem_user'] }, () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.goto();
    await expect(inventoryPage.items).toHaveCount(6);
  });

  test.fail(
    'BUG: every product shows the same image',
    {
      annotation: {
        type: 'bug',
        description: 'All 6 cards use the same broken image (sl-404.jpg)',
      },
    },
    async ({ inventoryPage }) => {
      await expect(inventoryPage.itemImages.first()).not.toHaveAttribute('src', /sl-404/);
    },
  );

  test.fail(
    'BUG: sorting has no effect',
    {
      annotation: {
        type: 'bug',
        description: 'Choosing Name (Z to A) leaves the list in A-Z order',
      },
    },
    async ({ inventoryPage }) => {
      await inventoryPage.sortBy('za');

      await expect(inventoryPage.itemNames.first()).toHaveText(products.redTShirt.name);
    },
  );

  test.fail(
    'BUG: some products cannot be added to the cart',
    {
      annotation: {
        type: 'bug',
        description: 'Add to cart does nothing for Bolt T-Shirt, Fleece Jacket and the red T-Shirt',
      },
    },
    async ({ inventoryPage }) => {
      await inventoryPage.addToCart(products.boltTShirt.name);

      await expect(inventoryPage.header.cartBadge).toHaveText('1');
    },
  );

  test.fail(
    'BUG: product link opens a different product',
    {
      annotation: {
        type: 'bug',
        description: 'Clicking Sauce Labs Backpack opens Sauce Labs Fleece Jacket',
      },
    },
    async ({ inventoryPage, productPage }) => {
      await inventoryPage.openProduct(products.backpack.name);

      await expect(productPage.name).toHaveText(products.backpack.name);
    },
  );

  test.fail(
    'BUG: last name field cannot be filled at checkout',
    {
      annotation: {
        type: 'bug',
        description: 'Typing into Last Name changes First Name instead; checkout is blocked',
      },
    },
    async ({ page, inventoryPage, cartPage, checkoutInfoPage }) => {
      await inventoryPage.addToCart(products.backpack.name);
      await inventoryPage.header.openCart();
      await cartPage.checkout();

      await checkoutInfoPage.submit({ firstName: 'Asha', lastName: 'Rao', postalCode: '560001' });

      await expect(page).toHaveURL(/\/checkout-step-two\.html$/);
    },
  );
});
