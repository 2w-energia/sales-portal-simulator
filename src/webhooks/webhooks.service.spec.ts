import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WebhooksService } from './webhooks.service';

const CLIENT_ID = '00000000-0000-0000-0000-000000000001';

const mockSubscription = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  clientId: CLIENT_ID,
  targetUrl: 'https://api.example.com/webhooks',
  secret: 'secret-xyz',
  events: ['simulation.completed', 'simulation.failed'],
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('WebhooksService', () => {
  let service: WebhooksService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const mockPrisma = {
      webhookSubscription: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(WebhooksService);
    prisma = module.get(PrismaService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('creates webhook with targetUrl and events; secret not in response', async () => {
      (prisma.webhookSubscription.create as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await service.create(CLIENT_ID, {
        targetUrl: 'https://api.example.com/webhooks',
        events: ['simulation.completed', 'simulation.failed'],
      });

      expect(result).toMatchObject({
        id: mockSubscription.id,
        clientId: CLIENT_ID,
        targetUrl: mockSubscription.targetUrl,
        events: mockSubscription.events,
        isActive: true,
      });
      expect(result).not.toHaveProperty('secret');
      expect(prisma.webhookSubscription.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clientId: CLIENT_ID,
          targetUrl: 'https://api.example.com/webhooks',
          events: ['simulation.completed', 'simulation.failed'],
          isActive: true,
        }),
      });
    });

    it('rejects invalid targetUrl', async () => {
      await expect(
        service.create(CLIENT_ID, {
          targetUrl: 'not-a-url',
          events: ['simulation.completed'],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.webhookSubscription.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllByClient', () => {
    it('returns list of webhooks for client without secret', async () => {
      (prisma.webhookSubscription.findMany as jest.Mock).mockResolvedValue([mockSubscription]);

      const result = await service.findAllByClient(CLIENT_ID);

      expect(result).toHaveLength(1);
      expect(result[0]).not.toHaveProperty('secret');
      expect(result[0].targetUrl).toBe(mockSubscription.targetUrl);
      expect(prisma.webhookSubscription.findMany).toHaveBeenCalledWith({
        where: { clientId: CLIENT_ID },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findOne', () => {
    it('returns webhook when found and belongs to client', async () => {
      (prisma.webhookSubscription.findFirst as jest.Mock).mockResolvedValue(mockSubscription);

      const result = await service.findOne(mockSubscription.id, CLIENT_ID);

      expect(result.id).toBe(mockSubscription.id);
      expect(result).not.toHaveProperty('secret');
      expect(prisma.webhookSubscription.findFirst).toHaveBeenCalledWith({
        where: { id: mockSubscription.id, clientId: CLIENT_ID },
      });
    });

    it('throws NotFoundException when webhook not found', async () => {
      (prisma.webhookSubscription.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.findOne('other-id', CLIENT_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates targetUrl, events and isActive when provided', async () => {
      (prisma.webhookSubscription.findFirst as jest.Mock).mockResolvedValue(mockSubscription);
      (prisma.webhookSubscription.update as jest.Mock).mockResolvedValue({
        ...mockSubscription,
        targetUrl: 'https://new.example.com/hook',
        events: ['simulation.completed'],
        isActive: false,
      });

      const result = await service.update(mockSubscription.id, CLIENT_ID, {
        targetUrl: 'https://new.example.com/hook',
        events: ['simulation.completed'],
        isActive: false,
      });

      expect(result.targetUrl).toBe('https://new.example.com/hook');
      expect(result.events).toEqual(['simulation.completed']);
      expect(result.isActive).toBe(false);
      expect(prisma.webhookSubscription.update).toHaveBeenCalledWith({
        where: { id: mockSubscription.id },
        data: expect.objectContaining({
          targetUrl: 'https://new.example.com/hook',
          events: ['simulation.completed'],
          isActive: false,
        }),
      });
    });

    it('throws NotFoundException when webhook does not belong to client', async () => {
      (prisma.webhookSubscription.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.update(mockSubscription.id, 'other-client-id', { isActive: false }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('deletes webhook when it belongs to client', async () => {
      (prisma.webhookSubscription.findFirst as jest.Mock).mockResolvedValue(mockSubscription);
      (prisma.webhookSubscription.delete as jest.Mock).mockResolvedValue(undefined);

      await service.remove(mockSubscription.id, CLIENT_ID);

      expect(prisma.webhookSubscription.delete).toHaveBeenCalledWith({
        where: { id: mockSubscription.id },
      });
    });

    it('throws NotFoundException when webhook not found', async () => {
      (prisma.webhookSubscription.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.remove('other-id', CLIENT_ID)).rejects.toThrow(NotFoundException);
      expect(prisma.webhookSubscription.delete).not.toHaveBeenCalled();
    });
  });
});
