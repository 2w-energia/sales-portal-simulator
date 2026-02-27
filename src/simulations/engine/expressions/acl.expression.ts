/**
 * ACL_m = custo no mercado livre (mês m).
 * EXP_m, divisor, ACL_base,m, Sub_PIS,m, Sub_ICMS,m, ACL_m.
 * @see docs/calcs/formulas_final.md §5
 */

import type { EngineContext } from '../types/engine-context.types';

export function computeAcl(
  cp: number[],
  cfp: number[],
  dp: number[],
  dfp: number[],
  ctx: EngineContext,
): number[] {
  const N = cp.length;
  const out = new Array<number>(N);
  const { icms, cofins, incentivo, tusdP, tusdFp, tusdEncP, tusdEncFp } = ctx;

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

    out[m] = aclBase + subPis + subIcms;
  }
  return out;
}
