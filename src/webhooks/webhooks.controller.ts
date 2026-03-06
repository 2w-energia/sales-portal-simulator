import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity, ApiParam } from '@nestjs/swagger';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';
import { WebhookResponseDto } from './dto/webhook-response.dto';
import { ApiKeyGuard, API_KEY_PAYLOAD_KEY } from '../auth/api-key.guard';
import { ApiScopesGuard } from '../auth/api-scopes.guard';
import { Scopes } from '../auth/scopes.decorator';
import type { RequestWithAuth } from '../auth/auth.types';

@ApiTags('webhooks')
@ApiSecurity('api-key')
@Controller('v1/webhooks')
@UseGuards(ApiKeyGuard, ApiScopesGuard)
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post()
  @Scopes('webhooks:write')
  @ApiOperation({ summary: 'Create a webhook subscription' })
  @ApiResponse({ status: 201, description: 'Webhook created', type: WebhookResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error (e.g. invalid targetUrl)' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient scopes (requires webhooks:write)' })
  async create(
    @Body() dto: CreateWebhookDto,
    @Req() req: RequestWithAuth,
  ): Promise<WebhookResponseDto> {
    const clientId = req[API_KEY_PAYLOAD_KEY].clientId;
    return this.webhooksService.create(clientId, dto);
  }

  @Get()
  @Scopes('webhooks:read')
  @ApiOperation({ summary: 'List webhooks for the authenticated client' })
  @ApiResponse({ status: 200, description: 'List of webhooks', type: [WebhookResponseDto] })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient scopes (requires webhooks:read)' })
  async findAll(@Req() req: RequestWithAuth): Promise<WebhookResponseDto[]> {
    const clientId = req[API_KEY_PAYLOAD_KEY].clientId;
    return this.webhooksService.findAllByClient(clientId);
  }

  @Get(':id')
  @Scopes('webhooks:read')
  @ApiOperation({ summary: 'Get a webhook by ID' })
  @ApiParam({ name: 'id', description: 'Webhook subscription UUID' })
  @ApiResponse({ status: 200, description: 'Webhook found', type: WebhookResponseDto })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient scopes (requires webhooks:read)' })
  async findOne(@Param('id') id: string, @Req() req: RequestWithAuth): Promise<WebhookResponseDto> {
    const clientId = req[API_KEY_PAYLOAD_KEY].clientId;
    return this.webhooksService.findOne(id, clientId);
  }

  @Patch(':id')
  @Scopes('webhooks:write')
  @ApiOperation({ summary: 'Update a webhook (targetUrl, events, isActive)' })
  @ApiParam({ name: 'id', description: 'Webhook subscription UUID' })
  @ApiResponse({ status: 200, description: 'Webhook updated', type: WebhookResponseDto })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient scopes (requires webhooks:write)' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateWebhookDto,
    @Req() req: RequestWithAuth,
  ): Promise<WebhookResponseDto> {
    const clientId = req[API_KEY_PAYLOAD_KEY].clientId;
    return this.webhooksService.update(id, clientId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Scopes('webhooks:write')
  @ApiOperation({ summary: 'Delete a webhook subscription' })
  @ApiParam({ name: 'id', description: 'Webhook subscription UUID' })
  @ApiResponse({ status: 204, description: 'Webhook deleted' })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiResponse({ status: 401, description: 'Missing or invalid API key' })
  @ApiResponse({ status: 403, description: 'Insufficient scopes (requires webhooks:write)' })
  async remove(@Param('id') id: string, @Req() req: RequestWithAuth): Promise<void> {
    const clientId = req[API_KEY_PAYLOAD_KEY].clientId;
    await this.webhooksService.remove(id, clientId);
  }
}
