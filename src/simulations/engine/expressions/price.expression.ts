/**
 * Preço no mercado livre (simplificado: preço fixo).
 * Preco_m = ((ACR_m*(1-d) - ACL_m - Outros_m) / C_loss_m) * (1-ICMS)
 * @see docs/calcs/formulas_final.md §8.3
 */

import type { EngineContext } from '../types/engine-context.types';

export function computePrice(
  acr: number[],
  acl: number[],
  cLoss: number[],
  ctx: EngineContext,
): number[] {
  const N = acr.length;
  const out = new Array<number>(N);
  const { discountPct, outrosM, icms } = ctx;
  const oneMinusD = 1 - discountPct;
  const oneMinusIcms = 1 - icms;
  for (let m = 0; m < N; m++) {
    const num = acr[m] * oneMinusD - acl[m] - outrosM;
    const denom = cLoss[m];
    out[m] = denom > 0 ? (num / denom) * oneMinusIcms : 0;
  }
  return out;
}
