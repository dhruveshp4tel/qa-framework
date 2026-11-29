/**
 * The catalogue as Sauce Demo shows it (checked against the live site).
 * Tests compare the page to this list instead of to values read from the page,
 * so a wrong price or a missing product is caught rather than copied.
 */
export interface Product {
  name: string;
  /** Price in cents, to keep totals exact (no floating-point drift). */
  priceCents: number;
}

export const products = {
  backpack: { name: 'Sauce Labs Backpack', priceCents: 2999 },
  bikeLight: { name: 'Sauce Labs Bike Light', priceCents: 999 },
  boltTShirt: { name: 'Sauce Labs Bolt T-Shirt', priceCents: 1599 },
  fleeceJacket: { name: 'Sauce Labs Fleece Jacket', priceCents: 4999 },
  onesie: { name: 'Sauce Labs Onesie', priceCents: 799 },
  redTShirt: { name: 'Test.allTheThings() T-Shirt (Red)', priceCents: 1599 },
} as const satisfies Record<string, Product>;

export const allProducts: readonly Product[] = Object.values(products);

/** Sauce Demo charges 8% tax, rounded to the nearest cent. */
export const TAX_RATE = 0.08;
