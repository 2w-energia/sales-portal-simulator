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
      types/
        expression.enum.ts
        matrix.types.ts
      expressions/
        acr.expression.ts
        acl.expression.ts
        el-price-cost.expression.ts
        commission-total.expression.ts
        ...
      helpers/
        decimal.ts
        rounding.ts

  health/
    health.controller.ts
    health.module.ts

---

## Key Concepts (Domain)
- SimulationRun:
  - stores requestPayload/responsePayload (JSON)
  - expiresAt defines TTL
  - status SUCCESS/FAILED
  - engineVersion for evolution
- Expression Engine:
  - calculates a matrix:
    ExpressionEnum -> (monthIndex -> Decimal)
  - results are derived into a monthly summary for API consumers
- Month-by-month:
  - horizonMonths is the authoritative length
  - cp/cfp arrays must match horizonMonths
  - dp/dfp can be scalar or array (expand to horizonMonths)

---

## Database (PostgreSQL)
Tables:
1) api_clients
  - id, name, isActive, timestamps
2) api_keys
  - id, clientId, name, prefix, keyHash, scopes[], isActive, expiresAt, lastUsedAt
3) simulation_runs
  - id, clientId, apiKeyId
  - status, engineVersion
  - requestPayload (jsonb)
  - responsePayload (jsonb)
  - errorPayload (jsonb)
  - expiresAt, createdAt
  - idempotencyKey (optional)

Indexes:
- api_keys(client_id), api_keys(prefix)
- simulation_runs(expires_at), simulation_runs(client_id, created_at), simulation_runs(idempotency_key)

Prisma:
- Use Prisma Decimal and Json fields.
- Never store plaintext API keys.

Migrations:
- `prisma/migrations/20250222000000_init/migration.sql` — creates api_clients, api_keys, simulation_runs with FKs and indexes. Apply with `npx prisma migrate deploy` (or `prisma migrate dev` in development).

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
  - Use decimal types for money and percent
- Observability:
  - health endpoint
  - requestId in logs
- Data retention:
  - TTL enforced by expiresAt
  - scheduled cleanup of expired runs
