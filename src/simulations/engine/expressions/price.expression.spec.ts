import { computePrice } from './price.expression';
import type { EngineContext } from '../types/engine-context.types';

const baseContext: EngineContext = {
  discountPct: 0.1,
  lossFactor: 0,
  icms: 0.18,
  cofins: 0,
  incentivo: 0,
  tusdP: 0,
  tusdFp: 0,
  teP: 0,
  teFp: 0,
  tusdEncP: 0,
  tusdEncFp: 0,
  encargosP: 0,
  encargosFp: 0,
  genCost: 0,
  outrosM: 10,
  discountRate: 0,
};

describe('computePrice', () => {
  it('computes price = ((ACR*(1-d) - ACL - Outros) / C_loss) * (1-ICMS)', () => {
    const acr = [1000];
    const acl = [700];
    const cLoss = [100];
    const result = computePrice(acr, acl, cLoss, baseContext);
    const num = 1000 * 0.9 - 700 - 10;
    const expected = (num / 100) * 0.82;
    expect(result[0]).toBeCloseTo(expected, 10);
  });

  it('returns 0 when cLoss is 0 to avoid division by zero', () => {
    const acr = [100];
    const acl = [50];
    const cLoss = [0];
    const result = computePrice(acr, acl, cLoss, baseContext);
    expect(result[0]).toBe(0);
  });
});
