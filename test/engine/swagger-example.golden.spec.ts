import { EngineService } from '../../src/simulations/engine/engine.service';
import { readTextFixture } from '../utils/readFixture';

type SwaggerExample = {
  productId: string;
  optionCd: string;
  energyType?: string;
  horizonMonths: number;
  ttlDays?: number;
  includeMatrix?: boolean;
  simulationConfigs?: Array<{ configCd: string; configValue: string }>;
  consumerUnits: Array<{
    ucId: string;
    state: string;
    categoryCd: string;
    cp: number[];
    cfp: number[];
    dp: number | number[];
    dfp: number | number[];
  }>;
};

function assertFiniteDecimalString(v: unknown): void {
  expect(typeof v).toBe('string');
  const n = parseFloat(v as string);
  expect(Number.isFinite(n)).toBe(true);
  expect((v as string).includes('NaN')).toBe(false);
  expect((v as string).includes('Infinity')).toBe(false);
}

describe('Golden test - swagger example fixture', () => {
  it('runs EngineService with swagger example and enforces invariants', () => {
    const service = new EngineService();

    const fxRaw = readTextFixture('engine/swagger-example.json');

    // docs/swagger-example.json is a curl + JSON snippet; extract the JSON payload.
    const jsonStart = fxRaw.indexOf("-d '{");
    expect(jsonStart).toBeGreaterThanOrEqual(0);
    const payloadStart = fxRaw.indexOf('{', jsonStart);
    const payloadEnd = fxRaw.lastIndexOf("}'");
    expect(payloadStart).toBeGreaterThanOrEqual(0);
    expect(payloadEnd).toBeGreaterThan(payloadStart);

    const payloadStr = fxRaw.slice(payloadStart, payloadEnd + 1);
    const payload = JSON.parse(payloadStr) as SwaggerExample;

    const out = service.run({
      horizonMonths: payload.horizonMonths,
      productId: payload.productId,
      optionCd: payload.optionCd,
      energyType: payload.energyType,
      includeMatrix: payload.includeMatrix,
      simulationConfigs: payload.simulationConfigs,
      consumerUnits: payload.consumerUnits,
    });

    expect(out.results.length).toBe(payload.consumerUnits.length);

    for (const uc of out.results) {
      expect(Array.isArray(uc.months)).toBe(true);
      expect(uc.months.length).toBe(payload.horizonMonths);

      // sample a few months (0, mid, last) to keep runtime stable
      const idxs = [0, Math.floor(payload.horizonMonths / 2), payload.horizonMonths - 1];
      for (const i of idxs) {
        const m = uc.months[i];
        expect(m.monthIndex).toBe(i);

        assertFiniteDecimalString(m.acr);
        assertFiniteDecimalString(m.acl);

        if (m.price != null) assertFiniteDecimalString(m.price);
        if (m.discountPercent != null) assertFiniteDecimalString(m.discountPercent);
        if (m.economyValue != null) assertFiniteDecimalString(m.economyValue);

        const acr = parseFloat(m.acr);
        const acl = parseFloat(m.acl);
        const eco = parseFloat(m.economyValue ?? '0');

        // Invariant: economy ≈ acr - acl (allow rounding drift at 2 decimals)
        expect(eco).toBeCloseTo(acr - acl, 1);

        const total = parseFloat(m.commissions.commissionTotal ?? '0');
        const partner = parseFloat(m.commissions.commissionPartner ?? '0');
        const closer = parseFloat(m.commissions.commissionCloser ?? '0');
        expect(partner + closer).toBeCloseTo(total, 1);
      }
    }

    if (payload.includeMatrix === true) {
      expect(out.matrix).toBeDefined();
    } else {
      expect(out.matrix).toBeUndefined();
    }
  });
});
