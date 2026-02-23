import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsArray,
  ValidateNested,
  IsIn,
  Min,
  Max,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const HORIZON_MONTHS = [36, 60, 84] as const;
export type HorizonMonths = (typeof HORIZON_MONTHS)[number];

export class SimulationConfigOverrideDto {
  @ApiProperty({ example: 'DISCOUNT_PCT', description: 'Configuration code to override' })
  @IsString()
  configCd: string;

  @ApiProperty({ example: '5.00', description: 'Override value (string for decimal precision)' })
  @IsString()
  configValue: string;
}

export class ConsumerUnitDto {
  @ApiProperty({ example: 'uc-001', description: 'Consumer unit identifier' })
  @IsString()
  ucId: string;

  @ApiProperty({ example: 'SP', description: 'State code' })
  @IsString()
  state: string;

  @ApiProperty({ example: 'RESIDENTIAL', description: 'Category code' })
  @IsString()
  categoryCd: string;

  @ApiPropertyOptional({ description: 'Energy category when applicable' })
  @IsOptional()
  @IsString()
  energyCategory?: string;

  @ApiPropertyOptional({ description: 'Input discount reference' })
  @IsOptional()
  @IsString()
  inputDiscount?: string;

  @ApiProperty({ description: 'Consumption profile; length must equal horizonMonths', example: [100, 101, 102], type: [Number] })
  @IsArray()
  @ArrayMinSize(1)
  @IsNumber({}, { each: true })
  cp: number[];

  @ApiProperty({ description: 'Capacity profile; length must equal horizonMonths', type: [Number] })
  @IsArray()
  @ArrayMinSize(1)
  @IsNumber({}, { each: true })
  cfp: number[];

  @ApiProperty({ description: 'Demand (number or array of length horizonMonths)' })
  @IsNumber()
  dp: number | number[];

  @ApiProperty({ description: 'Demand factor (number or array of length horizonMonths)' })
  @IsNumber()
  dfp: number | number[];
}

export class CreateSimulationDto {
  @ApiProperty({ example: 'prod-001', description: 'Product identifier' })
  @IsString()
  productId: string;

  @ApiProperty({ example: 'OPT-A', description: 'Option code' })
  @IsString()
  optionCd: string;

  @ApiPropertyOptional({ example: 'ELECTRICITY', description: 'Energy type when applicable' })
  @IsOptional()
  @IsString()
  energyType?: string;

  @ApiProperty({ enum: [36, 60, 84], example: 36, description: 'Simulation horizon in months (3y, 5y, 7y)' })
  @IsIn(HORIZON_MONTHS)
  @IsNumber()
  horizonMonths: HorizonMonths;

  @ApiPropertyOptional({ default: 30, minimum: 1, maximum: 365, description: 'Result TTL in days' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(365)
  ttlDays?: number = 30;

  @ApiPropertyOptional({ default: false, description: 'Include expression matrix in response (audit/debug)' })
  @IsOptional()
  @IsBoolean()
  includeMatrix?: boolean = false;

  @ApiPropertyOptional({ type: [SimulationConfigOverrideDto], description: 'Optional config overrides' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SimulationConfigOverrideDto)
  simulationConfigs?: SimulationConfigOverrideDto[];

  @ApiProperty({ type: [ConsumerUnitDto], description: 'Consumer units with cp/cfp/dp/dfp per horizon' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConsumerUnitDto)
  consumerUnits: ConsumerUnitDto[];
}
