import type { Locator, Page } from '@playwright/test';

/** A single product's detail page (/inventory-item.html?id=N). */
export class ProductPage {
  /**
   * The detail page reuses the list's test IDs (inventory-container > inventory-item > ...).
   * Right after a click the URL changes before the list is removed, so an unscoped
   * `inventory-item-name` briefly matches all 6 list items and fails strict mode at once
   * (seen as a flaky failure in CI). Scoping to the container WITHOUT a product list means
   * these locators match nothing until the detail view exists, so assertions simply retry.
   */
  readonly root: Locator;
  readonly name: Locator;
  readonly price: Locator;
  readonly backButton: Locator;

  constructor(page: Page) {
    this.root = page
      .getByTestId('inventory-container')
      .filter({ hasNot: page.getByTestId('inventory-list') });
    this.name = this.root.getByTestId('inventory-item-name');
    this.price = this.root.getByTestId('inventory-item-price');
    this.backButton = page.getByRole('button', { name: 'Back to products' });
  }
}
