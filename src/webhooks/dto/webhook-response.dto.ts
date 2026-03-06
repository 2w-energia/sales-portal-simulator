import { ApiProperty } from '@nestjs/swagger';

export class WebhookResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Webhook subscription ID' })
  id: string;

  @ApiProperty({ format: 'uuid', description: 'Client ID (owner)' })
  clientId: string;

  @ApiProperty({ example: 'https://api.example.com/webhooks/simulations', description: 'Target URL' })
  targetUrl: string;

  @ApiProperty({
    example: ['simulation.completed', 'simulation.failed'],
    description: 'Subscribed events. Secret is never returned.',
  })
  events: string[];

  @ApiProperty({ description: 'Whether the webhook is active' })
  isActive: boolean;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
