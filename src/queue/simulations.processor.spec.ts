import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { SIMULATION_ENGINE } from '../simulations/engine/simulation-engine.port';
import { SimulationsProcessor } from './simulations.processor';
import { WebhookDispatcherService } from '../webhooks/webhook-dispatcher.service';
import type { SimulationEngine } from '../simulations/engine/simulation-engine.port';
import type { SimulationJobPayload } from './simulations-queue.service';

const SIMULATION_ID = '550e8400-e29b-41d4-a716-446655440000';
const CLIENT_ID = '00000000-0000-0000-0000-000000000001';

const requestPayload = {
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

const mockRun = {
  id: SIMULATION_ID,
  clientId: CLIENT_ID,
  apiKeyId: '00000000-0000-0000-0000-000000000002',
  status: 'QUEUED',
  engineVersion: '1.0.0',
  requestPayload,
  responsePayload: null,
  errorPayload: null,
  expiresAt: new Date(Date.now() + 30 * 86400000),
  idempotencyKey: null,
  startedAt: null,
  finishedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('SimulationsProcessor', () => {
  let processor: SimulationsProcessor;
  let prisma: jest.Mocked<PrismaService>;
  let engine: jest.Mocked<SimulationEngine>;
  let webhookDispatcher: jest.Mocked<WebhookDispatcherService>;

  const mockJob = (data: SimulationJobPayload): Job<SimulationJobPayload> =>
    ({ id: 'job-1', data }) as Job<SimulationJobPayload>;

  beforeEach(async () => {
    const mockPrisma = {
      simulationRun: {
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      simulationStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      simulationEvent: { create: jest.fn().mockResolvedValue({}) },
    };
    const mockEngine: jest.Mocked<SimulationEngine> = {
      run: jest.fn().mockReturnValue({
        results: [{ ucId: 'uc-1', months: [{ monthIndex: 0, acr: '1', acl: '1', price: null, discountPercent: null, economyValue: null, commissions: { commissionTotal: null, commissionPartner: null, commissionCloser: null } }] }],
        matrix: undefined,
      }),
      getVersion: jest.fn().mockReturnValue('1.0.0'),
    };
    const mockDispatcher = { dispatch: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SimulationsProcessor,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: SIMULATION_ENGINE, useValue: mockEngine },
        { provide: WebhookDispatcherService, useValue: mockDispatcher },
      ],
    }).compile();

    processor = module.get(SimulationsProcessor);
    prisma = module.get(PrismaService);
    engine = module.get(SIMULATION_ENGINE);
    webhookDispatcher = module.get(WebhookDispatcherService);
    jest.clearAllMocks();
  });

  describe('process', () => {
    it('throws when simulation run is not found', async () => {
      (prisma.simulationRun.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        processor.process(mockJob({ simulationId: SIMULATION_ID, clientId: CLIENT_ID })),
      ).rejects.toThrow(/Simulation not found/);

      expect(prisma.simulationRun.updateMany).not.toHaveBeenCalled();
      expect(engine.run).not.toHaveBeenCalled();
    });

    it('skips when run is already COMPLETED', async () => {
      (prisma.simulationRun.findFirst as jest.Mock).mockResolvedValue({
        ...mockRun,
        status: 'COMPLETED',
      });

      await processor.process(mockJob({ simulationId: SIMULATION_ID, clientId: CLIENT_ID }));

      expect(prisma.simulationRun.updateMany).not.toHaveBeenCalled();
      expect(engine.run).not.toHaveBeenCalled();
    });

    it('skips when run is already FAILED', async () => {
      (prisma.simulationRun.findFirst as jest.Mock).mockResolvedValue({
        ...mockRun,
        status: 'FAILED',
      });

      await processor.process(mockJob({ simulationId: SIMULATION_ID, clientId: CLIENT_ID }));

      expect(prisma.simulationRun.updateMany).not.toHaveBeenCalled();
      expect(engine.run).not.toHaveBeenCalled();
    });

    it('updates to PROCESSING, runs engine, then updates to COMPLETED with responsePayload', async () => {
      (prisma.simulationRun.findFirst as jest.Mock).mockResolvedValue(mockRun);

      await processor.process(mockJob({ simulationId: SIMULATION_ID, clientId: CLIENT_ID }));

      expect(prisma.simulationRun.updateMany).toHaveBeenCalledTimes(2);
      expect(prisma.simulationRun.updateMany).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: { id: SIMULATION_ID, clientId: CLIENT_ID },
          data: expect.objectContaining({ status: 'PROCESSING', startedAt: expect.any(Date) }),
        }),
      );
      expect(prisma.simulationRun.updateMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: { id: SIMULATION_ID, clientId: CLIENT_ID },
          data: expect.objectContaining({
            status: 'COMPLETED',
            responsePayload: expect.objectContaining({ status: 'COMPLETED', results: expect.any(Array) }),
            finishedAt: expect.any(Date),
          }),
        }),
      );
      expect(engine.run).toHaveBeenCalledWith(
        expect.objectContaining({
          horizonMonths: 36,
          productId: 'p1',
          optionCd: 'opt1',
          consumerUnits: expect.any(Array),
        }),
      );
      expect(prisma.simulationStatusHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { runId: SIMULATION_ID, status: 'PROCESSING' } }),
      );
      expect(prisma.simulationStatusHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { runId: SIMULATION_ID, status: 'COMPLETED' } }),
      );
      expect(webhookDispatcher.dispatch).toHaveBeenCalledWith(
        CLIENT_ID,
        'simulation.processing',
        expect.objectContaining({ simulationId: SIMULATION_ID, status: 'PROCESSING' }),
      );
      expect(webhookDispatcher.dispatch).toHaveBeenCalledWith(
        CLIENT_ID,
        'simulation.completed',
        expect.objectContaining({ simulationId: SIMULATION_ID, status: 'COMPLETED' }),
      );
    });

    it('on engine error updates to FAILED with errorPayload and rethrows', async () => {
      (prisma.simulationRun.findFirst as jest.Mock).mockResolvedValue(mockRun);
      engine.run.mockImplementation(() => {
        throw new Error('Engine calculation failed');
      });

      await expect(
        processor.process(mockJob({ simulationId: SIMULATION_ID, clientId: CLIENT_ID })),
      ).rejects.toThrow('Engine calculation failed');

      expect(prisma.simulationRun.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: SIMULATION_ID, clientId: CLIENT_ID },
          data: expect.objectContaining({
            status: 'FAILED',
            errorPayload: expect.objectContaining({ message: 'Engine calculation failed' }),
            finishedAt: expect.any(Date),
          }),
        }),
      );
      expect(prisma.simulationStatusHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: { runId: SIMULATION_ID, status: 'FAILED' } }),
      );
      expect(webhookDispatcher.dispatch).toHaveBeenCalledWith(
        CLIENT_ID,
        'simulation.failed',
        expect.objectContaining({ simulationId: SIMULATION_ID, status: 'FAILED', error: 'Engine calculation failed' }),
      );
    });
  });
});
