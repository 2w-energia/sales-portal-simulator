import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsArray,
  ValidateNested,
  ValidateIf,
  IsIn,
  Min,
  Max,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const HORIZON_MONTHS = [36, 60, 84] as const;
export type HorizonMonths = (typeof HORIZON_MONTHS)[number];

/** configCd aceitos em simulationConfigs (variáveis das fórmulas). Valores em string decimal. */
export const SIMULATION_CONFIG_CD = [
  'DISCOUNT_PCT', // desconto d (economia cliente)
  'LOSS_FACTOR', // fator de perda (C^loss_m)
  'ICMS', 'COFINS', // impostos ACL
  'incentivo', // incentivo mercado livre
  'TUSD_P', 'TUSD_FP', 'TE_P', 'TE_FP', // tarifas demanda/consumo
  'TUSD_ENC_P', 'TUSD_ENC_FP', // tarifas encargo (ACL) quando distintas
  'ENCARGOS_P', 'ENCARGOS_FP', // encargos/bandeiras ACR
  'GEN_COST', // custo geração própria (ACR_m), valor único ou por mês
  'OUTROS_M', // outros custos no preço fixo (valor ou percentual)
  'DISCOUNT_RATE', // taxa r para VPL: FC_m/(1+r)^m
] as const;

export class SimulationConfigOverrideDto {
  @ApiProperty({
    example: 'DISCOUNT_PCT',
    description:
      '(Obrigatório neste objeto.) Código da configuração. Lista completa: DISCOUNT_PCT, LOSS_FACTOR, ICMS, COFINS, incentivo, TUSD_P, TUSD_FP, TE_P, TE_FP, TUSD_ENC_P, TUSD_ENC_FP, ENCARGOS_P, ENCARGOS_FP, GEN_COST, OUTROS_M, DISCOUNT_RATE. Ver descrição do body para uso em cada fórmula.',
  })
  @IsString()
  configCd: string;

  @ApiProperty({
    example: '5.00',
    description:
      '(Obrigatório neste objeto.) Valor em string (precisão decimal). Ex.: "0.05" (5%), "0.18" (ICMS), "123.45" (tarifa).',
  })
  @IsString()
  configValue: string;
}

export class ConsumerUnitDto {
  @ApiProperty({
    example: 'uc-001',
    description: 'Obrigatório. Identificador único da unidade consumidora (UC). Usado nos resultados por UC.',
  })
  @IsString()
  ucId: string;

  @ApiProperty({
    example: 'SP',
    description:
      'Obrigatório. Sigla do estado (UF). Usado para seleção de tarifas e regras fiscais (ICMS, etc.) por mês.',
  })
  @IsString()
  state: string;

  @ApiProperty({
    example: 'RESIDENTIAL',
    description: 'Obrigatório. Código da categoria da UC (ex.: RESIDENTIAL, COMMERCIAL). Impacta tarifas e encargos.',
  })
  @IsString()
  categoryCd: string;

  @ApiPropertyOptional({
    description:
      'Opcional. Categoria de energia quando aplicável (ex.: convencional, incentivada). Usado em regras de tarifa e incentivos.',
  })
  @IsOptional()
  @IsString()
  energyCategory?: string;

  @ApiPropertyOptional({
    description:
      'Opcional. Referência de desconto de entrada (ex.: percentual ou código). Pode ser usado como desconto d nas fórmulas de economia do cliente.',
  })
  @IsOptional()
  @IsString()
  inputDiscount?: string;

