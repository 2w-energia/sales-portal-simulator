import { IsString, IsArray, IsOptional, IsUrl, ArrayMinSize, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const WEBHOOK_EVENTS = [
  'simulation.created',
  'simulation.queued',
  'simulation.processing',
  'simulation.completed',
  'simulation.failed',
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export class CreateWebhookDto {
  @ApiProperty({
    example: 'https://api.example.com/webhooks/simulations',
    description: 'URL that will receive POST requests with the event payload',
  })
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  targetUrl: string;

  @ApiProperty({
    enum: WEBHOOK_EVENTS,
    isArray: true,
    example: ['simulation.completed', 'simulation.failed'],
    description: 'Events to subscribe to',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsIn(WEBHOOK_EVENTS, { each: true })
  events: string[];

  @ApiPropertyOptional({
    description: 'Secret used to sign the payload (HMAC-SHA256). If omitted, a random secret is generated. Never returned in GET.',
  })
  @IsOptional()
  @IsString()
  secret?: string;
}
