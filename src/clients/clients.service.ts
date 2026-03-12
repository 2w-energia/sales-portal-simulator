import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeysService } from '../auth/api-keys.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { RegisterClientDto } from './dto/register-client.dto';
import { RegisterClientResponseDto } from './dto/register-client-response.dto';

const DEFAULT_SCOPES: string[] = [
  'simulations:write',
  'simulations:read',
  'webhooks:write',
  'webhooks:read',
];

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly apiKeysService: ApiKeysService,
    private readonly webhooksService: WebhooksService,
  ) {}

  async register(dto: RegisterClientDto): Promise<RegisterClientResponseDto> {
    const client = await this.prisma.apiClient.create({
      data: {
        name: dto.name.trim(),
        isActive: true,
      },
    });

    const rawKey = this.generateRawApiKey();
    const prefix = this.apiKeysService.getPrefix(rawKey);
    const keyHash = this.apiKeysService.hashKey(rawKey);

    const apiKey = await this.prisma.apiKey.create({
      data: {
        clientId: client.id,
        name: `default-${client.name}`,
        prefix,
        keyHash,
        scopes: [...DEFAULT_SCOPES],
        isActive: true,
      },
    });

    let webhookResponse: RegisterClientResponseDto['webhook'];
    if (dto.webhook) {
      webhookResponse = await this.webhooksService.create(client.id, dto.webhook);
    }

    return {
      clientId: client.id,
      apiKey: rawKey,
      scopes: apiKey.scopes,
      ...(webhookResponse ? { webhook: webhookResponse } : {}),
    };
  }

  private generateRawApiKey(): string {
    const random = randomBytes(24).toString('hex');
    const prefix = random.slice(0, 8);
    return `sk_${prefix}_${random}`;
  }
}

