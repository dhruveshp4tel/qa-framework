import { test, expect } from '../../../fixtures/saucedemo.fixture';
import type { SortOption } from '../../../pages/saucedemo/InventoryPage';
import { allProducts, products } from '../../../test-data/saucedemo/products';
import { formatCents } from '../../../utils/money';

test.use({ role: 'standard' });

test.describe('Inventory', () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.goto();
  });

  test(
    'lists the full catalogue with correct prices',
    { tag: '@smoke' },
    async ({ inventoryPage }) => {
      // Default sort is name A-Z.
      const expected = [...allProducts].sort((a, b) => a.name.localeCompare(b.name));

      await expect(inventoryPage.itemNames).toHaveText(expected.map((p) => p.name));
      await expect(inventoryPage.itemPrices).toHaveText(
        expected.map((p) => formatCents(p.priceCents)),
      );
    },
  );

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  const sortCases: {
    option: SortOption;
    label: string;
    column: 'itemNames' | 'itemPrices';
    expected: string[];
  }[] = [
    {
      option: 'az',
      label: 'name A to Z',
      column: 'itemNames',
      expected: [...allProducts].sort(byName).map((p) => p.name),
    },
    {
      option: 'za',
      label: 'name Z to A',
      column: 'itemNames',
      expected: [...allProducts]
        .sort(byName)
        .reverse()
        .map((p) => p.name),
    },
    {
      // Two products share $15.99, so only the price order is checked, not the names.
      option: 'lohi',
      label: 'price low to high',
      column: 'itemPrices',
      expected: [...allProducts]
        .sort((a, b) => a.priceCents - b.priceCents)
        .map((p) => formatCents(p.priceCents)),
    },
    {
      option: 'hilo',
      label: 'price high to low',
      column: 'itemPrices',
      expected: [...allProducts]
        .sort((a, b) => b.priceCents - a.priceCents)
        .map((p) => formatCents(p.priceCents)),
    },
  ];

  for (const { option, label, column, expected } of sortCases) {
    test(`sorts by ${label}`, async ({ inventoryPage }) => {
      await inventoryPage.sortBy(option);

      await expect(inventoryPage[column]).toHaveText(expected);
    });
  }

  test('opens the product that was clicked', async ({ page, inventoryPage, productPage }) => {
    await inventoryPage.openProduct(products.fleeceJacket.name);

    await expect(page).toHaveURL(/\/inventory-item\.html\?id=\d+$/);
    await expect(productPage.name).toHaveText(products.fleeceJacket.name);
    await expect(productPage.price).toHaveText(formatCents(products.fleeceJacket.priceCents));
  });
});
