/** 2999 -> "$29.99" */
export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Sum of item prices plus tax, all in whole cents. */
export function orderTotals(
  priceCents: readonly number[],
  taxRate: number,
): { itemTotal: number; tax: number; total: number } {
  const itemTotal = priceCents.reduce((sum, cents) => sum + cents, 0);
  const tax = Math.round(itemTotal * taxRate);
  return { itemTotal, tax, total: itemTotal + tax };
}
