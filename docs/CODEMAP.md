# Code Map — Energy Simulator API (NestJS + Prisma)

## Goal
Build a production-ready API to run energy simulations and return results month-by-month (36/60/84 months), including commissions, storing requests/responses with TTL.

---

## Language & Runtime
- TypeScript
- Node.js 20+

---

## Frameworks / Libraries
- NestJS (HTTP API)
- Prisma (ORM)
- PostgreSQL (database)
- class-validator + class-transformer (DTO validation)
- @nestjs/swagger (OpenAPI)
- @nestjs/config (env config)
- @nestjs/throttler (rate limiting)
- decimal.js (money + percent precision)

---

## Project Structure
src/
  app.module.ts
  main.ts

  config/
    configuration.ts
    env.validation.ts

  prisma/
    prisma.module.ts
    prisma.service.ts

  auth/
    auth.module.ts
    api-key.guard.ts
    api-keys.service.ts

  simulations/
    simulations.module.ts
    simulations.controller.ts
    simulations.service.ts
    dto/
      create-simulation.dto.ts
      simulation-response.dto.ts

    engine/
      engine.module.ts
      engine.service.ts
      simulation-engine.port.ts
      types/
        expression.enum.ts
        matrix.types.ts
        engine-context.types.ts
      expressions/
        consumption.ts
        acr.expression.ts
        acl.expression.ts
        economy.expression.ts
        price.expression.ts
        commission.expression.ts
      helpers/
        rounding.ts
        input.ts

  health/
    health.controller.ts
    health.module.ts

---

## Engine (engine.service + expressions)

**Objetivo:** Calcular a matriz mês a mês (ExpressionEnum → monthIndex → Decimal) e gerar `EngineOutput` com `results[]` por UC. O engine é isolado em `src/simulations/engine/` e injetado via porta `SimulationEngine`.

**Performance e desenho:** [ENGINE-PERFORMANCE.md](ENGINE-PERFORMANCE.md). **Implementação (arquivos, cálculos, fluxos):** [ENGINE-IMPLEMENTATION.md](ENGINE-IMPLEMENTATION.md).

### Arquivos principais

| Arquivo | Responsabilidade |
|--------|-------------------|
| `engine.service.ts` | Implementação do motor: `run(EngineInput) → EngineOutput`, `getVersion()`. Atualmente stub com valores determinísticos por mês. |
| `simulation-engine.port.ts` | Porta `SimulationEngine`: `run`, `getVersion`. Token `SIMULATION_ENGINE` para injeção. |
| `engine.module.ts` | Registra `EngineService` e fornece `SIMULATION_ENGINE`; exporta para uso em `SimulationsService`. |

### Tipos (`types/`)

| Arquivo | Conteúdo |
|--------|----------|
| `expression.enum.ts` | `ExpressionEnum`: ACR, ACL, EL_PRICE_COST, COMMISSION_TOTAL. Define as chaves da matriz de expressões. |
| `matrix.types.ts` | `SimulationMatrix` = expression → monthIndex → string; `EngineInput` (horizonMonths, includeMatrix, simulationConfigs, consumerUnits); `MonthResult`, `UcResult`, `EngineOutput`. |
| `engine-context.types.ts` | `EngineContext` (tarifas, tributos, fatores); `buildEngineContext(simulationConfigs)` para resolver configs em números. |

### engine.service.ts (detalhe)

- **Entrada:** `EngineInput` — horizonMonths, includeMatrix, productId, optionCd, energyType, simulationConfigs, consumerUnits (ucId, state, categoryCd, cp[], cfp[], dp, dfp).
- **Saída:** `EngineOutput` — `results: UcResult[]`; `matrix?` apenas quando `includeMatrix === true` (dados da primeira UC).
- **Comportamento:** Resolve `EngineContext` de simulationConfigs; para cada UC expande dp/dfp, executa expressões (consumption → acr → acl → economy → price → commission), monta `MonthResult[]` com rounding; opcionalmente preenche matrix.
- **Versão:** `1.0.0`.

### expressions/

- **consumption.ts:** C_m, C_loss_m (vetorizado).
- **acr.expression.ts:** ACR_m (mercado cativo) conforme `docs/calcs/01-formulas-calculo-final.md` §3.
- **acl.expression.ts:** ACL_m (EXP_m, divisor, subvenções, encargos ESS/EER e energia de mercado) conforme `docs/calcs/01-formulas-calculo-final.md` §4.
- **economy.expression.ts:** Economia_m = ACR − ACL e economia do cliente conforme `docs/calcs/01-formulas-calculo-final.md` §5–6.
- **price.expression.ts:** Preco_m (preço médio = Receita_m / C_loss_m) conforme `docs/calcs/01-formulas-calculo-final.md` §7 e `docs/calcs/03-formulas-explicacao-ceo.md` §6.
- **commission.expression.ts:** comissão total/partner/closer sobre economia.
- Cálculos em `number[]`; saída em string via `helpers/rounding.ts`.

### Fluxo de dados

1. `SimulationsService` chama `SimulationEngine.run(input)` com `includeMatrix` do DTO.
2. Engine constrói `EngineContext`; para cada UC expande dp/dfp, executa pipeline de expressões (vetorizado), monta `MonthResult[]` e opcionalmente matrix (primeira UC).
3. `EngineOutput.results` (e `matrix` se solicitado) compõem o payload da API e o `responsePayload` persistido.

