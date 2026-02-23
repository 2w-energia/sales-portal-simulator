import type { EngineInput, EngineOutput } from './types/matrix.types';

/** Port for the simulation engine (run and version). */
export interface SimulationEngine {
  run(input: EngineInput): EngineOutput;
  getVersion(): string;
}

export const SIMULATION_ENGINE = Symbol('SimulationEngine');
