import { Injectable, BadRequestException, InternalServerErrorException, Inject } from '@nestjs/common';
import type { CreateSimulationDto, HorizonMonths } from './dto/create-simulation.dto';
import type { SimulationResponseDto } from './dto/simulation-response.dto';
import { API_KEY_PAYLOAD_KEY, type RequestWithAuth } from '../auth/auth.types';
import type { SimulationMatrix } from './engine/types/matrix.types';
import type { SimulationEngine } from './engine/simulation-engine.port';
import { SIMULATION_ENGINE } from './engine/simulation-engine.port';
import type {
  SimulationRunRepository,
  CreateSimulationRunData,
} from './repository/simulation-run.repository';
import { SIMULATION_RUN_REPOSITORY } from './repository/simulation-run.repository';

const VALID_HORIZON: HorizonMonths[] = [36, 60, 84];
const DEFAULT_TTL_DAYS = 30;
/** Placeholder for response id until persisted (replaced by run.id). */
const RESPONSE_ID_PLACEHOLDER = '';

@Injectable()
export class SimulationsService {
  constructor(
    @Inject(SIMULATION_RUN_REPOSITORY)
    private readonly simulationRunRepo: SimulationRunRepository,
    @Inject(SIMULATION_ENGINE)
    private readonly engine: SimulationEngine,
  ) {}

  async create(dto: CreateSimulationDto, request: RequestWithAuth): Promise<SimulationResponseDto> {
    this.validateHorizonAndArrays(dto);

    const clientId = request[API_KEY_PAYLOAD_KEY].clientId;
    const apiKeyId = request[API_KEY_PAYLOAD_KEY].apiKeyId;
    const idempotencyKey = request.headers?.['idempotency-key'] ?? undefined;

    const ttlDays = dto.ttlDays ?? DEFAULT_TTL_DAYS;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + ttlDays);

    const requestPayload = dto as unknown as Record<string, unknown>;
    let status: 'SUCCESS' | 'FAILED' = 'SUCCESS';
    let responsePayload: SimulationResponseDto | null = null;
    let errorPayload: Record<string, unknown> | null = null;

    try {
      const engineOutput = this.engine.run({
        horizonMonths: dto.horizonMonths,
        productId: dto.productId,
        optionCd: dto.optionCd,
        energyType: dto.energyType,
        includeMatrix: dto.includeMatrix ?? false,
        simulationConfigs: dto.simulationConfigs,
        consumerUnits: dto.consumerUnits.map((uc) => ({
          ucId: uc.ucId,
          state: uc.state,
          categoryCd: uc.categoryCd,
          cp: uc.cp,
          cfp: uc.cfp,
          dp: uc.dp,
          dfp: uc.dfp,
        })),
      });

      responsePayload = {
        id: RESPONSE_ID_PLACEHOLDER,
        status: 'SUCCESS',
        engineVersion: this.engine.getVersion(),
        horizonMonths: dto.horizonMonths,
        expiresAt: expiresAt.toISOString(),
        results: engineOutput.results,
        ...(dto.includeMatrix && engineOutput.matrix
          ? { matrix: this.serializeMatrix(engineOutput.matrix) }
          : {}),
      };
    } catch (err) {
      status = 'FAILED';
      errorPayload = { message: (err as Error).message };
      responsePayload = {
        id: RESPONSE_ID_PLACEHOLDER,
        status: 'FAILED',
        engineVersion: this.engine.getVersion(),
        horizonMonths: dto.horizonMonths,
        expiresAt: expiresAt.toISOString(),
        results: [],
      };
    }

    if (!responsePayload) {
      throw new InternalServerErrorException('Unexpected: response payload not set');
    }

    const createData: CreateSimulationRunData = {
      clientId,
      apiKeyId,
      status,
      engineVersion: this.engine.getVersion(),
      requestPayload: requestPayload,
      responsePayload: responsePayload,
      errorPayload: errorPayload ?? undefined,
      expiresAt,
      idempotencyKey: idempotencyKey ?? null,
    };

    return this.simulationRunRepo.runInTransaction(async (tx) => {
      if (idempotencyKey) {
        const existing = await tx.findUniqueByIdempotencyKey(idempotencyKey);
        if (existing) {
          return this.toResponseDto(existing);
        }
      }

      const run = await tx.create(createData);
      return {
        ...responsePayload,
        id: run.id,
      };
    });
  }

  async findById(id: string, clientId: string): Promise<SimulationResponseDto | null> {
    const run = await this.simulationRunRepo.findByIdAndClient(id, clientId);
    if (!run || run.expiresAt < new Date()) return null;
    return this.toResponseDto(run);
  }

  private toResponseDto(run: { id: string; responsePayload: unknown }): SimulationResponseDto {
    const payload = run.responsePayload as SimulationResponseDto;
    return { ...payload, id: run.id };
  }

  private validateHorizonAndArrays(dto: CreateSimulationDto): void {
    if (!VALID_HORIZON.includes(dto.horizonMonths)) {
      throw new BadRequestException(`horizonMonths must be one of ${VALID_HORIZON.join(', ')}`);
    }
    const expectedLen = dto.horizonMonths;
    for (const uc of dto.consumerUnits) {
      if (uc.cp.length !== expectedLen || uc.cfp.length !== expectedLen) {
        throw new BadRequestException(
          `Consumer unit ${uc.ucId}: cp and cfp must have length ${expectedLen}`,
        );
      }
    }
  }

  private serializeMatrix(matrix: SimulationMatrix): Record<string, Record<number, string>> {
    const out: Record<string, Record<number, string>> = {};
    for (const [expr, monthValues] of Object.entries(matrix)) {
      if (!monthValues) continue;
      out[expr] = {};
      for (const [mi, v] of Object.entries(monthValues)) {
        out[expr][Number(mi)] = (v as { toString: () => string }).toString();
      }
    }
    return out;
  }
}
