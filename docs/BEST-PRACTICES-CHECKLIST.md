# Checklist — Melhores práticas (NestJS, Prisma, Clean Code, Clean Architecture)

Análise do projeto em relação às documentações NestJS, Prisma + NestJS, Clean Code e Clean Architecture, com itens já atendidos e adaptações sugeridas.

---

## O que já está alinhado

### NestJS
- [x] **PrismaService** estende `PrismaClient` e implementa `OnModuleInit` / `OnModuleDestroy` (connect/disconnect), conforme receita Prisma + NestJS.
- [x] **PrismaModule** global; serviços injetam `PrismaService` em vez de usar `PrismaClient` diretamente.
- [x] **Controllers finos**: apenas delegam para serviços e tratam HTTP (status, exceções).
- [x] **ValidationPipe** global com `whitelist`, `forbidNonWhitelisted`, `transform`.
- [x] **Guards** para autenticação (ApiKeyGuard); uso de `@UseGuards(ApiKeyGuard)` nos controllers que precisam.
- [x] **ConfigModule** com `load` e `validationSchema` (Joi) para variáveis de ambiente.
- [x] **Módulos** por domínio (Auth, Simulations, Health, Prisma) com exports explícitos.

### Prisma + NestJS
- [x] Abstração do acesso a dados em serviço (SimulationsService usa PrismaService), não no controller.
- [x] Uso de tipos gerados pelo Prisma nos dados persistidos (JSON, UUID, etc.).

### Clean Code
- [x] **Nomes significativos**: métodos com verbos (`create`, `findById`, `validateKey`, `getVersion`, `run`); DTOs e tipos com substantivos/frases claras.
- [x] **Classes como substantivos**: `SimulationsService`, `ApiKeysService`, `EngineService`, `PrismaService`.
- [x] **Comentários apenas onde agregam**: JSDoc em `validateKey`, `hashKey`, `getPrefix` e no stub do engine; resto do código autoexplicativo.
- [x] **Funções pequenas e com uma responsabilidade** nos serviços (ex.: `toResponseDto`, `validateHorizonAndArrays`, `serializeMatrix`).

### Clean Architecture (respeitado na estrutura atual)
- [x] **Engine isolado**: regras de simulação em `simulations/engine`, consumidas pelo service.
- [x] **Fluxo Controller → Service → Engine / Prisma**: sem lógica de negócio no controller.
- [x] **DTOs na borda**: entrada/saída da API definidas em DTOs; engine usa tipos próprios (`EngineInput`, `EngineOutput`).

---

## Itens já implementados (feito)

| # | Item | O que foi feito |
|---|------|-----------------|
| 1.1 | Tipar o request no controller | Criado `src/auth/auth.types.ts` com `RequestWithAuth`; controller e service passaram a usar essa tipagem (sem cast). |
| 1.2 | Health: extrair lógica para HealthService | Criado `HealthService` com `check()` em `src/health/health.service.ts`; controller delega para o service. |
| 1.3 | Registrar 429 no Swagger | `@ApiResponse({ status: 429, description: 'Too many requests (rate limit)' })` em POST e GET de `/v1/simulations`. |
| 2.2 | Uso de transação em `create` | `SimulationRunRepository.runInTransaction` com `findUniqueByIdempotencyKey` + `create` atômicos no fluxo de criação. |
| 3.1 | Remover comentário óbvio | Removido comentário `// set after insert`; uso de constante `RESPONSE_ID_PLACEHOLDER`. |
| 3.2 | Constantes com significado | `DEFAULT_TTL_DAYS`, `RESPONSE_ID_PLACEHOLDER` em `simulations.service.ts`. |
| 3.3 | Evitar `!` em `responsePayload!` | Em `SimulationsService.create`, adicionada checagem `if (!responsePayload) throw new InternalServerErrorException(...)` antes do `create`; retorno sem non-null assertion. |
| 4.1 | Ports para persistência | Interface `SimulationRunRepository` e `PrismaSimulationRunRepository` em `src/simulations/repository/`; service injeta a porta. |
| 4.3 | Engine como porta | Interface `SimulationEngine` em `simulation-engine.port.ts`; `EngineService` implementa; service injeta via `SIMULATION_ENGINE`. |
| 5.1 | Pepper em produção | Em `env.validation.ts`, `API_KEY_PEPPER` obrigatório em produção via `Joi.when('NODE_ENV', { is: 'production', then: Joi.string().min(1).required() })`. |
| 5.2 | RequestId / correlação | `RequestIdMiddleware` (header `X-Request-Id`) e `LoggingInterceptor` (log estruturado JSON com requestId) em `src/common/`. |

