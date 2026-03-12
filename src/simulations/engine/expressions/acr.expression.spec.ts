import { computeAcr } from './acr.expression';
import type { EngineContext } from '../types/engine-context.types';

const baseContext: EngineContext = {
  discountPct: 0,
  lossFactor: 0,
  icms: 0,
  cofins: 0,
  incentivo: 0,
  tusdP: 10,
  tusdFp: 8,
  teP: 0.5,
  teFp: 0.4,
  tusdEncP: 10,
  tusdEncFp: 8,
  pEncargos: 0,
  pMercado: 0,
  genCost: 100,
  outrosM: 0,
  discountRate: 0,
};

describe('computeAcr', () => {
  it('computes ACR = demand (dp*TUSD_p + dfp*TUSD_fp) + energy (cp*TE_p + cfp*TE_fp) + GenCost_m (sem encargos regulatórios)', () => {
    const cp = [100, 200];
    const cfp = [50, 80];
    const dp = [20, 20];
    const dfp = [15, 15];
    const result = computeAcr(cp, cfp, dp, dfp, baseContext);
    expect(result).toHaveLength(2);
    // m=0: demand 20*10+15*8=200+120=320, energy 100*0.5+50*0.4=50+20=70, genCost 100 => 490
    expect(result[0]).toBeCloseTo(490, 10);
    // m=1: demand 320, energy 200*0.5+80*0.4=100+32=132, genCost 100 => 552
    expect(result[1]).toBeCloseTo(552, 10);
  });

  it('does not include encargos regulatórios even if context has pEncargos/pMercado (ficam no ACL)', () => {
    const ctx: EngineContext = { ...baseContext, pEncargos: 10, pMercado: 300 };
    const cp = [100];
    const cfp = [50];
    const dp = [0];
    const dfp = [0];
    const result = computeAcr(cp, cfp, dp, dfp, ctx);
    // energy: 100*0.5 + 50*0.4 = 70; genCost: 100 => 170 (sem encargos)
    expect(result[0]).toBeCloseTo(170, 10);
  });
});
