import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { WebhookResponseDto } from './dto/webhook-response.dto';
import type { CreateWebhookDto } from './dto/create-webhook.dto';
import type { UpdateWebhookDto } from './dto/update-webhook.dto';
import { randomBytes } from 'crypto';

@Injectable()
export class WebhooksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(clientId: string, dto: CreateWebhookDto): Promise<WebhookResponseDto> {
    this.validateTargetUrl(dto.targetUrl);
    const secret = dto.secret?.trim() ? dto.secret : randomBytes(32).toString('hex');

    const subscription = await this.prisma.webhookSubscription.create({
      data: {
        clientId,
        targetUrl: dto.targetUrl.trim(),
        secret,
        events: dto.events,
        isActive: true,
      },
    });
    return this.toResponse(subscription);
  }

  async findAllByClient(clientId: string): Promise<WebhookResponseDto[]> {
    const list = await this.prisma.webhookSubscription.findMany({
      where: { clientId },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((s) => this.toResponse(s));
  }

  async findOne(id: string, clientId: string): Promise<WebhookResponseDto> {
    const subscription = await this.prisma.webhookSubscription.findFirst({
      where: { id, clientId },
    });
    if (!subscription) {
      throw new NotFoundException('Webhook not found');
    }
    return this.toResponse(subscription);
  }

  async update(id: string, clientId: string, dto: UpdateWebhookDto): Promise<WebhookResponseDto> {
    const existing = await this.prisma.webhookSubscription.findFirst({
      where: { id, clientId },
    });
    if (!existing) {
      throw new NotFoundException('Webhook not found');
    }
    if (dto.targetUrl !== undefined) {
      this.validateTargetUrl(dto.targetUrl);
    }
    const subscription = await this.prisma.webhookSubscription.update({
      where: { id },
      data: {
        ...(dto.targetUrl !== undefined && { targetUrl: dto.targetUrl.trim() }),
        ...(dto.events !== undefined && { events: dto.events }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
    return this.toResponse(subscription);
  }

  async remove(id: string, clientId: string): Promise<void> {
    const existing = await this.prisma.webhookSubscription.findFirst({
      where: { id, clientId },
    });
    if (!existing) {
      throw new NotFoundException('Webhook not found');
    }
    await this.prisma.webhookSubscription.delete({ where: { id } });
  }

  /** Used by dispatcher: list active subscriptions for client that listen to eventName. */
  async findActiveByClientAndEvent(clientId: string, eventName: string): Promise<
    Array<{ id: string; targetUrl: string; secret: string; events: string[] }>
  > {
    const list = await this.prisma.webhookSubscription.findMany({
      where: {
        clientId,
        isActive: true,
        events: { has: eventName },
      },
    });
    return list.map((s) => ({
      id: s.id,
      targetUrl: s.targetUrl,
      secret: s.secret,
      events: s.events,
    }));
  }

  private validateTargetUrl(url: string): void {
    const trimmed = url.trim();
    if (!trimmed) {
      throw new BadRequestException('targetUrl is required');
    }
    try {
      const parsed = new URL(trimmed);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new BadRequestException('targetUrl must use http or https');
      }
    } catch {
      throw new BadRequestException('targetUrl must be a valid URL');
    }
  }

  private toResponse(s: {
    id: string;
    clientId: string;
    targetUrl: string;
    events: string[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): WebhookResponseDto {
    return {
      id: s.id,
      clientId: s.clientId,
      targetUrl: s.targetUrl,
      events: s.events,
      isActive: s.isActive,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    };
  }
}
