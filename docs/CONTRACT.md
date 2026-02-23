# API Contract — Energy Simulator

## Authentication
- Header: X-API-Key: <secret>
- Optional: Idempotency-Key: <string>

## POST /v1/simulations
Creates a simulation run and returns MONTH-BY-MONTH results.

### Request
- productId: string
- optionCd: string
- energyType: string (optional)
- horizonMonths: 36|60|84
- ttlDays: number (default 30)
- includeMatrix: boolean (default false)
- simulationConfigs: [{ configCd, configValue }] (optional overrides)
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
- matrix: optional (ExpressionEnum => { monthIndex: value })

## GET /v1/simulations/:id
Returns persisted responsePayload if not expired and authorized.
