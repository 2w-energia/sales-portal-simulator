import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString, ValidateNested, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateWebhookDto } from '../../webhooks/dto/create-webhook.dto';

export class RegisterClientDto {
  @ApiProperty({
    description: 'Human-readable name of the API client (e.g. company name or system name)',
    example: 'Empresa XPTO',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({
    description:
      'Optional webhook subscription to be created together with the client. If omitted, the client can create webhooks later via /v1/webhooks.',
    type: () => CreateWebhookDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => CreateWebhookDto)
  webhook?: CreateWebhookDto;
}

