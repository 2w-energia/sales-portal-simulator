import { IsString, IsArray, IsOptional, IsBoolean, IsUrl, IsIn } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { WEBHOOK_EVENTS } from './create-webhook.dto';

export class UpdateWebhookDto {
  @ApiPropertyOptional({
    example: 'https://api.example.com/webhooks/simulations',
    description: 'New target URL',
  })
  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  targetUrl?: string;

  @ApiPropertyOptional({
    enum: WEBHOOK_EVENTS,
    isArray: true,
    description: 'Events to subscribe to',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @IsIn(WEBHOOK_EVENTS, { each: true })
  events?: string[];

  @ApiPropertyOptional({ description: 'Activate or deactivate the webhook' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
