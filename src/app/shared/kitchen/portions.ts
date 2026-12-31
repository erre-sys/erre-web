/**
 * Whole portions in a quantity, and what is left, both in the stock unit. Counted in thousandths,
 * like the API (3 decimals), so 4 kg in portions of 0.3 kg are 13 and 0.1 left, not 0.0999…
 */
export function portionsOf(
  quantity: number,
  portion: number,
  unit: string,
): { pax: number; leftover: string } {
  const amount = Math.round(quantity * 1000);
  const size = Math.round(portion * 1000);
  const pax = Math.floor(amount / size);
  return { pax, leftover: `${(amount - pax * size) / 1000} ${unit}` };
}
