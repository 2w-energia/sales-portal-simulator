/**
 * ACR_m = custo no mercado cativo (mês m).
 * ACR_m = (dp_m*TUSD_p + dfp_m*TUSD_fp) + (cp_m*TE_p + cfp_m*TE_fp)
 *         + (cp_m*Encargos_p + cfp_m*Encargos_fp) + GenCost_m
 * @see docs/calcs/formulas_final.md §4
 */

import type { EngineContext } from '../types/engine-context.types';

export function computeAcr(
  cp: number[],
  cfp: number[],
  dp: number[],
  dfp: number[],
  ctx: EngineContext,
): number[] {
  const N = cp.length;
  const out = new Array<number>(N);
  const { tusdP, tusdFp, teP, teFp, encargosP, encargosFp, genCost } = ctx;
  for (let m = 0; m < N; m++) {
    const demandPart = dp[m] * tusdP + dfp[m] * tusdFp;
    const energyPart = cp[m] * teP + cfp[m] * teFp;
    const encargosPart = cp[m] * encargosP + cfp[m] * encargosFp;
    out[m] = demandPart + energyPart + encargosPart + genCost;
  }
  return out;
}
