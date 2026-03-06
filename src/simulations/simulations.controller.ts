import { Controller, Post, Get, Param, Body, Req, UseGuards, NotFoundException, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity, ApiParam, ApiHeader, ApiBody } from '@nestjs/swagger';
import { SimulationsService } from './simulations.service';
import { CreateSimulationDto } from './dto/create-simulation.dto';
import { SimulationAcceptedResponseDto } from './dto/simulation-accepted-response.dto';
import { SimulationQueryResponseDto } from './dto/simulation-query-response.dto';
import { ApiKeyGuard, API_KEY_PAYLOAD_KEY } from '../auth/api-key.guard';
import { ApiScopesGuard } from '../auth/api-scopes.guard';
import { Scopes } from '../auth/scopes.decorator';
import type { RequestWithAuth } from '../auth/auth.types';

/** Example request body for POST /v1/simulations (cp/cfp length must equal horizonMonths) */
const CREATE_SIMULATION_BODY_EXAMPLE: CreateSimulationDto = {
  productId: 'prod-001',
  optionCd: 'OPT-A',
  energyType: 'ELECTRICITY',
  horizonMonths: 36,
  ttlDays: 30,
  includeMatrix: false,
  consumerUnits: [
    {
      ucId: 'uc-001',
      state: 'SP',
      categoryCd: 'RESIDENTIAL',
      cp: Array.from({ length: 36 }, (_, i) => 100 + i),
      cfp: Array.from({ length: 36 }, (_, i) => 200 + i),
      dp: 50,
      dfp: 40,
    },
  ],
};

@ApiTags('simulations')
@ApiSecurity('api-key')
@Controller('v1/simulations')
@UseGuards(ApiKeyGuard, ApiScopesGuard)
export class SimulationsController {
  constructor(private readonly simulationsService: SimulationsService) {}

