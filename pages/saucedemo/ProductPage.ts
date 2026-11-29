import type { Locator, Page } from '@playwright/test';

/** A single product's detail page (/inventory-item.html?id=N). */
export class ProductPage {
  readonly name: Locator;
  readonly price: Locator;
  readonly backButton: Locator;

  constructor(page: Page) {
    this.name = page.getByTestId('inventory-item-name');
    this.price = page.getByTestId('inventory-item-price');
    this.backButton = page.getByRole('button', { name: 'Back to products' });
  }
}