---

## Key Concepts (Domain)
- **SimulationRun** (simulação):
  - Armazena requestPayload/responsePayload (JSON); expiresAt define TTL.
  - **Status** (fluxo assíncrono): `RECEIVED` → `QUEUED` → `PROCESSING` → `COMPLETED` ou `FAILED`. Legado: `SUCCESS` equivale a concluído com sucesso.
  - Campos de tempo: createdAt, updatedAt, startedAt (início do processamento), finishedAt (término).
  - engineVersion para evolução; idempotencyKey para idempotência do POST.
  - Histórico de status em `SimulationStatusHistory`; eventos em `SimulationEvent` (para auditoria e webhooks).
- **Webhooks**: inscrições por cliente (`WebhookSubscription`: targetUrl, secret, events[], isActive); cada entrega registrada em `WebhookDeliveryAttempt` (payload, responseStatus, retries, nextRetryAt).
- **Expression Engine**:
  - calculates a matrix:
    ExpressionEnum -> (monthIndex -> Decimal)
  - results are derived into a monthly summary for API consumers
- Month-by-month:
  - horizonMonths is the authoritative length
  - cp/cfp arrays must match horizonMonths
  - dp/dfp can be scalar or array (expand to horizonMonths)

---

## Database (PostgreSQL)

### Tabelas

1) **api_clients**
   - id, name, isActive, createdAt, updatedAt

2) **api_keys**
   - id, clientId, name, prefix, keyHash, scopes[], isActive, expiresAt, lastUsedAt, createdAt, updatedAt

3) **simulation_runs**
   - id, clientId, apiKeyId
   - status (RECEIVED | QUEUED | PROCESSING | COMPLETED | FAILED; legado: SUCCESS)
   - engineVersion, requestPayload (jsonb), responsePayload (jsonb), errorPayload (jsonb)
   - expiresAt, idempotencyKey (optional, unique)
   - startedAt, finishedAt (quando o worker iniciou/finalizou)
   - createdAt, updatedAt

4) **simulation_status_history**
   - id, runId (FK simulation_runs), status, createdAt  
   - Histórico de mudanças de status por simulação.

5) **simulation_events**
   - id, runId (FK simulation_runs), eventName, payload (jsonb), createdAt  
   - Eventos para auditoria e disparo de webhooks (ex.: simulation.completed).

6) **webhook_subscriptions**
   - id, clientId (FK api_clients), targetUrl, secret, events (text[]), isActive, createdAt, updatedAt  
   - Inscrições de webhook por cliente; secret usado para HMAC (não retornar em texto puro na API).

7) **webhook_delivery_attempts**
   - id, webhookId (FK webhook_subscriptions), simulationId (FK simulation_runs, opcional)
   - eventName, payload (jsonb), responseStatus, responseBody (text), attemptNumber
   - deliveredAt, failedAt, nextRetryAt, status (pending | delivered | failed), createdAt  
   - Registro de cada tentativa de entrega para retry e auditoria.

### Índices

- api_keys(client_id), api_keys(prefix)
- simulation_runs(expires_at), simulation_runs(client_id, created_at), simulation_runs(idempotency_key), simulation_runs(status)
- simulation_status_history(run_id), simulation_events(run_id), simulation_events(event_name)
- webhook_subscriptions(client_id)
- webhook_delivery_attempts(webhook_id), webhook_delivery_attempts(simulation_id), webhook_delivery_attempts(status, next_retry_at)

### Prisma

- Usar campos Prisma Decimal e Json quando aplicável.
- Nunca armazenar API keys em texto puro; secret de webhook é armazenado para assinatura HMAC e não deve ser exposto na API.

### Migrations

- `prisma/migrations/20250222000000_init/migration.sql` — cria api_clients, api_keys, simulation_runs.
- `prisma/migrations/20250306120000_add_async_simulation_status_and_webhooks/migration.sql` — adiciona em simulation_runs: updated_at, started_at, finished_at e índice em status; cria simulation_status_history, simulation_events, webhook_subscriptions, webhook_delivery_attempts.

Aplicar com `npx prisma migrate deploy` (ou `prisma migrate dev` em desenvolvimento).

---

## Docker
- Dockerfile (multi-stage) for production
- docker-compose for dev:
  - postgres service
  - api service (runs prisma migrate deploy on start)

---

## AWS (Deployment)
Primary target: EC2 + Docker
- EC2 Ubuntu
- Nginx reverse proxy (80/443) -> app (3000)
- Database: Prefer RDS PostgreSQL
- Secrets: SSM Parameter Store or Secrets Manager
- Logs: CloudWatch agent (optional) or container logs

Optional later: ECS Fargate
- ALB + HTTPS
- Task definition with NestJS container
- CloudWatch logs
- RDS PostgreSQL

---

## Non-functional requirements
- Security:
  - API key auth, hashed storage, optional rate limit
- Precision:
  - Use decimal types for money and percent in API/output; no float in exposed values. Engine internals: see [ENGINE-PERFORMANCE.md](ENGINE-PERFORMANCE.md) (number in core, string on output).
- Observability:
  - health endpoint
  - requestId in logs
- Data retention:
  - TTL enforced by expiresAt
  - scheduled cleanup of expired runs