  @Post('calculate')
  @Scopes('simulations:write')
  @ApiOperation({
    summary: 'Cálculo direto (sem fila)',
    description:
      'Executa o cálculo e retorna na resposta os arrays por mês (results[].months[]) com acr, acl, price, economyValue, commissions. Não persiste e não usa fila. Em caso de erro no engine, retorna valores placeholder por mês.',
  })
  @ApiBody({
    type: CreateSimulationDto,
    description: 'Corpo igual ao POST /v1/simulations. productId, optionCd, horizonMonths (36|60|84), consumerUnits com cp/cfp de tamanho horizonMonths.',
  })
  @ApiResponse({ status: 200, description: 'Resultado com results[].months[] preenchidos (um objeto por mês com valores)', type: SimulationQueryResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient API key scopes (requires simulations:write)' })
  @ApiResponse({ status: 429, description: 'Too many requests (rate limit)' })
  async calculate(@Body() dto: CreateSimulationDto): Promise<SimulationQueryResponseDto> {
    return this.simulationsService.calculate(dto);
  }

  @Post('sync')
  @Scopes('simulations:write')
  @ApiOperation({
    summary: 'Run simulation synchronously (persiste no banco)',
    description:
      'Executes the simulation and persists the result. Returns 200 with the full result (results[].months[]). Does not use the queue.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: false, description: 'Optional idempotency key for safe retries' })
  @ApiBody({
    type: CreateSimulationDto,
    description: 'Same body as POST /v1/simulations. See below for field details.',
  })
  @ApiResponse({ status: 200, description: 'Simulation completed with full results', type: SimulationQueryResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient API key scopes (requires simulations:write)' })
  @ApiResponse({ status: 429, description: 'Too many requests (rate limit)' })
  async createSync(
    @Body() dto: CreateSimulationDto,
    @Req() req: RequestWithAuth,
  ): Promise<SimulationQueryResponseDto> {
    return this.simulationsService.createSync(dto, req);
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Scopes('simulations:write')
  @ApiOperation({
    summary: 'Adicionar à fila (async)',
    description:
      'Cria a simulação e adiciona à fila para processamento assíncrono. Retorna 202 com id, status e link. Consulte GET /v1/simulations/:id para obter o resultado depois.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: false, description: 'Optional idempotency key for safe retries' })
  @ApiBody({
    type: CreateSimulationDto,
    description: [
      '---',
      '## Glossário (siglas usadas nas fórmulas)',
      '',
      '**Consumo:** cp = consumo ponta (kWh/mês), cfp = consumo fora ponta (kWh/mês).',
      '**Demanda:** dp = demanda ponta (kW), dfp = demanda fora ponta (kW).',
      '**Tarifas:** TUSD = tarifa de uso do sistema de distribuição (p = ponta, fp = fora ponta). TE = tarifa de energia. TUSD_ENC = tarifa encargo (mercado livre).',
      '**Encargos:** encargos e bandeiras tarifárias (p/fp).',
      '**Custos:** ACR = custo no mercado cativo, ACL = custo no mercado livre. GEN_COST = custo de geração própria. OUTROS_M = outros custos no preço fixo.',
      '**Fiscal/desconto:** ICMS = imposto circulação mercadorias, COFINS = contribuição financiamento seguridade. d = desconto (cliente). loss = fator de perda. incentivo = incentivo mercado livre.',
      '**Indicadores:** N = horizonte em meses (36/60/84). r = taxa de desconto (VPL). DISCOUNT_RATE = taxa r.',
      '',
      '---',
      '## Campos obrigatórios',
      '',
      '| Campo | Tipo | Descrição |',
      '|-------|------|-----------|',
      '| productId | string | Identificador do produto (tarifas base) |',
      '| optionCd | string | Código da opção comercial |',
      '| horizonMonths | number | 36, 60 ou 84 (N) |',
      '| consumerUnits | array | Lista de UCs (obrigatório ao menos uma) |',
      '',
      '**Dentro de cada consumerUnits[ ]:**',
      '| Campo | Tipo | Descrição |',
      '|-------|------|-----------|',
      '| ucId | string | ID da unidade consumidora |',
      '| state | string | UF (ex.: SP, MG) |',
      '| categoryCd | string | Categoria (ex.: RESIDENTIAL) |',
      '| cp | number[] | Consumo ponta por mês; length = horizonMonths |',
      '| cfp | number[] | Consumo fora ponta por mês; length = horizonMonths |',
      '| dp | number ou number[] | Demanda ponta (único ou por mês) |',
      '| dfp | number ou number[] | Demanda fora ponta (único ou por mês) |',
      '',
      '---',
      '## Campos opcionais',
      '',
      '| Campo | Tipo | Padrão | Descrição |',
      '|-------|------|--------|-----------|',
      '| energyType | string | - | Tipo de energia (ex.: ELECTRICITY) |',
      '| referenceDate | string | data da requisição | Data ISO 8601 para vigência das tarifas |',
      '| ttlDays | number | 30 | TTL do resultado (1 a 365 dias) |',
      '| includeMatrix | boolean | false | Incluir matriz de expressões na resposta |',
      '| simulationConfigs | array | [] | Overrides: { configCd, configValue } (string) |',
      '',
      '**Dentro de cada consumerUnits[ ] (opcionais):**',
      '| Campo | Tipo | Descrição |',
      '|-------|------|-----------|',
      '| energyCategory | string | Categoria de energia (incentivada etc.) |',
      '| inputDiscount | string | Referência/código do desconto de entrada |',
      '',
      '---',
      '## simulationConfigs (configCd → configValue, string decimal)',
      '',
      'Variáveis das fórmulas sobrescritas por config: DISCOUNT_PCT (d), LOSS_FACTOR (loss), ICMS, COFINS, incentivo; TUSD_P, TUSD_FP, TE_P, TE_FP; TUSD_ENC_P, TUSD_ENC_FP; ENCARGOS_P, ENCARGOS_FP; GEN_COST (geração própria), OUTROS_M (preço fixo), DISCOUNT_RATE (taxa r no VPL).',
      '',
      '---',
      '## Exemplo de JSON',
      '',
      'Raiz: productId (string), optionCd (string), horizonMonths (36|60|84), consumerUnits (array). Opcionais na raiz: energyType, referenceDate (YYYY-MM-DD), ttlDays, includeMatrix, simulationConfigs (array de { configCd, configValue }). Cada item de consumerUnits: ucId, state, categoryCd, cp (array de números), cfp (array), dp (número ou array), dfp (número ou array); opcionais: energyCategory, inputDiscount. cp e cfp devem ter exatamente horizonMonths elementos.',
    ].join('\n'),
    examples: {
      minimal: {
        summary: 'Mínimo (1 UC, 36 meses)',
        value: CREATE_SIMULATION_BODY_EXAMPLE,
      },
      withOverrides: {
        summary: 'Com overrides e data de referência',
        value: {
          ...CREATE_SIMULATION_BODY_EXAMPLE,
          referenceDate: '2025-01-01',
          simulationConfigs: [
            { configCd: 'LOSS_FACTOR', configValue: '0.05' },
            { configCd: 'ICMS', configValue: '0.18' },
            { configCd: 'DISCOUNT_PCT', configValue: '0.08' },
          ],
        },
      },
    },
  })
  @ApiResponse({ status: 202, description: 'Simulation accepted and queued (async)', type: SimulationAcceptedResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient API key scopes (requires simulations:write)' })
  @ApiResponse({ status: 429, description: 'Too many requests (rate limit)' })
  async create(
    @Body() dto: CreateSimulationDto,
    @Req() req: RequestWithAuth,
  ): Promise<SimulationAcceptedResponseDto> {
    return this.simulationsService.create(dto, req);
  }

  @Get(':id')
  @Scopes('simulations:read')
  @ApiOperation({ summary: 'Get a simulation by ID (if not expired and authorized)' })
  @ApiParam({ name: 'id', description: 'Simulation run UUID', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiResponse({ status: 200, description: 'Simulation found', type: SimulationQueryResponseDto })
  @ApiResponse({ status: 404, description: 'Not found or expired' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient API key scopes (requires simulations:read)' })
  @ApiResponse({ status: 429, description: 'Too many requests (rate limit)' })
  async getById(@Param('id') id: string, @Req() req: RequestWithAuth): Promise<SimulationQueryResponseDto> {
    const clientId = req[API_KEY_PAYLOAD_KEY].clientId;
    const result = await this.simulationsService.findById(id, clientId);
    if (!result) throw new NotFoundException('Simulation not found or expired');
    return result;
  }
}
