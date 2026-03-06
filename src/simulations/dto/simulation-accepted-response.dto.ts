import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type SimulationAsyncStatus = 'RECEIVED' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export class SimulationAcceptedResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Simulation run ID' })
  id: string;

  @ApiProperty({
    enum: ['RECEIVED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED'],
    description: 'Current execution status',
  })
  status: SimulationAsyncStatus;

  @ApiProperty({ description: 'Horizon in months' })
  horizonMonths: number;

  @ApiProperty({ description: 'Engine version assigned to this run' })
  engineVersion: string;

  @ApiProperty({ example: '2025-03-24T00:00:00.000Z', description: 'Creation timestamp' })
  createdAt: string;

  @ApiProperty({ example: '2025-04-24T00:00:00.000Z', description: 'Result expiry (TTL)' })
  expiresAt: string;

  @ApiPropertyOptional({
    description: 'Links to retrieve the run later',
    example: { self: '/v1/simulations/550e8400-e29b-41d4-a716-446655440000' },
  })
  links?: { self: string };
}

