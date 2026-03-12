/**
 * Preço médio da energia ao cliente.
 * No modelo simplificado do documento:
 *   Preco_m = Receita_m / C_loss_m
 * onde Receita_m é o ticket pago pelo cliente no mês m.
 * Neste engine, consideramos Receita_m = ACR_m * (1 - d),
 * alinhando-se ao desconto comercial d aplicado sobre o custo atual.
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
  const { discountPct } = ctx;
  const oneMinusD = 1 - discountPct;
  for (let m = 0; m < N; m++) {
    const receita = acr[m] * oneMinusD;
    const denom = cLoss[m];
    out[m] = denom > 0 ? receita / denom : 0;
  }
  return out;
}
