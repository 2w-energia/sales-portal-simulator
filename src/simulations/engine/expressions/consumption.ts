/**
 * Consumo: C_m = cp_m + cfp_m, C_loss_m = C_m * (1 + lossFactor).
 * @see docs/calcs/formulas_final.md §3.1
 */

/**
 * Total consumption per month: C_m = cp_m + cfp_m.
 */
export function consumptionTotal(cp: number[], cfp: number[]): number[] {
  const N = cp.length;
  const out = new Array<number>(N);
  for (let m = 0; m < N; m++) out[m] = cp[m] + cfp[m];
  return out;
}

/**
 * Consumption with loss factor: C_loss_m = C_m * (1 + lossFactor).
 */
export function consumptionWithLoss(C: number[], lossFactor: number): number[] {
  const factor = 1 + lossFactor;
  const N = C.length;
  const out = new Array<number>(N);
  for (let m = 0; m < N; m++) out[m] = C[m] * factor;
  return out;
}
