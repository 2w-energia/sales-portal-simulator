# API Contract — Energy Simulator

Contrato alinhado com a documentação OpenAPI (Swagger) em `/api`.

## Authentication
- Header: X-API-Key: <secret>
- Optional: Idempotency-Key: <string>

## POST /v1/simulations
Creates a simulation run. Pode retornar resultado completo (200) ou, no fluxo assíncrono, **202 Accepted** com dados mínimos (id, status, horizonMonths, engineVersion, createdAt, expiresAt) para consulta posterior via GET.

### Request
- productId: string
- optionCd: string
- energyType: string (optional)
- referenceDate: string (optional, ISO 8601 — data de referência para vigência de tarifas)
- horizonMonths: 36|60|84
- ttlDays: number (optional, default 30, 1–365)
- includeMatrix: boolean (optional, default false)
- simulationConfigs: [{ configCd: string, configValue: string }] (optional; configValue em string decimal)
- consumerUnits: [
  {
    ucId: string,
    state: string,
    categoryCd: string,
    energyCategory?: string,
    inputDiscount?: string,
    cp: number[horizonMonths],
    cfp: number[horizonMonths],
    dp: number|number[horizonMonths],
    dfp: number|number[horizonMonths]
  }
]

### Response
- id: uuid
- status: SUCCESS|FAILED (resultado final); no fluxo assíncrono também RECEIVED|QUEUED|PROCESSING até COMPLETED|FAILED
- engineVersion: string
- horizonMonths: number
- expiresAt: iso date
- results: [
  {
    ucId: string,
    months: [
      {
        monthIndex: number,
        acr: string,
        acl: string,
        price: string|null,
        discountPercent: string|null,
        economyValue: string|null,
        commissions: {
          commissionTotal: string|null,
          commissionPartner?: string|null,
          commissionCloser?: string|null,
          ...
        }
      }
    ]
  }
]
- matrix: optional (present when includeMatrix was true; ExpressionEnum => { monthIndex: value })

## GET /v1/simulations/:id
Returns persisted simulation: status atual (RECEIVED, QUEUED, PROCESSING, COMPLETED, FAILED), responsePayload quando COMPLETED, errorPayload quando FAILED. Exige autorização por API key e não expirado (expiresAt).

## Webhooks (modelo de dados e eventos)

Eventos de simulação para disparo de webhook (quando implementado): `simulation.created`, `simulation.queued`, `simulation.processing`, `simulation.completed`, `simulation.failed`.

Endpoints de gestão de webhooks (quando implementados): POST/GET/PATCH/DELETE `/v1/webhooks` — inscrições por cliente (targetUrl, events[], secret), com tentativas de entrega e retry registradas. Ver CODEMAP.md para tabelas `webhook_subscriptions` e `webhook_delivery_attempts`.

## Respostas de erro (Swagger)
- 400: Validation error
- 401: Missing or invalid API key
- 404: Not found or expired (GET)
- 429: Too many requests (rate limit)
