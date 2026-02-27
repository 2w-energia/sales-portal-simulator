import { computeEconomy, discountPercentForDisplay } from './economy.expression';

describe('economy.expression', () => {
  describe('computeEconomy', () => {
    it('returns ACR - ACL per month', () => {
      const acr = [100, 200, 300];
      const acl = [80, 150, 250];
      expect(computeEconomy(acr, acl)).toEqual([20, 50, 50]);
    });

    it('handles negative economy (ACL > ACR)', () => {
      const acr = [100];
      const acl = [120];
      expect(computeEconomy(acr, acl)).toEqual([-20]);
    });
  });

  describe('discountPercentForDisplay', () => {
    it('converts decimal to percent (d * 100)', () => {
      expect(discountPercentForDisplay(0.05)).toBe(5);
      expect(discountPercentForDisplay(0)).toBe(0);
      expect(discountPercentForDisplay(0.18)).toBe(18);
    });
  });
});
