import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ClientsService } from './clients.service';
import { RegisterClientDto } from './dto/register-client.dto';
import { RegisterClientResponseDto } from './dto/register-client-response.dto';

@ApiTags('clients')
@Controller('v1/clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new API client and issue an API key',
    description:
      'Creates an ApiClient, generates an API key and optionally creates a webhook subscription in a single step. The raw API key is returned only once and must be stored securely by the caller.',
  })
  @ApiResponse({
    status: 201,
    description:
      'Client created with an API key. The raw API key is returned in the response and is not stored in plain text.',
    type: RegisterClientResponseDto,
  })
  async register(@Body() dto: RegisterClientDto): Promise<RegisterClientResponseDto> {
    return this.clientsService.register(dto);
  }
}

