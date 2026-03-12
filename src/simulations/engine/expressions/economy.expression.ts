/**
 * Economia_m = ACR_m - ACL_m.
 * Economia_cliente,m = d * ACR_m (economia monetária do cliente com desconto).
 * @see docs/calcs/01-formulas-calculo-final.md §5, §6
 */

export function computeEconomy(acr: number[], acl: number[]): number[] {
  const N = acr.length;
  const out = new Array<number>(N);
  for (let m = 0; m < N; m++) out[m] = acr[m] - acl[m];
  return out;
}

/**
 * Desconto percentual aplicado (d * 100) para exibição. Constante por mês.
 */
export function discountPercentForDisplay(discountPct: number): number {
  return discountPct * 100;
}
