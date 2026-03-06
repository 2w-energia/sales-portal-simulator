import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { SimulationsService } from './simulations.service';
import { SIMULATION_RUN_REPOSITORY } from './repository/simulation-run.repository';
import { SIMULATION_ENGINE } from './engine/simulation-engine.port';
import { SimulationsQueueService } from '../queue/simulations-queue.service';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';
import type { SimulationRunRepository, SimulationRunEntity, SimulationRunTransaction } from './repository/simulation-run.repository';
import type { SimulationEngine } from './engine/simulation-engine.port';
import type { CreateSimulationDto } from './dto/create-simulation.dto';
import type { RequestWithAuth } from '../auth/auth.types';

const CLIENT_ID = '00000000-0000-0000-0000-000000000001';
const API_KEY_ID = '00000000-0000-0000-0000-000000000002';

const minimalDto: CreateSimulationDto = {
  productId: 'p1',
  optionCd: 'opt1',
  horizonMonths: 36,
  consumerUnits: [
    {
      ucId: 'uc-1',
      state: 'SP',
      categoryCd: 'RES',
      cp: Array.from({ length: 36 }, (_, i) => 100 + i),
      cfp: Array.from({ length: 36 }, (_, i) => 200 + i),
      dp: 50,
      dfp: 40,
    },
  ],
};

function mockRequest(overrides?: Partial<RequestWithAuth>): RequestWithAuth {
  return {
    apiKeyPayload: { clientId: CLIENT_ID, apiKeyId: API_KEY_ID, scopes: ['simulations:write'] },
    headers: {},
    ...overrides,
  };
}

