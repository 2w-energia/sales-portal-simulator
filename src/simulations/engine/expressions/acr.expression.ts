/**
 * ACR_m = custo no mercado cativo (mês m).
 * Fórmula oficial (docs/calcs/01-formulas-calculo-final.md §3):
 *
 *   ACR_m =
 *     (dp_m * TUSD_p)
 *   + (dfp_m * TUSD_fp)
 *   + (cp_m * TE_p)
 *   + (cfp_m * TE_fp)
 *   + GenCost_m
 *
 * Encargos regulatórios (bandeiras, ESS/EER etc.) NÃO entram no ACR.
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
  const { tusdP, tusdFp, teP, teFp, genCost } = ctx;
  for (let m = 0; m < N; m++) {
    const demandPart = dp[m] * tusdP + dfp[m] * tusdFp;
    const energyPart = cp[m] * teP + cfp[m] * teFp;
    out[m] = demandPart + energyPart + genCost;
  }
  return out;
}
