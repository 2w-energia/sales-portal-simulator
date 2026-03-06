import { Injectable, InternalServerErrorException, Inject, Optional } from '@nestjs/common';
import type { CreateSimulationDto } from './dto/create-simulation.dto';
import type { SimulationAcceptedResponseDto, SimulationAsyncStatus } from './dto/simulation-accepted-response.dto';
import type { SimulationQueryResponseDto } from './dto/simulation-query-response.dto';
import { API_KEY_PAYLOAD_KEY, type RequestWithAuth } from '../auth/auth.types';
import type { SimulationEngine } from './engine/simulation-engine.port';
import { SIMULATION_ENGINE } from './engine/simulation-engine.port';
import type { EngineInput, SimulationMatrix, UcResult } from './engine/types/matrix.types';
import type {
  SimulationRunRepository,
  CreateSimulationRunData,
} from './repository/simulation-run.repository';
import { SIMULATION_RUN_REPOSITORY } from './repository/simulation-run.repository';
import { validateHorizonAndArrays } from './validators/simulation-input.validator';

const DEFAULT_TTL_DAYS = 30;

const PLACEHOLDER_VALUE = '0.00';

/** Builds placeholder month-by-month result so the API always returns values and months (e.g. when engine fails). */
function buildPlaceholderResults(horizonMonths: number, consumerUnits: Array<{ ucId: string }>): UcResult[] {
  return consumerUnits.map((uc) => ({
    ucId: uc.ucId,
    months: Array.from({ length: horizonMonths }, (_, m) => ({
      monthIndex: m,
      acr: PLACEHOLDER_VALUE,
      acl: PLACEHOLDER_VALUE,
      price: PLACEHOLDER_VALUE,
      discountPercent: PLACEHOLDER_VALUE,
      economyValue: PLACEHOLDER_VALUE,
      commissions: {
        commissionTotal: PLACEHOLDER_VALUE,
        commissionPartner: PLACEHOLDER_VALUE,
        commissionCloser: PLACEHOLDER_VALUE,
      },
    })),
  }));
}

/** Optional: only available when QueueModule is imported */
type SimulationsQueueServiceLike = { addSimulationJob: (payload: unknown) => Promise<unknown> };
/** Optional: only available when WebhooksModule is imported */
type WebhookDispatcherServiceLike = { dispatch: (clientId: string, event: string, payload: unknown) => Promise<unknown> };

@Injectable()
export class SimulationsService {
  constructor(
    @Inject(SIMULATION_RUN_REPOSITORY)
    private readonly simulationRunRepo: SimulationRunRepository,
    @Inject(SIMULATION_ENGINE)
    private readonly engine: SimulationEngine,
    @Optional() private readonly simulationsQueue?: SimulationsQueueServiceLike,
    @Optional() private readonly webhookDispatcher?: WebhookDispatcherServiceLike,
  ) {}

  /**
   * Cria e executa a simulação de forma síncrona, retornando o resultado do cálculo na resposta.
   * Usado quando o cliente envia X-Wait-For-Result: true ou ?waitForResult=true.
   */
  async createSync(
    dto: CreateSimulationDto,
    request: RequestWithAuth,
  ): Promise<SimulationQueryResponseDto> {
    validateHorizonAndArrays(dto);

    const clientId = request[API_KEY_PAYLOAD_KEY].clientId;
    const apiKeyId = request[API_KEY_PAYLOAD_KEY].apiKeyId;
    const idempotencyKey = request.headers?.['idempotency-key'] ?? undefined;

    if (idempotencyKey) {
      const existing = await this.simulationRunRepo.runInTransaction((tx) =>
        tx.findUniqueByIdempotencyKey(idempotencyKey),
      );
      if (existing) return this.toQueryResponseDto(existing);
    }

    const ttlDays = dto.ttlDays ?? DEFAULT_TTL_DAYS;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + ttlDays);

    const requestPayload = dto as unknown as Record<string, unknown>;
    const engineVersion = this.engine.getVersion();
    const input = this.buildEngineInput(requestPayload);
    const output = this.engine.run(input);

