import {
  computeCommissionTotal,
  computeCommissionPartner,
  computeCommissionCloser,
} from './commission.expression';

describe('commission.expression', () => {
  describe('computeCommissionTotal', () => {
    it('returns 10% of economy by default', () => {
      const economy = [100, 200, 50];
      expect(computeCommissionTotal(economy)).toEqual([10, 20, 5]);
    });

    it('accepts custom percent', () => {
      const economy = [100];
      expect(computeCommissionTotal(economy, 0.2)).toEqual([20]);
    });

    it('clamps negative economy to 0', () => {
      const economy = [-10, 0, 50];
      expect(computeCommissionTotal(economy)).toEqual([0, 0, 5]);
    });
  });

  describe('computeCommissionPartner', () => {
    it('returns 60% of total by default', () => {
      const total = [100];
      expect(computeCommissionPartner(total)).toEqual([60]);
    });

    it('accepts custom share', () => {
      const total = [100];
      expect(computeCommissionPartner(total, 0.5)).toEqual([50]);
    });
  });

  describe('computeCommissionCloser', () => {
    it('returns 40% of total by default', () => {
      const total = [100];
      expect(computeCommissionCloser(total)).toEqual([40]);
    });

    it('accepts custom share', () => {
      const total = [100];
      expect(computeCommissionCloser(total, 0.5)).toEqual([50]);
    });
  });
});