---

## Checklist de adaptações sugeridas

### 1. NestJS / manutenibilidade

| # | Item | Prioridade | Descrição | Status |
|---|------|------------|-----------|--------|
| 1.1 | **Tipar o request no controller** | Média | Definir interface `RequestWithAuth` e usá-la no controller e no service. | ✅ Feito |
| 1.2 | **Health: extrair lógica para HealthService** | Baixa | Criar `HealthService` com método `check()` que retorna `{ status, database }` e injetar no controller. | ✅ Feito |
| 1.3 | **Registrar exceções HTTP no Swagger** | Baixa | Documentar respostas 429 (Throttler) nos endpoints protegidos. | ✅ Feito |

### 2. Prisma + NestJS

| # | Item | Prioridade | Descrição | Status |
|---|------|------------|-----------|--------|
| 2.1 | **Driver adapter (opcional)** | Baixa | Só considerar adapter se houver requisito explícito (pooling, serverless). | Pendente |
| 2.2 | **Uso de transação em `create`** | Média | Quando houver múltiplas escritas atômicas, usar transação (idempotency + create atômicos). | ✅ Feito |

### 3. Clean Code

| # | Item | Prioridade | Descrição | Status |
|---|------|------------|-----------|--------|
| 3.1 | **Remover comentário óbvio** | Baixa | Em `simulations.service.ts`, substituir ou remover o comentário `id: '', // set after insert`. | ✅ Feito |
| 3.2 | **Constantes com significado** | Baixa | Manter qualquer “magic number” restante em constantes nomeadas. | ✅ Feito |
| 3.3 | **Evitar `!` em `responsePayload!`** | Média | Garantir `responsePayload` com checagem antes do `create`; retorno sem non-null assertion. | ✅ Feito |

### 4. Clean Architecture (evolução opcional)

| # | Item | Prioridade | Descrição | Status |
|---|------|------------|-----------|--------|
| 4.1 | **Ports para persistência** | Baixa | Definir `SimulationRunRepository` (interface) e `PrismaSimulationRunRepository`. | ✅ Feito |
| 4.2 | **Domínio explícito** | Baixa | Entidades de domínio em camada `domain/` quando as regras e invariantes crescerem. | Pendente (opcional) |
| 4.3 | **Engine como porta** | Baixa | Interface `SimulationEngine` com `run(input)`; `EngineService` como implementação. | ✅ Feito |

### 5. Segurança e configuração

| # | Item | Prioridade | Descrição | Status |
|---|------|------------|-----------|--------|
| 5.1 | **Pepper em produção** | Alta | Garantir que `API_KEY_PEPPER` seja obrigatório em produção em `env.validation.ts`. | ✅ Feito |
| 5.2 | **RequestId / correlação** | Média | Middleware ou interceptor que atribui `requestId` por request e o inclui em logs. | ✅ Feito |

---

## Resumo de prioridades

- **Já feito:** 1.1, 1.2, 1.3, 2.2, 3.1, 3.2, 3.3, 4.1, 4.3, 5.1, 5.2.
- **Opcional / quando o domínio crescer:** 4.2 (domínio explícito em camada `domain/`).
- **Opcional / só se houver requisito:** 2.1 (driver adapter Prisma).

---

## Referências

- [NestJS – First steps](https://docs.nestjs.com/first-steps)
- [NestJS – Prisma (recipe)](https://docs.nestjs.com/recipes/prisma)
- [Clean Code](https://frc3624wiki.readthedocs.io/en/latest/docs/software/advanced/read/CleanCode.html) (naming, comments, small functions)
- Clean Architecture: camadas (domain, application, adapters), dependência em direção ao domínio, portas e adapters.
