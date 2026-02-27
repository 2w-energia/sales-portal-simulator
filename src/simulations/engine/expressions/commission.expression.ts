/**
 * Comissões: regra simples (percentual sobre economia ou valor fixo por mês).
 * Por enquanto: percentual fixo sobre economyValue (ex.: 10%).
 * Valores em string são produzidos no engine ao montar MonthResult.
 * @see CONTRACT: commissionTotal, commissionPartner, commissionCloser
 */

const DEFAULT_COMMISSION_PCT = 0.1; // 10% da economia

/**
 * commissionTotal[m] = economy[m] * commissionPct (ex.: 10%).
 * commissionPartner e commissionCloser: divisão 60%/40% do total (exemplo).
 */
export function computeCommissionTotal(economy: number[], commissionPct: number = DEFAULT_COMMISSION_PCT): number[] {
  const N = economy.length;
  const out = new Array<number>(N);
  for (let m = 0; m < N; m++) out[m] = Math.max(0, economy[m] * commissionPct);
  return out;
}

export function computeCommissionPartner(total: number[], partnerShare: number = 0.6): number[] {
  const N = total.length;
  const out = new Array<number>(N);
  for (let m = 0; m < N; m++) out[m] = total[m] * partnerShare;
  return out;
}

export function computeCommissionCloser(total: number[], closerShare: number = 0.4): number[] {
  const N = total.length;
  const out = new Array<number>(N);
  for (let m = 0; m < N; m++) out[m] = total[m] * closerShare;
  return out;
}
