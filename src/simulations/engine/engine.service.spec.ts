import { EngineService } from './engine.service';
import { ExpressionEnum } from './types/expression.enum';

describe('EngineService', () => {
  let service: EngineService;

  beforeEach(() => {
    service = new EngineService();
  });

  describe('getVersion', () => {
    it('returns engine version string', () => {
      expect(service.getVersion()).toBe('1.0.0');
    });
  });

  describe('run', () => {
    const minimalInput = {
      horizonMonths: 2,
      productId: 'p1',
      optionCd: 'opt1',
      consumerUnits: [
        {
          ucId: 'uc-1',
          state: 'SP',
          categoryCd: 'RES',
          cp: [100, 120],
          cfp: [200, 220],
          dp: 10,
          dfp: 8,
        },
      ],
    };

    it('returns one result per consumer unit', () => {
      const out = service.run(minimalInput);
      expect(out.results).toHaveLength(1);
      expect(out.results[0].ucId).toBe('uc-1');
      expect(out.results[0].months).toHaveLength(2);
    });

    it('each month has required fields (acr, acl, price, discountPercent, economyValue, commissions)', () => {
      const out = service.run(minimalInput);
      const month = out.results[0].months[0];
      expect(month).toMatchObject({
        monthIndex: 0,
        acr: expect.any(String),
        acl: expect.any(String),
      });
      expect(month.commissions).toMatchObject({
        commissionTotal: expect.anything(),
        commissionPartner: expect.anything(),
        commissionCloser: expect.anything(),
      });
      expect(month.price).toBeDefined();
      expect(month.discountPercent).toBeDefined();
      expect(month.economyValue).toBeDefined();
    });

    it('does not include matrix when includeMatrix is false', () => {
      const out = service.run({ ...minimalInput, includeMatrix: false });
      expect(out.matrix).toBeUndefined();
    });

    it('does not include matrix when includeMatrix is undefined', () => {
      const out = service.run(minimalInput);
      expect(out.matrix).toBeUndefined();
    });

    it('includes matrix when includeMatrix is true', () => {
      const out = service.run({ ...minimalInput, includeMatrix: true });
      expect(out.matrix).toBeDefined();
      expect(out.matrix![ExpressionEnum.ACR]).toBeDefined();
      expect(out.matrix![ExpressionEnum.ACL]).toBeDefined();
      expect(out.matrix![ExpressionEnum.ECONOMY]).toBeDefined();
      expect(out.matrix![ExpressionEnum.PRICE]).toBeDefined();
      expect(out.matrix![ExpressionEnum.COMMISSION_TOTAL]).toBeDefined();
      expect(Object.keys(out.matrix![ExpressionEnum.ACR]!)).toHaveLength(2);
    });

    it('returns multiple UCs with correct ucIds', () => {
      const input = {
        ...minimalInput,
        consumerUnits: [
          { ...minimalInput.consumerUnits[0], ucId: 'uc-a' },
          {
            ucId: 'uc-b',
            state: 'MG',
            categoryCd: 'COM',
            cp: [50, 60],
            cfp: [80, 90],
            dp: 5,
            dfp: 4,
          },
        ],
      };
      const out = service.run(input);
      expect(out.results).toHaveLength(2);
      expect(out.results[0].ucId).toBe('uc-a');
      expect(out.results[1].ucId).toBe('uc-b');
      expect(out.results[0].months).toHaveLength(2);
      expect(out.results[1].months).toHaveLength(2);
    });

    it('uses simulationConfigs to build context (e.g. DISCOUNT_PCT affects discountPercent)', () => {
      const withDiscount = {
        ...minimalInput,
        simulationConfigs: [
          { configCd: 'DISCOUNT_PCT', configValue: '0.08' },
          { configCd: 'TUSD_P', configValue: '50' },
          { configCd: 'TUSD_FP', configValue: '40' },
          { configCd: 'TE_P', configValue: '0.5' },
          { configCd: 'TE_FP', configValue: '0.4' },
        ],
      };
      const out = service.run(withDiscount);
      expect(out.results[0].months[0].discountPercent).toBe('8.00');
    });

    it('expands scalar dp/dfp to array', () => {
      const out = service.run(minimalInput);
      expect(out.results[0].months).toHaveLength(2);
      expect(out.results[0].months[0].acr).toBeDefined();
      expect(out.results[0].months[1].acr).toBeDefined();
    });

    it('satisfies cross-field invariants per month (economy=acr-acl, commissions split)', () => {
      const input = {
        ...minimalInput,
        includeMatrix: true,
        simulationConfigs: [
          { configCd: 'DISCOUNT_PCT', configValue: '0.08' },
          { configCd: 'LOSS_FACTOR', configValue: '0.05' },
          { configCd: 'ICMS', configValue: '0.18' },
          { configCd: 'COFINS', configValue: '0.076' },
          { configCd: 'incentivo', configValue: '0.1' },
          { configCd: 'TUSD_P', configValue: '50' },
          { configCd: 'TUSD_FP', configValue: '40' },
          { configCd: 'TUSD_ENC_P', configValue: '50' },
          { configCd: 'TUSD_ENC_FP', configValue: '40' },
          { configCd: 'TE_P', configValue: '0.5' },
          { configCd: 'TE_FP', configValue: '0.4' },
          { configCd: 'ENCARGOS_P', configValue: '0.1' },
          { configCd: 'ENCARGOS_FP', configValue: '0.08' },
          { configCd: 'GEN_COST', configValue: '100' },
          { configCd: 'OUTROS_M', configValue: '10' },
        ],
      };

      const out = service.run(input);
      const months = out.results[0].months;
      for (const m of months) {
        const acr = parseFloat(m.acr);
        const acl = parseFloat(m.acl);
        const eco = m.economyValue == null ? NaN : parseFloat(m.economyValue);
        const total = m.commissions.commissionTotal == null ? NaN : parseFloat(m.commissions.commissionTotal);
        const partner = m.commissions.commissionPartner == null ? NaN : parseFloat(m.commissions.commissionPartner);
        const closer = m.commissions.commissionCloser == null ? NaN : parseFloat(m.commissions.commissionCloser);

        expect(Number.isFinite(acr)).toBe(true);
        expect(Number.isFinite(acl)).toBe(true);
        expect(Number.isFinite(eco)).toBe(true);

        // Allow tiny rounding drift: engine rounds each field independently to 2 decimals.
        expect(eco).toBeCloseTo(acr - acl, 1);
        expect(partner + closer).toBeCloseTo(total, 1);

        // discountPercent is d*100 formatted to 2 decimals
        expect(m.discountPercent).toBe('8.00');
      }
    });

    it('clamps commission to 0 when economy is negative', () => {
      const input = {
        ...minimalInput,
        simulationConfigs: [
          // Make ACL dominate ACR: keep TE/encargos/genCost at 0, push TUSD_ENC_FP high so ACL grows via cp/cfp terms.
          { configCd: 'ICMS', configValue: '0.18' },
          { configCd: 'COFINS', configValue: '0.076' },
          { configCd: 'incentivo', configValue: '0.0' },
          { configCd: 'TUSD_P', configValue: '1' },
          { configCd: 'TUSD_FP', configValue: '1' },
          { configCd: 'TUSD_ENC_P', configValue: '1' },
          { configCd: 'TUSD_ENC_FP', configValue: '100' },
          { configCd: 'TE_P', configValue: '0' },
          { configCd: 'TE_FP', configValue: '0' },
          { configCd: 'ENCARGOS_P', configValue: '0' },
          { configCd: 'ENCARGOS_FP', configValue: '0' },
          { configCd: 'GEN_COST', configValue: '0' },
        ],
      };

      const out = service.run(input);
      const month0 = out.results[0].months[0];
      const eco = parseFloat(month0.economyValue ?? '0');
      expect(eco).toBeLessThan(0);
      expect(month0.commissions.commissionTotal).toBe('0.00');
      expect(month0.commissions.commissionPartner).toBe('0.00');
      expect(month0.commissions.commissionCloser).toBe('0.00');
    });
  });
});
