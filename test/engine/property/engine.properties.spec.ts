import fc from 'fast-check';
import { EngineService } from '../../../src/simulations/engine/engine.service';

type Uc = {
  ucId: string;
  state: string;
  categoryCd: string;
  cp: number[];
  cfp: number[];
  dp: number;
  dfp: number;
};

describe('property-based: EngineService invariants', () => {
  it('never produces NaN/Infinity and keeps economy≈acr-acl', () => {
    const service = new EngineService();

    const nonNeg = fc.double({ min: 0, max: 10_000, noNaN: true, noDefaultInfinity: true });
    const rate = fc.double({ min: 0, max: 0.3, noNaN: true, noDefaultInfinity: true });

    const ucArb = fc
      .record({
        ucId: fc.string({ minLength: 1, maxLength: 10 }),
        state: fc.constantFrom('SP', 'MG', 'RJ'),
        categoryCd: fc.constantFrom('RES', 'COM'),
        // fixed N via tuple expansion later
        cp: fc.array(nonNeg, { minLength: 1, maxLength: 24 }),
        cfp: fc.array(nonNeg, { minLength: 1, maxLength: 24 }),
        dp: nonNeg,
        dfp: nonNeg,
      })
      .filter((u) => u.cp.length === u.cfp.length);

    fc.assert(
      fc.property(ucArb, rate, rate, rate, (uc0: Uc, icms: number, cofins: number, incentivo: number) => {
        const N = uc0.cp.length;
        const out = service.run({
          horizonMonths: N,
          productId: 'p',
          optionCd: 'o',
          includeMatrix: false,
          simulationConfigs: [
            { configCd: 'DISCOUNT_PCT', configValue: '0.05' },
            { configCd: 'LOSS_FACTOR', configValue: '0.05' },
            { configCd: 'ICMS', configValue: String(icms) },
            { configCd: 'COFINS', configValue: String(cofins) },
            { configCd: 'incentivo', configValue: String(incentivo) },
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
          consumerUnits: [uc0],
        });

        const months = out.results[0].months;
        for (const m of months) {
          const acr = parseFloat(m.acr);
          const acl = parseFloat(m.acl);
          const eco = parseFloat(m.economyValue ?? '0');

          if (!Number.isFinite(acr) || !Number.isFinite(acl) || !Number.isFinite(eco)) return false;
          // economy≈acr-acl (2-decimal rounding drift tolerated)
          if (Math.abs(eco - (acr - acl)) > 0.2) return false;

          const total = parseFloat(m.commissions.commissionTotal ?? '0');
          const partner = parseFloat(m.commissions.commissionPartner ?? '0');
          const closer = parseFloat(m.commissions.commissionCloser ?? '0');
          if (![total, partner, closer].every(Number.isFinite)) return false;
          if (Math.abs((partner + closer) - total) > 0.2) return false;
        }

        return true;
      }),
      { numRuns: 50 },
    );
  });
});
