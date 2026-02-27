# API Contract — Energy Simulator

Contrato alinhado com a documentação OpenAPI (Swagger) em `/api`.

## Authentication
- Header: X-API-Key: <secret>
- Optional: Idempotency-Key: <string>

## POST /v1/simulations
Creates a simulation run and returns MONTH-BY-MONTH results.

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
- status: SUCCESS|FAILED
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
Returns persisted responsePayload if not expired and authorized.

## Respostas de erro (Swagger)
- 400: Validation error
- 401: Missing or invalid API key
- 404: Not found or expired (GET)
- 429: Too many requests (rate limit)
