import { Injectable } from '@nestjs/common';
import Decimal from 'decimal.js';
import type { EngineInput, EngineOutput, MonthResult, UcResult } from './types/matrix.types';
import type { SimulationEngine } from './simulation-engine.port';

const ENGINE_VERSION = '0.1.0-stub';

/**
 * Stub engine: returns deterministic placeholders month-by-month.
 * Replace with real expression evaluation under src/simulations/engine.
 */
@Injectable()
export class EngineService implements SimulationEngine {
  getVersion(): string {
    return ENGINE_VERSION;
  }

  run(input: EngineInput): EngineOutput {
    const horizonMonths = input.horizonMonths;
    const results: UcResult[] = input.consumerUnits.map((uc) => {
      const months: MonthResult[] = [];
      for (let monthIndex = 0; monthIndex < horizonMonths; monthIndex++) {
        months.push(this.stubMonthResult(monthIndex));
      }
      return { ucId: uc.ucId, months };
    });
    return { results };
  }

  private stubMonthResult(monthIndex: number): MonthResult {
    return {
      monthIndex,
      acr: new Decimal(100).plus(monthIndex).toFixed(2),
      acl: new Decimal(50).plus(monthIndex).toFixed(2),
      price: new Decimal(1000).toFixed(2),
      discountPercent: new Decimal(5).toFixed(2),
      economyValue: new Decimal(50).toFixed(2),
      commissions: {
        commissionTotal: new Decimal(10).toFixed(2),
        commissionPartner: new Decimal(6).toFixed(2),
        commissionCloser: new Decimal(4).toFixed(2),
      },
    };
  }
}
