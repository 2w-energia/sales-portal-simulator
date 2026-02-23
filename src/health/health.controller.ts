import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { HealthResponseDto } from './health-response.dto';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Health check (liveness and DB connectivity)' })
  @ApiResponse({ status: 200, description: 'OK', type: HealthResponseDto })
  async check(): Promise<HealthResponseDto> {
    let dbStatus = 'disconnected';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch {
      // leave as disconnected
    }
    return {
      status: 'ok',
      database: dbStatus,
    };
  }
}
