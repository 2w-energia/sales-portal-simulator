import { consumptionTotal, consumptionWithLoss } from './consumption';

describe('consumption', () => {
  describe('consumptionTotal', () => {
    it('sums cp and cfp per month', () => {
      const cp = [10, 20, 30];
      const cfp = [5, 15, 25];
      expect(consumptionTotal(cp, cfp)).toEqual([15, 35, 55]);
    });

    it('returns empty array when inputs are empty', () => {
      expect(consumptionTotal([], [])).toEqual([]);
    });
  });

  describe('consumptionWithLoss', () => {
    it('multiplies C by (1 + lossFactor)', () => {
      const C = [100, 200];
      expect(consumptionWithLoss(C, 0)).toEqual([100, 200]);

      const r005 = consumptionWithLoss(C, 0.05);
      expect(r005[0]).toBeCloseTo(105, 10);
      expect(r005[1]).toBeCloseTo(210, 10);

      const r01 = consumptionWithLoss(C, 0.1);
      expect(r01[0]).toBeCloseTo(110, 10);
      expect(r01[1]).toBeCloseTo(220, 10);
    });

    it('handles zero loss factor', () => {
      expect(consumptionWithLoss([50], 0)).toEqual([50]);
    });
  });
});
