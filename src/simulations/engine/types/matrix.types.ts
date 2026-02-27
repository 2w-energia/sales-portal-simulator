import { ExpressionEnum } from './expression.enum';

/** Matrix: expression -> monthIndex -> value (string for API/output). */
export type SimulationMatrix = Partial<Record<ExpressionEnum, Record<number, string>>>;

export interface EngineInput {
  horizonMonths: number;
  productId: string;
  optionCd: string;
  energyType?: string;
  /** When true, engine may populate matrix in output (audit). */
  includeMatrix?: boolean;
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
