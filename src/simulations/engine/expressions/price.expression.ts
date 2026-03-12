/**
 * Preço médio da energia ao cliente.
 * Fórmula oficial (docs/calcs/01-formulas-calculo-final.md §7, docs/calcs/03-formulas-explicacao-ceo.md §6):
 *
 *   Preco_m = Receita_m / C_loss_m
 *
 * onde Receita_m é o ticket pago pelo cliente no mês m e C_loss_m é o consumo com perdas.
 * Neste engine, modelamos Receita_m como ACR_m * (1 - d), isto é,
 * aplicando o desconto comercial d sobre o custo atual para aproximar o ticket mensal.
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
