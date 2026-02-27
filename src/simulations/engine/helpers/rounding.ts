/**
 * Rounding for engine output (money and percent).
 * Policy: core uses number; only at output we format to string with fixed decimals.
 * @see docs/ENGINE-PERFORMANCE.md §3 Numeric Policy
 */

const DEFAULT_DECIMALS = 2;

/**
 * Rounds a number to the given decimal places and returns a string.
 * Used for API/persistence output (acr, acl, price, discountPercent, economyValue, commissions).
 */
export function roundToFixed(value: number, decimals: number = DEFAULT_DECIMALS): string {
  if (!Number.isFinite(value)) return '0.00';
  return value.toFixed(decimals);
}

/**
 * Rounds and returns string or null if value is not finite (e.g. not applicable).
 */
export function roundToFixedOrNull(value: number | null | undefined, decimals: number = DEFAULT_DECIMALS): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  return value.toFixed(decimals);
}
