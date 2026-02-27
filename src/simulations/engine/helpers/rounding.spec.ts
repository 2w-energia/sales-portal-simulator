import { roundToFixed, roundToFixedOrNull } from './rounding';

describe('rounding', () => {
  describe('roundToFixed', () => {
    it('rounds to 2 decimals by default', () => {
      expect(roundToFixed(10.123)).toBe('10.12');
      expect(roundToFixed(10.126)).toBe('10.13');
      expect(roundToFixed(0)).toBe('0.00');
      expect(roundToFixed(100.5)).toBe('100.50');
    });

    it('accepts custom decimals', () => {
      expect(roundToFixed(10.12345, 3)).toBe('10.123');
      expect(roundToFixed(10.1, 0)).toBe('10');
    });

    it('returns "0.00" for non-finite values', () => {
      expect(roundToFixed(Number.NaN)).toBe('0.00');
      expect(roundToFixed(Number.POSITIVE_INFINITY)).toBe('0.00');
      expect(roundToFixed(Number.NEGATIVE_INFINITY)).toBe('0.00');
    });
  });

  describe('roundToFixedOrNull', () => {
    it('rounds finite numbers to string', () => {
      expect(roundToFixedOrNull(5.678)).toBe('5.68');
      expect(roundToFixedOrNull(0)).toBe('0.00');
    });

    it('returns null for null or undefined', () => {
      expect(roundToFixedOrNull(null)).toBeNull();
      expect(roundToFixedOrNull(undefined)).toBeNull();
    });

    it('returns null for NaN or Infinity', () => {
      expect(roundToFixedOrNull(Number.NaN)).toBeNull();
      expect(roundToFixedOrNull(Number.POSITIVE_INFINITY)).toBeNull();
    });

    it('accepts custom decimals', () => {
      // Use a value that avoids binary floating ambiguity around half-way rounding.
      expect(roundToFixedOrNull(1.23456, 3)).toBe('1.235');
    });
  });
});
