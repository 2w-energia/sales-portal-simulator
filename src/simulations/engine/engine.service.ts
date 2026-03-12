import { Injectable } from '@nestjs/common';
import type {
  EngineInput,
  EngineOutput,
  MonthResult,
  UcResult,
  SimulationMatrix,
} from './types/matrix.types';
import type { SimulationEngine } from './simulation-engine.port';
import { buildEngineContext } from './types/engine-context.types';
import { roundToFixed, roundToFixedOrNull } from './helpers/rounding';
import { expandToArray } from './helpers/input';
import { consumptionTotal, consumptionWithLoss } from './expressions/consumption';
import { computeAcr } from './expressions/acr.expression';
import { computeAcl } from './expressions/acl.expression';
import { computeEconomy, discountPercentForDisplay } from './expressions/economy.expression';
import { computePrice } from './expressions/price.expression';
import {
  computeCommissionTotal,
  computeCommissionPartner,
  computeCommissionCloser,
} from './expressions/commission.expression';
import { ExpressionEnum } from './types/expression.enum';

const ENGINE_VERSION = '1.0.0';

/**
 * Engine real: calcula ACR, ACL, economia, preço e comissões mês a mês por UC.
 * Modo SUMMARY (includeMatrix=false): só monta results[].
 * Modo MATRIX (includeMatrix=true): monta results[] + matrix para auditoria.
 * @see docs/ENGINE-PERFORMANCE.md, docs/calcs/formulas_final.md
 */
@Injectable()
export class EngineService implements SimulationEngine {
  getVersion(): string {
    return ENGINE_VERSION;
  }

  run(input: EngineInput): EngineOutput {
    const horizonMonths = input.horizonMonths;
    const ctx = buildEngineContext(input.simulationConfigs);
    const includeMatrix = input.includeMatrix === true;
    const results: UcResult[] = [];
    let matrix: SimulationMatrix | undefined;

    for (const uc of input.consumerUnits) {
      const dp = expandToArray(uc.dp, horizonMonths);
      const dfp = expandToArray(uc.dfp, horizonMonths);
      const cp = uc.cp;
      const cfp = uc.cfp;

      const C = consumptionTotal(cp, cfp);
      const cLoss = consumptionWithLoss(C, ctx.lossFactor);
      const acr = computeAcr(cp, cfp, dp, dfp, ctx);
      const acl = computeAcl(cp, cfp, dp, dfp, cLoss, ctx);
      const economy = computeEconomy(acr, acl);
      const price = computePrice(acr, acl, cLoss, ctx);
      const commissionTotalArr = computeCommissionTotal(economy);
      const commissionPartnerArr = computeCommissionPartner(commissionTotalArr);
      const commissionCloserArr = computeCommissionCloser(commissionTotalArr);

      const discountPctDisplay = discountPercentForDisplay(ctx.discountPct);

      const months: MonthResult[] = [];
      for (let m = 0; m < horizonMonths; m++) {
        months.push({
          monthIndex: m,
          acr: roundToFixed(acr[m]),
          acl: roundToFixed(acl[m]),
          price: roundToFixedOrNull(price[m]),
          discountPercent: roundToFixedOrNull(discountPctDisplay),
          economyValue: roundToFixedOrNull(economy[m]),
          commissions: {
            commissionTotal: roundToFixedOrNull(commissionTotalArr[m]),
            commissionPartner: roundToFixedOrNull(commissionPartnerArr[m]),
            commissionCloser: roundToFixedOrNull(commissionCloserArr[m]),
          },
        });
      }
      results.push({ ucId: uc.ucId, months });

      // Build matrix only when requested and only for first UC (contract: single matrix for audit).
      if (includeMatrix && matrix === undefined) {
        matrix = {
          [ExpressionEnum.ACR]: Object.fromEntries(acr.map((v, i) => [i, roundToFixed(v)])),
          [ExpressionEnum.ACL]: Object.fromEntries(acl.map((v, i) => [i, roundToFixed(v)])),
          [ExpressionEnum.ECONOMY]: Object.fromEntries(economy.map((v, i) => [i, roundToFixed(v)])),
          [ExpressionEnum.PRICE]: Object.fromEntries(price.map((v, i) => [i, roundToFixed(v)])),
          [ExpressionEnum.DISCOUNT_PERCENT]: Object.fromEntries(
            Array.from({ length: horizonMonths }, (_, i) => [i, roundToFixed(discountPctDisplay)]),
          ),
          [ExpressionEnum.COMMISSION_TOTAL]: Object.fromEntries(
            commissionTotalArr.map((v, i) => [i, roundToFixed(v)]),
          ),
          [ExpressionEnum.COMMISSION_PARTNER]: Object.fromEntries(
            commissionPartnerArr.map((v, i) => [i, roundToFixed(v)]),
          ),
          [ExpressionEnum.COMMISSION_CLOSER]: Object.fromEntries(
            commissionCloserArr.map((v, i) => [i, roundToFixed(v)]),
          ),
        };
      }
    }

    return { results, ...(includeMatrix && matrix ? { matrix } : {}) };
  }
}
