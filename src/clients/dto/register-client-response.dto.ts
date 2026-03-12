import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { WebhookResponseDto } from '../../webhooks/dto/webhook-response.dto';

export class RegisterClientResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Created API client ID' })
  clientId: string;

  @ApiProperty({
    description:
      'Raw API key to be used in the X-API-Key header. This value is only returned once and is not stored in plain text.',
    example: 'sk_live_abc12345d9f0e1...',
  })
  apiKey: string;

  @ApiProperty({
    description: 'Scopes assigned to this API key. Empty array means full access.',
    example: ['simulations:write', 'simulations:read', 'webhooks:write', 'webhooks:read'],
    isArray: true,
    type: String,
  })
  scopes: string[];

  @ApiPropertyOptional({
    description:
      'Webhook subscription created together with the client. Present only when a webhook was provided in the request.',
    type: () => Object,
  })
  webhook?: WebhookResponseDto;
}

