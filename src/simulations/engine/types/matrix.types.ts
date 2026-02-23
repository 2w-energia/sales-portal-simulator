import { ExpressionEnum } from './expression.enum';
import Decimal from 'decimal.js';

/** Matrix: expression -> monthIndex -> value (Decimal). */
export type SimulationMatrix = Partial<Record<ExpressionEnum, Record<number, Decimal>>>;

export interface EngineInput {
  horizonMonths: number;
  productId: string;
  optionCd: string;
  energyType?: string;
  simulationConfigs?: Array<{ configCd: string; configValue: string }>;
  consumerUnits: Array<{
    ucId: string;
    state: string;
    categoryCd: string;
    cp: number[];
    cfp: number[];
    dp: number | number[];
    dfp: number | number[];
  }>;
}

export interface MonthResult {
  monthIndex: number;
  acr: string;
  acl: string;
  price: string | null;
  discountPercent: string | null;
  economyValue: string | null;
  commissions: {
    commissionTotal: string | null;
    commissionPartner?: string | null;
    commissionCloser?: string | null;
  };
}

export interface UcResult {
  ucId: string;
  months: MonthResult[];
}

export interface EngineOutput {
  results: UcResult[];
  matrix?: SimulationMatrix;
}
