/** Entity returned by persistence (simulation run). */
export interface SimulationRunEntity {
  id: string;
  clientId: string;
  apiKeyId: string | null;
  status: string;
  engineVersion: string;
  requestPayload: unknown;
  responsePayload: unknown;
  errorPayload: unknown | null;
  expiresAt: Date;
  idempotencyKey: string | null;
  createdAt: Date;
}

/** Data required to create a simulation run. */
export interface CreateSimulationRunData {
  clientId: string;
  apiKeyId: string;
  status: string;
  engineVersion: string;
  requestPayload: unknown;
  responsePayload: unknown;
  errorPayload?: unknown;
  expiresAt: Date;
  idempotencyKey: string | null;
}

/** Transactional operations for simulation run (used inside runInTransaction). */
export interface SimulationRunTransaction {
  create(data: CreateSimulationRunData): Promise<SimulationRunEntity>;
  findUniqueByIdempotencyKey(key: string): Promise<SimulationRunEntity | null>;
}

/** Port for simulation run persistence. */
export interface SimulationRunRepository {
  findByIdAndClient(id: string, clientId: string): Promise<SimulationRunEntity | null>;
  runInTransaction<T>(fn: (tx: SimulationRunTransaction) => Promise<T>): Promise<T>;
}

export const SIMULATION_RUN_REPOSITORY = Symbol('SimulationRunRepository');
