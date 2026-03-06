import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SIMULATIONS_QUEUE_NAME } from './queue.constants';

export interface SimulationJobPayload {
  simulationId: string;
  clientId: string;
  correlationId?: string;
}

@Injectable()
export class SimulationsQueueService {
  constructor(
    @InjectQueue(SIMULATIONS_QUEUE_NAME)
    private readonly queue: Queue,
  ) {}

  /**
   * Enfileira um job de processamento de simulação.
   * @param payload simulationId, clientId e opcional correlationId (requestId)
   * @returns Job adicionado (id, etc.)
   */
  async addSimulationJob(payload: SimulationJobPayload): Promise<{ jobId: string }> {
    const job = await this.queue.add('process', payload, {
      jobId: payload.simulationId,
    });
    return { jobId: job.id ?? String(job.id) };
  }
}