  @ApiProperty({
    description:
      'Obrigatório. Consumo ponta (cp_m) em kWh por mês. Array de exatamente horizonMonths elementos (36, 60 ou 84). Usado em C_m = cp_m + cfp_m, ACR e ACL.',
    example: [100, 101, 102],
    type: [Number],
    minItems: 1,
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsNumber({}, { each: true })
  cp: number[];

  @ApiProperty({
    description:
      'Obrigatório. Consumo fora ponta (cfp_m) em kWh por mês. Array de exatamente horizonMonths elementos. Usado em C_m e nas fórmulas de custo (ACR/ACL).',
    type: [Number],
    minItems: 1,
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsNumber({}, { each: true })
  cfp: number[];

  @ApiProperty({
    description:
      'Obrigatório. Demanda ponta (dp_m) em kW: um número (replicado para todos os meses) ou array de horizonMonths valores. Entra em ACR_m e ACL_m (TUSD_p, etc.).',
  })
  @ValidateIf((o) => typeof o.dp === 'number')
  @IsNumber()
  @ValidateIf((o) => Array.isArray(o.dp))
  @IsArray()
  @IsNumber({}, { each: true })
  dp: number | number[];

  @ApiProperty({
    description:
      'Obrigatório. Demanda fora ponta (dfp_m) em kW: um número (replicado) ou array de horizonMonths valores. Entra em ACR_m e ACL_m (TUSD_fp, etc.).',
  })
  @ValidateIf((o) => typeof o.dfp === 'number')
  @IsNumber()
  @ValidateIf((o) => Array.isArray(o.dfp))
  @IsArray()
  @IsNumber({}, { each: true })
  dfp: number | number[];
}

export class CreateSimulationDto {
  @ApiProperty({
    example: 'prod-001',
    description:
      'Obrigatório. Identificador do produto. Define conjunto de tarifas e regras base (TUSD, TE, encargos) usados nos cálculos.',
  })
  @IsString()
  productId: string;

  @ApiProperty({
    example: 'OPT-A',
    description: 'Obrigatório. Código da opção comercial. Usado com productId para resolver tarifas e parâmetros do contrato.',
  })
  @IsString()
  optionCd: string;

  @ApiPropertyOptional({
    example: 'ELECTRICITY',
    description:
      'Opcional. Tipo de energia quando aplicável (ex.: ELECTRICITY). Pode afetar seleção de tarifas e fórmulas.',
  })
  @IsOptional()
  @IsString()
  energyType?: string;

  @ApiPropertyOptional({
    example: '2025-01-01',
    description:
      'Opcional. Data de referência (ISO 8601) para vigência das tarifas. Se omitido, usa-se a data da requisição. Usado na seleção de TUSD, TE e encargos por mês.',
  })
  @IsOptional()
  @IsString()
  referenceDate?: string;

  @ApiProperty({
    enum: [36, 60, 84],
    example: 36,
    description:
      'Obrigatório. Horizonte da simulação em meses (N): 36 = 3 anos, 60 = 5 anos, 84 = 7 anos. Define o tamanho dos arrays cp e cfp e o número de meses nos resultados.',
  })
  @IsIn(HORIZON_MONTHS)
  @IsNumber()
  horizonMonths: HorizonMonths;

  @ApiPropertyOptional({
    default: 30,
    minimum: 1,
    maximum: 365,
    description: 'Opcional. TTL do resultado em dias (1–365). Após essa data a simulação não é mais retornada. Padrão: 30.',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(365)
  ttlDays?: number = 30;

  @ApiPropertyOptional({
    default: false,
    description:
      'Opcional. Se true, a resposta inclui a matriz de expressões (monthIndex → valor) para auditoria/debug. Padrão: false.',
  })
  @IsOptional()
  @IsBoolean()
  includeMatrix?: boolean = false;

  @ApiPropertyOptional({
    type: [SimulationConfigOverrideDto],
    description:
      'Opcional. Overrides para variáveis das fórmulas. configCd: DISCOUNT_PCT (d), LOSS_FACTOR (loss), ICMS, COFINS, incentivo, TUSD_P/TUSD_FP/TE_P/TE_FP, TUSD_ENC_P/TUSD_ENC_FP, ENCARGOS_P/ENCARGOS_FP, GEN_COST (geração própria ACR), OUTROS_M (preço fixo), DISCOUNT_RATE (r no VPL). configValue em string decimal.',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SimulationConfigOverrideDto)
  simulationConfigs?: SimulationConfigOverrideDto[];

  @ApiProperty({
    type: [ConsumerUnitDto],
    description:
      'Obrigatório. Lista de unidades consumidoras. Cada UC deve ter ucId, state, categoryCd, cp, cfp, dp e dfp. São as variáveis de entrada (cp_m, cfp_m, dp_m, dfp_m) para os cálculos mês a mês.',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConsumerUnitDto)
  consumerUnits: ConsumerUnitDto[];
}