    const responsePayload: SimulationQueryResponseDto = {
      id: '',
      status: 'COMPLETED',
      engineVersion,
      horizonMonths: input.horizonMonths,
      createdAt: new Date().toISOString(),
      expiresAt: expiresAt.toISOString(),
      results: output.results,
      ...(input.includeMatrix && output.matrix
        ? { matrix: this.serializeMatrix(output.matrix) }
        : {}),
    };

    const createData: CreateSimulationRunData = {
      clientId,
      apiKeyId,
      status: 'COMPLETED',
      engineVersion,
      requestPayload,
      responsePayload: responsePayload as unknown as Record<string, unknown>,
      expiresAt,
      idempotencyKey: idempotencyKey ?? null,
    };

    const run = await this.simulationRunRepo.runInTransaction((tx) => tx.create(createData));

    return {
      id: run.id,
      status: 'COMPLETED',
      engineVersion: run.engineVersion,
      horizonMonths: input.horizonMonths,
      createdAt: run.createdAt.toISOString(),
      expiresAt: run.expiresAt.toISOString(),
      results: output.results,
      ...(input.includeMatrix && output.matrix
        ? { matrix: this.serializeMatrix(output.matrix) }
        : {}),
    };
  }

  /**
   * Cálculo direto: executa o engine e retorna os arrays por mês com valores.
   * Não persiste no banco. Em caso de erro no engine, retorna resultado placeholder (valores 0.00) por mês.
   */
  async calculate(dto: CreateSimulationDto): Promise<SimulationQueryResponseDto> {
    validateHorizonAndArrays(dto);
    const horizonMonths = dto.horizonMonths;
    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + (dto.ttlDays ?? DEFAULT_TTL_DAYS));

    let results: UcResult[];
    let matrix: Record<string, Record<number, string>> | undefined;
    let engineVersion = this.engine.getVersion();

    try {
      const input = this.buildEngineInput(dto as unknown as Record<string, unknown>);
      const output = this.engine.run(input);
      results = output.results;
      if (input.includeMatrix && output.matrix) {
        matrix = this.serializeMatrix(output.matrix);
      }
    } catch {
      results = buildPlaceholderResults(horizonMonths, dto.consumerUnits);
    }

    return {
      id: '',
      status: 'COMPLETED',
      engineVersion,
      horizonMonths,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      results,
      ...(matrix ? { matrix } : {}),
    };
  }

  async create(dto: CreateSimulationDto, request: RequestWithAuth): Promise<SimulationAcceptedResponseDto> {
    validateHorizonAndArrays(dto);

    const clientId = request[API_KEY_PAYLOAD_KEY].clientId;
    const apiKeyId = request[API_KEY_PAYLOAD_KEY].apiKeyId;
    const idempotencyKey = request.headers?.['idempotency-key'] ?? undefined;
    const correlationId = (request as unknown as { requestId?: string }).requestId;

    const ttlDays = dto.ttlDays ?? DEFAULT_TTL_DAYS;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + ttlDays);

    const requestPayload = dto as unknown as Record<string, unknown>;
    const engineVersion = this.engine.getVersion();
    const initialStatus: SimulationAsyncStatus = 'RECEIVED';

    const createData: CreateSimulationRunData = {
      clientId,
      apiKeyId,
      status: initialStatus,
      engineVersion,
      requestPayload: requestPayload,
      responsePayload: null,
      expiresAt,
      idempotencyKey: idempotencyKey ?? null,
    };

    let created = false;
    const run = await this.simulationRunRepo.runInTransaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await tx.findUniqueByIdempotencyKey(idempotencyKey);
        if (existing) return existing;
      }
      created = true;
      return tx.create(createData);
    });

    if (run.status !== 'RECEIVED' && run.status !== 'QUEUED' && run.status !== 'PROCESSING') {
      // Idempotency hit or already finished; return accepted-style response.
      const status = run.status === 'SUCCESS' ? 'COMPLETED' : (run.status as SimulationAsyncStatus);
      return {
        id: run.id,
        status: status ?? 'COMPLETED',
        horizonMonths: (run.requestPayload as Record<string, unknown>)?.horizonMonths as number,
        engineVersion: run.engineVersion,
        createdAt: run.createdAt.toISOString(),
        expiresAt: run.expiresAt.toISOString(),
        links: { self: `/v1/simulations/${run.id}` },
      };
    }

    this.webhookDispatcher
      ?.dispatch(clientId, 'simulation.created', {
        simulationId: run.id,
        status: run.status,
        horizonMonths: (run.requestPayload as Record<string, unknown>)?.horizonMonths,
        createdAt: run.createdAt.toISOString(),
        expiresAt: run.expiresAt.toISOString(),
      })
      .catch(() => {});

    // Only enqueue when we just created the run (avoid duplicate job on idempotency retry).
    if (created && this.simulationsQueue) {
      try {
        await this.simulationsQueue.addSimulationJob({
          simulationId: run.id,
          clientId,
          correlationId,
        });
        await this.simulationRunRepo.update(run.id, clientId, { status: 'QUEUED' });
        this.webhookDispatcher
          ?.dispatch(clientId, 'simulation.queued', {
            simulationId: run.id,
            status: 'QUEUED',
            horizonMonths: dto.horizonMonths,
            createdAt: run.createdAt.toISOString(),
            expiresAt: run.expiresAt.toISOString(),
          })
          .catch(() => {});
      } catch (err) {
        await this.simulationRunRepo.update(run.id, clientId, {
          status: 'FAILED',
          errorPayload: { message: err instanceof Error ? err.message : String(err) },
          finishedAt: new Date(),
        });
        throw new InternalServerErrorException('Failed to enqueue simulation job');
      }
    }

    const responseStatus = created ? 'QUEUED' : run.status;
    return {
      id: run.id,
      status: responseStatus as SimulationAsyncStatus,
      horizonMonths: dto.horizonMonths,
      engineVersion,
      createdAt: run.createdAt.toISOString(),
      expiresAt: run.expiresAt.toISOString(),
      links: { self: `/v1/simulations/${run.id}` },
    };
  }

  async findById(id: string, clientId: string): Promise<SimulationQueryResponseDto | null> {
    const run = await this.simulationRunRepo.findByIdAndClient(id, clientId);
    if (!run || run.expiresAt < new Date()) return null;
    return this.toQueryResponseDto(run);
  }

  private toQueryResponseDto(run: {
    id: string;
    status: string;
    engineVersion: string;
    requestPayload: unknown;
    responsePayload: unknown | null;
    errorPayload: unknown | null;
    createdAt: Date;
    expiresAt: Date;
  }): SimulationQueryResponseDto {
    if (run.responsePayload) {
      const payload = run.responsePayload as Record<string, unknown>;
      const status: SimulationAsyncStatus =
        payload.status === 'SUCCESS' ? 'COMPLETED' : (run.status as SimulationAsyncStatus);
      return {
        id: run.id,
        status,
        engineVersion: run.engineVersion,
        horizonMonths: (payload.horizonMonths ?? (run.requestPayload as Record<string, unknown>)?.horizonMonths) as number,
        createdAt: run.createdAt.toISOString(),
        expiresAt: (payload.expiresAt as string) ?? run.expiresAt.toISOString(),
        results: payload.results as SimulationQueryResponseDto['results'],
        matrix: payload.matrix as Record<string, Record<number, string>> | undefined,
        ...(run.status === 'FAILED' && run.errorPayload ? { error: run.errorPayload as Record<string, unknown> } : {}),
      };
    }

    const requestPayload = run.requestPayload as Record<string, unknown>;
    return {
      id: run.id,
      status: (run.status === 'SUCCESS' ? 'COMPLETED' : run.status) as SimulationAsyncStatus,
      engineVersion: run.engineVersion,
      horizonMonths: (requestPayload?.horizonMonths as number) ?? 0,
      createdAt: run.createdAt.toISOString(),
      expiresAt: run.expiresAt.toISOString(),
      ...(run.status === 'FAILED' && run.errorPayload ? { error: run.errorPayload as Record<string, unknown> } : {}),
    };
  }

  private buildEngineInput(payload: Record<string, unknown>): EngineInput {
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

  private serializeMatrix(matrix: SimulationMatrix): Record<string, Record<number, string>> {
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
}
