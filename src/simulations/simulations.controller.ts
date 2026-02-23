import { Controller, Post, Get, Param, Body, Req, UseGuards, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity, ApiParam, ApiHeader } from '@nestjs/swagger';
import { SimulationsService } from './simulations.service';
import { CreateSimulationDto } from './dto/create-simulation.dto';
import { SimulationResponseDto } from './dto/simulation-response.dto';
import { ApiKeyGuard, API_KEY_PAYLOAD_KEY } from '../auth/api-key.guard';
import type { RequestWithAuth } from '../auth/auth.types';

@ApiTags('simulations')
@ApiSecurity('api-key')
@Controller('v1/simulations')
@UseGuards(ApiKeyGuard)
export class SimulationsController {
  constructor(private readonly simulationsService: SimulationsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a simulation run (month-by-month results)' })
  @ApiHeader({ name: 'Idempotency-Key', required: false, description: 'Optional idempotency key for safe retries' })
  @ApiResponse({ status: 201, description: 'Simulation created', type: SimulationResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  async create(
    @Body() dto: CreateSimulationDto,
    @Req() req: RequestWithAuth,
  ): Promise<SimulationResponseDto> {
    return this.simulationsService.create(dto, req);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a simulation by ID (if not expired and authorized)' })
  @ApiParam({ name: 'id', description: 'Simulation run UUID', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiResponse({ status: 200, description: 'Simulation found', type: SimulationResponseDto })
  @ApiResponse({ status: 404, description: 'Not found or expired' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  async getById(@Param('id') id: string, @Req() req: RequestWithAuth): Promise<SimulationResponseDto> {
    const clientId = req[API_KEY_PAYLOAD_KEY].clientId;
    const result = await this.simulationsService.findById(id, clientId);
    if (!result) throw new NotFoundException('Simulation not found or expired');
    return result;
  }
}
