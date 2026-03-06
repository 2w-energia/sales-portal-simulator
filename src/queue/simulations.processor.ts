import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Inject } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import type { SimulationEngine } from '../simulations/engine/simulation-engine.port';
import { SIMULATION_ENGINE } from '../simulations/engine/simulation-engine.port';
import type { EngineInput, SimulationMatrix } from '../simulations/engine/types/matrix.types';
import { validateHorizonAndArrays } from '../simulations/validators/simulation-input.validator';
import type { CreateSimulationDto } from '../simulations/dto/create-simulation.dto';
import { SIMULATIONS_QUEUE_NAME } from './queue.constants';
import type { SimulationJobPayload } from './simulations-queue.service';
import type { SimulationQueryResponseDto } from '../simulations/dto/simulation-query-response.dto';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';

const RESPONSE_ID_PLACEHOLDER = '';

@Injectable()
@Processor(SIMULATIONS_QUEUE_NAME)
export class SimulationsProcessor extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SIMULATION_ENGINE)
    private readonly engine: SimulationEngine,
    private readonly webhookDispatcher: WebhookDispatcherService,
  ) {
    super();
  }

  async process(job: Job<SimulationJobPayload>): Promise<void> {
    const { simulationId, clientId, correlationId } = job.data;
    const requestId = correlationId ?? job.id;
    const jobId = String(job.id);

    this.logContext('Processing job', { simulationId, clientId, jobId, requestId });

    const run = await this.prisma.simulationRun.findFirst({
      where: { id: simulationId, clientId },
    });

    if (!run) {
      this.logContext('Simulation not found, skipping', { simulationId, clientId, jobId });
      throw new Error(`Simulation not found: ${simulationId}`);
    }

    if (run.status === 'COMPLETED' || run.status === 'FAILED') {
      this.logContext('Simulation already finished, skipping', {
        simulationId,
        status: run.status,
        jobId,
      });
      return;
    }

    const startedAt = new Date();
    await this.prisma.simulationRun.updateMany({
      where: { id: simulationId, clientId },
      data: { status: 'PROCESSING', startedAt },
    });
    await this.recordStatusHistory(simulationId, clientId, 'PROCESSING');
    await this.recordEvent(simulationId, 'simulation.processing', { startedAt: startedAt.toISOString() });
    this.webhookDispatcher
      .dispatch(clientId, 'simulation.processing', {
        simulationId,
        status: 'PROCESSING',
        startedAt: startedAt.toISOString(),
        horizonMonths: (run.requestPayload as Record<string, unknown>)?.horizonMonths,
      })
      .catch(() => {});

    try {
      const payload = run.requestPayload as Record<string, unknown>;
      validateHorizonAndArrays(payload as unknown as CreateSimulationDto);
      const input = this.buildEngineInput(payload);
      const output = this.engine.run(input);

      const responsePayload: SimulationQueryResponseDto = {
        id: RESPONSE_ID_PLACEHOLDER,
        status: 'COMPLETED',
        engineVersion: this.engine.getVersion(),
        horizonMonths: input.horizonMonths,
        createdAt: run.createdAt.toISOString(),
        expiresAt: run.expiresAt.toISOString(),
        results: output.results,
        ...(input.includeMatrix && output.matrix
          ? { matrix: this.serializeMatrix(output.matrix) }
          : {}),
      };

      const finishedAt = new Date();
      await this.prisma.simulationRun.updateMany({
        where: { id: simulationId, clientId },
        data: {
          status: 'COMPLETED',
          responsePayload: responsePayload as object,
          finishedAt,
        },
      });
      await this.recordStatusHistory(simulationId, clientId, 'COMPLETED');
      await this.recordEvent(simulationId, 'simulation.completed', {
        finishedAt: finishedAt.toISOString(),
        resultsCount: output.results.length,
      });
      this.webhookDispatcher
        .dispatch(clientId, 'simulation.completed', {
          simulationId,
          status: 'COMPLETED',
          finishedAt: finishedAt.toISOString(),
          resultsCount: output.results.length,
          horizonMonths: input.horizonMonths,
        })
        .catch(() => {});

      this.logContext('Simulation completed', {
        simulationId,
        clientId,
        jobId,
        requestId,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const errorPayload = { message };
      const requestPayload = run.requestPayload as Record<string, unknown>;
      const horizonMonths = typeof requestPayload?.horizonMonths === 'number' ? requestPayload.horizonMonths : 0;
      const responsePayload = {
        id: RESPONSE_ID_PLACEHOLDER,
        status: 'FAILED',
        engineVersion: this.engine.getVersion(),
        horizonMonths,
        createdAt: run.createdAt.toISOString(),
        expiresAt: run.expiresAt.toISOString(),
        results: [] as SimulationQueryResponseDto['results'],
        error: errorPayload,
      };
      const finishedAt = new Date();

      await this.prisma.simulationRun.updateMany({
        where: { id: simulationId, clientId },
        data: {
          status: 'FAILED',
          responsePayload: responsePayload as object,
          errorPayload: errorPayload as object,
          finishedAt,
        },
      });
      await this.recordStatusHistory(simulationId, clientId, 'FAILED');
      await this.recordEvent(simulationId, 'simulation.failed', {
        finishedAt: finishedAt.toISOString(),
        error: message,
      });
      this.webhookDispatcher
        .dispatch(clientId, 'simulation.failed', {
          simulationId,
          status: 'FAILED',
          finishedAt: finishedAt.toISOString(),
          error: message,
          horizonMonths: (run.requestPayload as Record<string, unknown>)?.horizonMonths,
        })
        .catch(() => {});

      this.logContext('Simulation failed', {
        simulationId,
        clientId,
        jobId,
        requestId,
        error: message,
      });
      throw err;
    }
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

  private async recordStatusHistory(
    simulationId: string,
    clientId: string,
    status: string,
  ): Promise<void> {
    await this.prisma.simulationStatusHistory.create({
      data: { runId: simulationId, status },
    });
  }

  private async recordEvent(
    simulationId: string,
    eventName: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.simulationEvent.create({
      data: {
        runId: simulationId,
        eventName,
        payload: payload as object,
      },
    });
  }

  private logContext(
    message: string,
    ctx: Record<string, string | number | undefined>,
  ): void {
    const parts = Object.entries(ctx)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}=${v}`);
    console.log(`[SimulationsProcessor] ${message} ${parts.join(' ')}`);
  }
}
