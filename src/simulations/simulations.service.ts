import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EngineService } from './engine/engine.service';
import type { CreateSimulationDto, HorizonMonths } from './dto/create-simulation.dto';
import type { SimulationResponseDto } from './dto/simulation-response.dto';
import { API_KEY_PAYLOAD_KEY, type RequestWithAuth } from '../auth/auth.types';
import type { SimulationMatrix } from './engine/types/matrix.types';

const VALID_HORIZON: HorizonMonths[] = [36, 60, 84];

@Injectable()
export class SimulationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: EngineService,
  ) {}

  async create(dto: CreateSimulationDto, request: RequestWithAuth): Promise<SimulationResponseDto> {
    this.validateHorizonAndArrays(dto);

    const clientId = request[API_KEY_PAYLOAD_KEY].clientId;
    const apiKeyId = request[API_KEY_PAYLOAD_KEY].apiKeyId;
    const idempotencyKey = request.headers?.['idempotency-key'] ?? undefined;

    if (idempotencyKey) {
      const existing = await this.prisma.simulationRun.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        return this.toResponseDto(existing);
      }
    }

    const ttlDays = dto.ttlDays ?? 30;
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
        id: '', // set after insert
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
        id: '',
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

    const run = await this.prisma.simulationRun.create({
      data: {
        clientId,
        apiKeyId,
        status,
        engineVersion: this.engine.getVersion(),
        requestPayload: requestPayload as unknown as Prisma.InputJsonValue,
        responsePayload: responsePayload as unknown as Prisma.InputJsonValue,
        errorPayload: errorPayload == null ? undefined : (errorPayload as unknown as Prisma.InputJsonValue),
        expiresAt,
        idempotencyKey: idempotencyKey ?? null,
      },
    });

    return {
      ...responsePayload,
      id: run.id,
    };
  }

  async findById(id: string, clientId: string): Promise<SimulationResponseDto | null> {
    const run = await this.prisma.simulationRun.findFirst({
      where: { id, clientId },
    });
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
