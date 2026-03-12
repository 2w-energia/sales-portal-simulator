/**
 * Normalized engine context: tariffs, taxes, and factors resolved from simulationConfigs.
 * Used by expressions; all values are numbers for fast vectorized math.
 * @see docs/calcs/formulas_final.md, docs/calcs/formulas_organizacao.md
 */

export interface EngineContext {
  /** Desconto d (0..1). Economia_cliente,m = d * ACR_m */
  discountPct: number;
  /** Fator de perda. C_loss_m = C_m * (1 + lossFactor) */
  lossFactor: number;
  /** ICMS (0..1). Usado em divisor ACL e preço. */
  icms: number;
  /** COFINS (0..1). Usado em divisor ACL e subvenções. */
  cofins: number;
  /** Incentivo mercado livre (0..1). */
  incentivo: number;
  /** Tarifa TUSD ponta (R$/kW ou R$/kWh conforme uso). */
  tusdP: number;
  /** Tarifa TUSD fora ponta. */
  tusdFp: number;
  /** Tarifa TE ponta. */
  teP: number;
  /** Tarifa TE fora ponta. */
  teFp: number;
  /** TUSD encargo ponta (ACL). Se não informado, usa tusdP. */
  tusdEncP: number;
  /** TUSD encargo fora ponta. Se não informado, usa tusdFp. */
  tusdEncFp: number;
  /**
   * Encargos ESS/EER no ACL (P_encargos, R$/MWh).
   * Usado em Encargos_m = C_loss_m * pEncargos (docs/calcs/01-formulas-calculo-final.md §4.3).
   */
  pEncargos: number;
  /**
   * Preço de compra de energia no mercado livre (P_mercado, R$/MWh).
   * Usado em Energia_m = C_loss_m * pMercado (docs/calcs/01-formulas-calculo-final.md §4.4).
   */
  pMercado: number;
  /** Custo geração própria por mês (ACR_m). Valor único aplicado a todos os meses; para valor por mês usar array no input. */
  genCost: number;
  /** Outros custos no preço fixo (por mês ou constante). */
  outrosM: number;
  /** Taxa r para VPL (opcional). */
  discountRate: number;
}

/** Defaults when config is missing. Avoids division by zero. */
export const DEFAULT_ENGINE_CONTEXT: EngineContext = {
  discountPct: 0,
  lossFactor: 0,
  icms: 0,
  cofins: 0,
  incentivo: 0,
  tusdP: 0,
  tusdFp: 0,
  teP: 0,
  teFp: 0,
  tusdEncP: 0,
  tusdEncFp: 0,
  pEncargos: 0,
  pMercado: 0,
  genCost: 0,
  outrosM: 0,
  discountRate: 0,
};

const CONFIG_KEY_MAP: Record<string, keyof EngineContext> = {
  DISCOUNT_PCT: 'discountPct',
  LOSS_FACTOR: 'lossFactor',
  ICMS: 'icms',
  COFINS: 'cofins',
  incentivo: 'incentivo',
  TUSD_P: 'tusdP',
  TUSD_FP: 'tusdFp',
  TE_P: 'teP',
  TE_FP: 'teFp',
  TUSD_ENC_P: 'tusdEncP',
  TUSD_ENC_FP: 'tusdEncFp',
  P_ENCARGOS: 'pEncargos',
  P_MERCADO: 'pMercado',
  GEN_COST: 'genCost',
  OUTROS_M: 'outrosM',
  DISCOUNT_RATE: 'discountRate',
};

function parseConfigValue(val: string): number {
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Builds EngineContext from simulationConfigs array.
 * Unknown keys are ignored; missing keys use DEFAULT_ENGINE_CONTEXT.
 */
export function buildEngineContext(configs?: Array<{ configCd: string; configValue: string }>): EngineContext {
  const ctx = { ...DEFAULT_ENGINE_CONTEXT };
  if (!configs?.length) return ctx;
  for (const { configCd, configValue } of configs) {
    const key = CONFIG_KEY_MAP[configCd];
    if (key != null) (ctx as Record<string, number>)[key] = parseConfigValue(configValue);
  }
  // If encargo not set, fallback to TUSD
  if (ctx.tusdEncP === 0 && ctx.tusdP !== 0) ctx.tusdEncP = ctx.tusdP;
  if (ctx.tusdEncFp === 0 && ctx.tusdFp !== 0) ctx.tusdEncFp = ctx.tusdFp;
  return ctx;
}