function mockRun(overrides?: Partial<SimulationRunEntity>): SimulationRunEntity {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    clientId: CLIENT_ID,
    apiKeyId: API_KEY_ID,
    status: 'RECEIVED',
    engineVersion: '1.0.0',
    requestPayload: minimalDto,
    responsePayload: null,
    errorPayload: null,
    expiresAt,
    idempotencyKey: null,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('SimulationsService', () => {
  let service: SimulationsService;
  let simulationRunRepo: jest.Mocked<SimulationRunRepository>;
  let queueService: { addSimulationJob: jest.Mock };
  let webhookDispatcher: { dispatch: jest.Mock };

  beforeEach(async () => {
    const mockRepo = {
      findByIdAndClient: jest.fn(),
      runInTransaction: jest.fn(),
      update: jest.fn(),
    };
    const mockEngine = {
      run: jest.fn().mockReturnValue({ results: [], matrix: undefined }),
      getVersion: jest.fn().mockReturnValue('1.0.0'),
    };
    const mockQueue = {
      addSimulationJob: jest.fn().mockResolvedValue({ jobId: 'job-1' }),
    };
    const mockDispatcher = {
      dispatch: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SimulationsService,
        { provide: SIMULATION_RUN_REPOSITORY, useValue: mockRepo },
        { provide: SIMULATION_ENGINE, useValue: mockEngine },
        { provide: SimulationsQueueService, useValue: mockQueue },
        { provide: WebhookDispatcherService, useValue: mockDispatcher },
      ],
    }).compile();

    service = module.get(SimulationsService);
    simulationRunRepo = module.get(SIMULATION_RUN_REPOSITORY) as jest.Mocked<SimulationRunRepository>;
    queueService = module.get(SimulationsQueueService) as { addSimulationJob: jest.Mock };
    webhookDispatcher = module.get(WebhookDispatcherService) as { dispatch: jest.Mock };
    jest.clearAllMocks();
  });

  describe('create (async flow)', () => {
    it('creates run with RECEIVED, enqueues job, updates to QUEUED and returns 202-style response', async () => {
      const createdRun = mockRun({ status: 'RECEIVED' });
      simulationRunRepo.runInTransaction.mockImplementation(async (fn: (tx: SimulationRunTransaction) => Promise<SimulationRunEntity>) => {
        const tx = {
          findUniqueByIdempotencyKey: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue(createdRun),
        };
        return fn(tx);
      });

      const result = await service.create(minimalDto, mockRequest());

      expect(result).toMatchObject({
        id: createdRun.id,
        status: 'QUEUED',
        horizonMonths: 36,
        engineVersion: '1.0.0',
        links: { self: `/v1/simulations/${createdRun.id}` },
      });
      expect(result.createdAt).toBeDefined();
      expect(result.expiresAt).toBeDefined();
      expect(simulationRunRepo.update).toHaveBeenCalledWith(
        createdRun.id,
        CLIENT_ID,
        expect.objectContaining({ status: 'QUEUED' }),
      );
      expect(queueService.addSimulationJob).toHaveBeenCalledWith({
        simulationId: createdRun.id,
        clientId: CLIENT_ID,
        correlationId: undefined,
      });
      expect(webhookDispatcher.dispatch).toHaveBeenCalledWith(
        CLIENT_ID,
        'simulation.created',
        expect.objectContaining({ simulationId: createdRun.id, status: 'RECEIVED' }),
      );
      expect(webhookDispatcher.dispatch).toHaveBeenCalledWith(
        CLIENT_ID,
        'simulation.queued',
        expect.objectContaining({ simulationId: createdRun.id, status: 'QUEUED' }),
      );
    });

    it('when idempotency key is sent and run exists, returns existing run without enqueueing again', async () => {
      const existingRun = mockRun({ status: 'QUEUED', idempotencyKey: 'idem-1' });
      simulationRunRepo.runInTransaction.mockImplementation(async (fn: (tx: SimulationRunTransaction) => Promise<SimulationRunEntity>) => {
        const tx = {
          findUniqueByIdempotencyKey: jest.fn().mockResolvedValue(existingRun),
          create: jest.fn(),
        };
        return fn(tx);
      });

      const result = await service.create(minimalDto, mockRequest({ headers: { 'idempotency-key': 'idem-1' } }));

      expect(result.id).toBe(existingRun.id);
      expect(result.status).toBe('QUEUED');
      expect(queueService.addSimulationJob).not.toHaveBeenCalled();
      expect(simulationRunRepo.update).not.toHaveBeenCalled();
    });

    it('when idempotency key is sent and existing run is COMPLETED, returns accepted-style with COMPLETED', async () => {
      const existingRun = mockRun({ status: 'COMPLETED', idempotencyKey: 'idem-1' });
      simulationRunRepo.runInTransaction.mockImplementation(async (fn: (tx: SimulationRunTransaction) => Promise<SimulationRunEntity>) => {
        const tx = {
          findUniqueByIdempotencyKey: jest.fn().mockResolvedValue(existingRun),
          create: jest.fn(),
        };
        return fn(tx);
      });

      const result = await service.create(minimalDto, mockRequest({ headers: { 'idempotency-key': 'idem-1' } }));

      expect(result.id).toBe(existingRun.id);
      expect(result.status).toBe('COMPLETED');
      expect(queueService.addSimulationJob).not.toHaveBeenCalled();
    });

    it('when enqueue fails, updates run to FAILED and throws InternalServerErrorException', async () => {
      const createdRun = mockRun({ status: 'RECEIVED' });
      simulationRunRepo.runInTransaction.mockImplementation(async (fn: (tx: SimulationRunTransaction) => Promise<SimulationRunEntity>) => {
        const tx = {
          findUniqueByIdempotencyKey: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue(createdRun),
        };
        return fn(tx);
      });
      queueService.addSimulationJob.mockRejectedValue(new Error('Redis unavailable'));

      await expect(service.create(minimalDto, mockRequest())).rejects.toThrow(InternalServerErrorException);
      expect(simulationRunRepo.update).toHaveBeenCalledWith(
        createdRun.id,
        CLIENT_ID,
        expect.objectContaining({ status: 'FAILED', errorPayload: expect.any(Object) }),
      );
    });
  });

  describe('findById', () => {
    it('returns null when run not found', async () => {
      simulationRunRepo.findByIdAndClient.mockResolvedValue(null);
      const result = await service.findById('some-id', CLIENT_ID);
      expect(result).toBeNull();
    });

    it('returns null when run is expired', async () => {
      const expiredRun = mockRun();
      expiredRun.expiresAt = new Date(Date.now() - 86400000);
      simulationRunRepo.findByIdAndClient.mockResolvedValue(expiredRun);
      const result = await service.findById(expiredRun.id, CLIENT_ID);
      expect(result).toBeNull();
    });

    it('returns query response with status when run has no responsePayload yet', async () => {
      const run = mockRun({ status: 'PROCESSING', responsePayload: null });
      simulationRunRepo.findByIdAndClient.mockResolvedValue(run);
      const result = await service.findById(run.id, CLIENT_ID);
      expect(result).not.toBeNull();
      expect(result!.id).toBe(run.id);
      expect(result!.status).toBe('PROCESSING');
      expect(result!.engineVersion).toBe('1.0.0');
      expect(result!.horizonMonths).toBe(36);
      expect(result!.createdAt).toBeDefined();
      expect(result!.expiresAt).toBeDefined();
    });

    it('returns query response with results when run is COMPLETED (responsePayload has results)', async () => {
      const run = mockRun({
        status: 'COMPLETED',
        responsePayload: {
          status: 'SUCCESS',
          horizonMonths: 36,
          expiresAt: new Date().toISOString(),
          results: [{ ucId: 'uc-1', months: [] }],
        },
      });
      simulationRunRepo.findByIdAndClient.mockResolvedValue(run);
      const result = await service.findById(run.id, CLIENT_ID);
      expect(result).not.toBeNull();
      expect(result!.status).toBe('COMPLETED');
      expect(result!.results).toHaveLength(1);
      expect(result!.results![0].ucId).toBe('uc-1');
    });

    it('returns query response with error when run is FAILED', async () => {
      const run = mockRun({
        status: 'FAILED',
        responsePayload: null,
        errorPayload: { message: 'Engine error' },
      });
      simulationRunRepo.findByIdAndClient.mockResolvedValue(run);
      const result = await service.findById(run.id, CLIENT_ID);
      expect(result).not.toBeNull();
      expect(result!.status).toBe('FAILED');
      expect(result!.error).toEqual({ message: 'Engine error' });
    });
  });
});
