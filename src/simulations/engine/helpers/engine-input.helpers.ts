/**
 * Shared helpers to build EngineInput from API/queue payload and to serialize
 * the engine matrix for response payloads. Used by SimulationsService and
 * SimulationsProcessor to avoid duplication and keep contract evolution in one place.
 * @see docs/ENGINE-PERFORMANCE.md
 */

import type { EngineInput, SimulationMatrix } from '../types/matrix.types';

/**
 * Builds EngineInput from a raw payload (e.g. request body or stored requestPayload).
 * Single source of truth for mapping API/queue payload → engine contract.
 */
export function buildEngineInput(payload: Record<string, unknown>): EngineInput {
  const consumerUnits = (payload.consumerUnits as Array<Record<string, unknown>>) ?? [];
  return {
    horizonMonths: payload.horizonMonths as number,
    productId: payload.productId as string,
    optionCd: payload.optionCd as string,
    energyType: payload.energyType as string | undefined,
    includeMatrix: payload.includeMatrix as boolean | undefined,
    simulationConfigs: payload.simulationConfigs as EngineInput['simulationConfigs'],
    consumerUnits: consumerUnits.map((uc) => ({
      ucId: uc.ucId as string,
      state: uc.state as string,
      categoryCd: uc.categoryCd as string,
      cp: uc.cp as number[],
      cfp: uc.cfp as number[],
      dp: uc.dp as number | number[],
      dfp: uc.dfp as number | number[],
    })),
  };
}

/**
 * Serializes the engine output matrix to a plain object suitable for JSON
 * (expression → monthIndex → string value). Used in responsePayload and API responses.
 */
export function serializeMatrix(
  matrix: SimulationMatrix,
): Record<string, Record<number, string>> {
  const out: Record<string, Record<number, string>> = {};
  for (const [expr, monthValues] of Object.entries(matrix)) {
    if (!monthValues) continue;
    out[expr] = {};
    for (const [mi, v] of Object.entries(monthValues)) {
      out[expr][Number(mi)] = (v as { toString?: () => string }).toString?.() ?? String(v);
    }
  }
  return out;
}
