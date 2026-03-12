/**
 * ACL_m = custo no mercado livre (mês m).
 * Fórmula oficial (docs/calcs/01-formulas-calculo-final.md §4):
 *
 *   1. EXP_m (custo da rede)
 *   2. Divisor e ACL_base,m
 *   3. Subvenções fiscais (Sub_PIS,m, Sub_ICMS,m)
 *   4. Encargos_m = C_loss_m * P_encargos
 *   5. Energia_m = C_loss_m * P_mercado
 *
 *   ACL_m = ACL_base,m + Sub_PIS,m + Sub_ICMS,m + Encargos_m + Energia_m
 */

import type { EngineContext } from '../types/engine-context.types';

export function computeAcl(
  cp: number[],
  cfp: number[],
  dp: number[],
  dfp: number[],
  cLoss: number[],
  ctx: EngineContext,
): number[] {
  const N = cp.length;
  const out = new Array<number>(N);
  const { icms, cofins, incentivo, tusdP, tusdFp, tusdEncP, tusdEncFp, pEncargos, pMercado } = ctx;

  // Divisor = (1 - ICMS) - COFINS * (1 - ICMS)
  const oneMinusIcms = 1 - icms;
  const divisor = oneMinusIcms - cofins * oneMinusIcms;
  const safeDivisor = divisor !== 0 ? divisor : 1;

  for (let m = 0; m < N; m++) {
    const dpTusd = dp[m] * tusdP + dfp[m] * tusdFp;
    // EXP_m = (TUSD_EncP - TUSD_EncFP)*cp*(1-incentivo) + cp*TUSD_EncFP + cfp*TUSD_EncFP + (dp*TUSD_p + dfp*TUSD_fp)*(1-incentivo)
    const exp =
      (tusdEncP - tusdEncFp) * cp[m] * (1 - incentivo) +
      cp[m] * tusdEncFp +
      cfp[m] * tusdEncFp +
      dpTusd * (1 - incentivo);
    const aclBase = exp / safeDivisor;

    // Sub_PIS: ((TUSD_p*dp + TUSD_fp*dfp)*incentivo)/(1-COFINS) * COFINS
    const denomPis = 1 - cofins;
    const subPis = denomPis !== 0 ? (dpTusd * incentivo) / denomPis * cofins : 0;
    // Sub_ICMS: ((TUSD_p*dp + TUSD_fp*dfp)*incentivo)/(1-ICMS-COFINS*(1-ICMS)) * ICMS
    const denomIcms = 1 - icms - cofins * oneMinusIcms;
    const subIcms = denomIcms !== 0 ? (dpTusd * incentivo) / denomIcms * icms : 0;

    const cLossM = cLoss[m] ?? 0;
    const encargosM = cLossM * pEncargos;
    const energiaM = cLossM * pMercado;

    out[m] = aclBase + subPis + subIcms + encargosM + energiaM;
  }
  return out;
}
