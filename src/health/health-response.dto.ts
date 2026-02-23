import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok', description: 'Service status' })
  status: string;

  @ApiProperty({ example: 'connected', enum: ['connected', 'disconnected'], description: 'Database connectivity' })
  database: string;
}
