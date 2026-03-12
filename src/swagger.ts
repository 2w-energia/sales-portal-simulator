import { DocumentBuilder } from '@nestjs/swagger';

export function buildSwaggerDocument() {
  return new DocumentBuilder()
    .setTitle('Energy Simulator API')
    .setDescription(
      'Month-by-month energy contract simulation. Authenticate with `X-API-Key` header. Optional `Idempotency-Key` on POST /v1/simulations for idempotent creates.',
    )
    .setVersion('1.0')
    .addApiKey({ type: 'apiKey', name: 'X-API-Key', in: 'header', description: 'API key (required)' }, 'api-key')
    .addTag('clients', 'Client registration and API key issuance')
    .addTag('simulations', 'Create and retrieve simulation runs (month-by-month results)')
    .addTag('health', 'Liveness and readiness')
    .build();
}
