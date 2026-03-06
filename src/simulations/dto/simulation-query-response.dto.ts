import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UcResultDto } from './simulation-response.dto';
import type { SimulationAsyncStatus } from './simulation-accepted-response.dto';

export class SimulationQueryResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Simulation run ID' })
  id: string;

  @ApiProperty({
    enum: ['RECEIVED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED'],
    description: 'Current execution status',
  })
  status: SimulationAsyncStatus;

  @ApiProperty({ description: 'Engine version assigned / used by this run' })
  engineVersion: string;

  @ApiProperty({ description: 'Horizon in months' })
  horizonMonths: number;

  @ApiProperty({ example: '2025-03-24T00:00:00.000Z', description: 'Creation timestamp' })
  createdAt: string;

  @ApiProperty({ example: '2025-04-24T00:00:00.000Z', description: 'Result expiry (TTL)' })
  expiresAt: string;

  @ApiPropertyOptional({ type: [UcResultDto], description: 'Present when COMPLETED' })
  results?: UcResultDto[];

  @ApiPropertyOptional({ description: 'Present when FAILED' })
  error?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Expression matrix (audit); present when includeMatrix was true. When multiple UCs, matrix reflects the first UC.',
  })
  matrix?: Record<string, Record<number, string>>;
}

