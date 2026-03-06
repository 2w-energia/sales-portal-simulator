import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  SimulationRunRepository,
  SimulationRunTransaction,
  SimulationRunEntity,
  CreateSimulationRunData,
  UpdateSimulationRunData,
} from './simulation-run.repository';

/** Prisma SimulationRun shape (schema may have startedAt/finishedAt/updatedAt; client type may lag). */
type PrismaRun = Awaited<ReturnType<PrismaService['simulationRun']['findFirst']>>;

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

  async update(
    id: string,
    clientId: string,
    data: UpdateSimulationRunData,
  ): Promise<void> {
    await this.prisma.simulationRun.updateMany({
      where: { id, clientId },
      data: {
        status: data.status,
        ...(data.responsePayload !== undefined && {
          responsePayload: data.responsePayload as Prisma.InputJsonValue,
        }),
        ...(data.errorPayload !== undefined && {
          errorPayload: data.errorPayload as Prisma.InputJsonValue,
        }),
        ...(data.startedAt !== undefined && { startedAt: data.startedAt }),
        ...(data.finishedAt !== undefined && { finishedAt: data.finishedAt }),
      },
    });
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
              responsePayload:
                data.responsePayload === undefined
                  ? undefined
                  : (data.responsePayload as Prisma.InputJsonValue),
              errorPayload: data.errorPayload == null ? undefined : (data.errorPayload as Prisma.InputJsonValue),
              expiresAt: data.expiresAt,
              idempotencyKey: data.idempotencyKey,
            },
          })
          .then(this.toEntity),
    };
  }

  private toEntity(run: NonNullable<PrismaRun>): SimulationRunEntity {
    const r = run as NonNullable<PrismaRun> & {
      startedAt?: Date | null;
      finishedAt?: Date | null;
      updatedAt?: Date;
    };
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
      startedAt: r.startedAt ?? null,
      finishedAt: r.finishedAt ?? null,
      createdAt: run.createdAt,
      updatedAt: r.updatedAt ?? run.createdAt,
    };
  }
}
