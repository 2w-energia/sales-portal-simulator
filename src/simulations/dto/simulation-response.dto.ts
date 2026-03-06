import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CommissionDto {
  @ApiPropertyOptional({ nullable: true, description: 'Total commission (decimal string)' })
  commissionTotal: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Partner commission' })
  commissionPartner?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Closer commission' })
  commissionCloser?: string | null;
}

export class MonthResultDto {
  @ApiProperty({ description: 'Zero-based month index in horizon' })
  monthIndex: number;

  @ApiProperty({ description: 'ACR value (decimal string)' })
  acr: string;

  @ApiProperty({ description: 'ACL value (decimal string)' })
  acl: string;

  @ApiProperty({ nullable: true, description: 'Price (decimal string)' })
  price: string | null;

  @ApiProperty({ nullable: true, description: 'Discount percent (decimal string)' })
  discountPercent: string | null;

  @ApiProperty({ nullable: true, description: 'Economy value (decimal string)' })
  economyValue: string | null;

  @ApiProperty({ type: CommissionDto, description: 'Commissions for the month' })
  commissions: CommissionDto;
}

export class UcResultDto {
  @ApiProperty({ description: 'Consumer unit ID' })
  ucId: string;

  @ApiProperty({ type: [MonthResultDto], description: 'Month-by-month results' })
  months: MonthResultDto[];
}

export class SimulationResponseDto {
  @ApiProperty({ format: 'uuid', description: 'Simulation run ID' })
  id: string;

  @ApiProperty({
    enum: ['RECEIVED', 'QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED'],
    description: 'Execution status',
  })
  status: 'RECEIVED' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

  @ApiProperty({ description: 'Engine version that produced the result' })
  engineVersion: string;

  @ApiProperty({ description: 'Horizon in months' })
  horizonMonths: number;

  @ApiProperty({ example: '2025-03-24T00:00:00.000Z', description: 'Result expiry (TTL)' })
  expiresAt: string;

  @ApiProperty({ type: [UcResultDto], description: 'Results per consumer unit' })
  results: UcResultDto[];

  @ApiPropertyOptional({
    description:
      'Expression matrix (audit); present when includeMatrix was true. When multiple UCs, matrix reflects the first UC. Keys: ACR, ACL, ECONOMY, PRICE, DISCOUNT_PERCENT, COMMISSION_*.',
  })
  matrix?: Record<string, Record<number, string>>;
}
