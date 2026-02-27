import { computeAcl } from './acl.expression';
import type { EngineContext } from '../types/engine-context.types';
import { readJsonFixture } from '../../../../test/utils/readFixture';

const baseContext: EngineContext = {
  discountPct: 0,
  lossFactor: 0,
  icms: 0.18,
  cofins: 0.076,
  incentivo: 0.1,
  tusdP: 50,
  tusdFp: 40,
  teP: 0,
  teFp: 0,
  tusdEncP: 50,
  tusdEncFp: 40,
  encargosP: 0,
  encargosFp: 0,
  genCost: 0,
  outrosM: 0,
  discountRate: 0,
};

describe('computeAcl', () => {
  it('computes deterministic values (case 1: taxes > 0, incentivo = 0)', () => {
    const fx = readJsonFixture<{
      ctx: Pick<
        EngineContext,
        'icms' | 'cofins' | 'incentivo' | 'tusdP' | 'tusdFp' | 'tusdEncP' | 'tusdEncFp'
      >;
      cp: number[];
      cfp: number[];
      dp: number[];
      dfp: number[];
      expectedAcl: number[];
    }>('engine/acl-case-1.json');

    const ctx: EngineContext = {
      ...baseContext,
      ...fx.ctx,
    };
    const result = computeAcl(fx.cp, fx.cfp, fx.dp, fx.dfp, ctx);
    expect(result).toHaveLength(fx.expectedAcl.length);
    for (let i = 0; i < fx.expectedAcl.length; i++) {
      expect(result[i]).toBeCloseTo(fx.expectedAcl[i], 10);
    }
  });

  it('computes deterministic values (case 2: taxes > 0, incentivo > 0)', () => {
    const fx = readJsonFixture<{
      ctx: Pick<
        EngineContext,
        'icms' | 'cofins' | 'incentivo' | 'tusdP' | 'tusdFp' | 'tusdEncP' | 'tusdEncFp'
      >;
      cp: number[];
      cfp: number[];
      dp: number[];
      dfp: number[];
      expectedAcl: number[];
    }>('engine/acl-case-2.json');

    const ctx: EngineContext = {
      ...baseContext,
      ...fx.ctx,
    };
    const result = computeAcl(fx.cp, fx.cfp, fx.dp, fx.dfp, ctx);
    expect(result).toHaveLength(fx.expectedAcl.length);
    for (let i = 0; i < fx.expectedAcl.length; i++) {
      expect(result[i]).toBeCloseTo(fx.expectedAcl[i], 10);
    }
  });

  it('computes deterministic values (case 3: varying cp/cfp/dp/dfp and tarifas)', () => {
    const fx = readJsonFixture<{
      ctx: Pick<
        EngineContext,
        'icms' | 'cofins' | 'incentivo' | 'tusdP' | 'tusdFp' | 'tusdEncP' | 'tusdEncFp'
      >;
      cp: number[];
      cfp: number[];
      dp: number[];
      dfp: number[];
      expectedAcl: number[];
    }>('engine/acl-case-3.json');

    const ctx: EngineContext = {
      ...baseContext,
      ...fx.ctx,
    };
    const result = computeAcl(fx.cp, fx.cfp, fx.dp, fx.dfp, ctx);
    expect(result).toHaveLength(fx.expectedAcl.length);
    for (let i = 0; i < fx.expectedAcl.length; i++) {
      expect(result[i]).toBeCloseTo(fx.expectedAcl[i], 10);
    }
  });

  it('returns array of same length as cp', () => {
    const cp = [1, 2, 3];
    const cfp = [1, 1, 1];
    const dp = [10, 10, 10];
    const dfp = [5, 5, 5];
    const result = computeAcl(cp, cfp, dp, dfp, baseContext);
    expect(result).toHaveLength(3);
  });

  it('computes ACL with zero taxes when icms and cofins are 0', () => {
    const ctx = { ...baseContext, icms: 0, cofins: 0, incentivo: 0 };
    const cp = [100];
    const cfp = [50];
    const dp = [10];
    const dfp = [5];
    const result = computeAcl(cp, cfp, dp, dfp, ctx);
    expect(result[0]).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(result[0])).toBe(true);
  });

  it('does not produce NaN when divisor is safe', () => {
    const result = computeAcl([100], [50], [10], [5], baseContext);
    expect(Number.isNaN(result[0])).toBe(false);
    expect(Number.isFinite(result[0])).toBe(true);
  });
});
