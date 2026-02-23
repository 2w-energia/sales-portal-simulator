import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  SimulationRunRepository,
  SimulationRunTransaction,
  SimulationRunEntity,
  CreateSimulationRunData,
} from './simulation-run.repository';

@Injectable()
export class PrismaSimulationRunRepository implements SimulationRunRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByIdAndClient(id: string, clientId: string): Promise<SimulationRunEntity | null> {
    const run = await this.prisma.simulationRun.findFirst({
      where: { id, clientId },
    });
    return run ? this.toEntity(run) : null;
  }

  runInTransaction<T>(fn: (tx: SimulationRunTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => fn(this.createTransaction(tx)));
  }

  private createTransaction(tx: Prisma.TransactionClient): SimulationRunTransaction {
    return {
      findUniqueByIdempotencyKey: (key: string) =>
        tx.simulationRun.findUnique({ where: { idempotencyKey: key } }).then((r) => (r ? this.toEntity(r) : null)),
      create: (data: CreateSimulationRunData) =>
        tx.simulationRun
          .create({
            data: {
              clientId: data.clientId,
              apiKeyId: data.apiKeyId,
              status: data.status,
              engineVersion: data.engineVersion,
              requestPayload: data.requestPayload as Prisma.InputJsonValue,
              responsePayload: data.responsePayload as Prisma.InputJsonValue,
              errorPayload: data.errorPayload == null ? undefined : (data.errorPayload as Prisma.InputJsonValue),
              expiresAt: data.expiresAt,
              idempotencyKey: data.idempotencyKey,
            },
          })
          .then(this.toEntity),
    };
  }

  private toEntity(run: {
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
  }): SimulationRunEntity {
    return {
      id: run.id,
      clientId: run.clientId,
      apiKeyId: run.apiKeyId,
      status: run.status,
      engineVersion: run.engineVersion,
      requestPayload: run.requestPayload,
      responsePayload: run.responsePayload,
      errorPayload: run.errorPayload,
      expiresAt: run.expiresAt,
      idempotencyKey: run.idempotencyKey,
      createdAt: run.createdAt,
    };
  }
}
