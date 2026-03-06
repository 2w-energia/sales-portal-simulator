import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { WebhooksService } from './webhooks.service';
import { WebhookDispatcherService } from './webhook-dispatcher.service';

const CLIENT_ID = '00000000-0000-0000-0000-000000000001';

describe('WebhookDispatcherService', () => {
  let service: WebhookDispatcherService;
  let webhooksService: jest.Mocked<WebhooksService>;
  let prisma: jest.Mocked<PrismaService>;
  let fetchMock: jest.SpyInstance;

  beforeEach(async () => {
    const mockWebhooksService = {
      findActiveByClientAndEvent: jest.fn(),
    };
    const mockPrisma = {
      webhookDeliveryAttempt: {
        create: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'attempt-1', ...args.data })),
        update: jest.fn().mockResolvedValue(undefined),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhookDispatcherService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: WebhooksService, useValue: mockWebhooksService },
      ],
    }).compile();

    service = module.get(WebhookDispatcherService);
    webhooksService = module.get(WebhooksService);
    prisma = module.get(PrismaService);
    jest.clearAllMocks();

    fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      text: () => Promise.resolve('OK'),
    } as Response);
  });

  afterEach(() => {
    fetchMock.mockRestore();
  });

  describe('dispatch', () => {
    it('does nothing when no subscriptions for client and event', async () => {
      (webhooksService.findActiveByClientAndEvent as jest.Mock).mockResolvedValue([]);

      await service.dispatch(CLIENT_ID, 'simulation.completed', {
        simulationId: 'sim-1',
        status: 'COMPLETED',
      });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(prisma.webhookDeliveryAttempt.create).not.toHaveBeenCalled();
    });

    it('sends POST to each subscription with signed payload and records attempt', async () => {
      (webhooksService.findActiveByClientAndEvent as jest.Mock).mockResolvedValue([
        {
          id: 'wh-1',
          targetUrl: 'https://api.example.com/hook',
          secret: 'my-secret',
          events: ['simulation.completed'],
        },
      ]);

      await service.dispatch(CLIENT_ID, 'simulation.completed', {
        simulationId: 'sim-1',
        status: 'COMPLETED',
      });

      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.example.com/hook',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'x-webhook-signature': expect.stringMatching(/^sha256=[a-f0-9]+$/),
            'X-Webhook-Event': 'simulation.completed',
          }),
          body: expect.any(String),
        }),
      );
      const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
      expect(body).toMatchObject({ event: 'simulation.completed', simulationId: 'sim-1', status: 'COMPLETED' });

      expect(prisma.webhookDeliveryAttempt.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          webhookId: 'wh-1',
          simulationId: 'sim-1',
          eventName: 'simulation.completed',
          attemptNumber: 1,
          status: 'pending',
        }),
      });
      expect(prisma.webhookDeliveryAttempt.update).toHaveBeenCalledWith({
        where: { id: 'attempt-1' },
        data: expect.objectContaining({
          responseStatus: 200,
          deliveredAt: expect.any(Date),
          status: 'delivered',
        }),
      });
    });

    it('records failed attempt when response is not 2xx', async () => {
      (webhooksService.findActiveByClientAndEvent as jest.Mock).mockResolvedValue([
        { id: 'wh-1', targetUrl: 'https://api.example.com/hook', secret: 's', events: [] },
      ]);
      fetchMock.mockResolvedValueOnce({
        status: 500,
        text: () => Promise.resolve('Internal Server Error'),
      } as Response);

      await service.dispatch(CLIENT_ID, 'simulation.failed', {
        simulationId: 'sim-1',
        status: 'FAILED',
        error: 'Engine error',
      });

      expect(prisma.webhookDeliveryAttempt.update).toHaveBeenCalledWith({
        where: { id: 'attempt-1' },
        data: expect.objectContaining({
          responseStatus: 500,
          status: 'failed',
          failedAt: expect.any(Date),
        }),
      });
    });
  });
});
