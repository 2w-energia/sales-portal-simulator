Com base no **BEST-PRACTICES-CHECKLIST.md**, no **CODEMAP.md**, **CONTRACT.md**, **SETUP.md**, **README.md** e no uso atual do Swagger, segue a **lista de prioridades** e o status após implementação.

---

# Lista de prioridades — Energy Simulator API

## Já atendido (referência)

- **1.1** — Request tipado no controller (`RequestWithAuth`)
- **3.3** — Sem `responsePayload!` (checagem antes do `create`)
- **5.1** — Pepper obrigatório em produção (`env.validation.ts`)

---

## Prioridade 1 — Observabilidade e operação ✅ Implementado

| # | Item | Descrição | Justificativa |
|---|------|-----------|----------------|
| **5.2** | RequestId / correlação | Middleware ou interceptor que atribui `requestId` por request e o inclui em logs | CODEMAP e regras do projeto exigem "requestId em logs"; essencial para debug e suporte em produção. |

**Feito:** `RequestIdMiddleware` (gera ou propaga `X-Request-Id`), `LoggingInterceptor` (log estruturado JSON com `requestId`, `method`, `url`, `statusCode`, `durationMs`). Header de resposta `X-Request-Id` para correlação cliente-servidor.

---

## Prioridade 2 — Consistência e integridade ✅ Implementado

| # | Item | Descrição | Justificativa |
|---|------|-----------|----------------|
| **2.2** | Transação em `create` | Usar transação para idempotência + create atômico | Garante consistência do `SimulationRun` e evita race em idempotency key. |

**Feito:** `SimulationsService.create` passou a usar `SimulationRunRepository.runInTransaction`: dentro da transação, `findUniqueByIdempotencyKey` e `create` são atômicos.

---

## Prioridade 3 — Manutenibilidade e documentação ✅ Implementado

| # | Item | Descrição | Justificativa |
|---|------|-----------|----------------|
| **1.2** | Health: extrair lógica para HealthService | Criar `HealthService` com `check()` retornando `{ status, database }` e injetar no controller | Mantém controller fino e centraliza lógica de health (alinhado ao checklist NestJS). |
| **1.3** | Registrar 429 no Swagger | Documentar resposta 429 (Throttler) nos endpoints protegidos | Throttler já está no projeto; CONTRACT/README falam em rate limiting. |

**Feito:** `HealthService` criado em `src/health/health.service.ts`; controller delega para o service. `@ApiResponse({ status: 429, ... })` em POST e GET de `/v1/simulations`.

---

## Prioridade 4 — Clean Code ✅ Implementado

| # | Item | Descrição | Justificativa |
|---|------|-----------|----------------|
| **3.1** | Remover comentário óbvio | Em `simulations.service.ts`, remover ou reescrever o comentário `id: '', // set after insert` | Reduz ruído e mantém código autoexplicativo. |
| **3.2** | Constantes com significado | Colocar "magic numbers" restantes em constantes nomeadas | Melhora legibilidade e manutenção. |

**Feito:** Comentário removido; constantes `DEFAULT_TTL_DAYS`, `RESPONSE_ID_PLACEHOLDER` e uso delas no service.

---

## Prioridade 5 — Evolução de arquitetura ✅ Implementado (4.1 e 4.3)

| # | Item | Descrição | Justificativa |
|---|------|-----------|----------------|
| **4.1** | Porta para persistência | Definir `SimulationRunRepository` (interface) e `PrismaSimulationRunRepository` | Desacopla domínio do Prisma e facilita testes e futuras trocas de persistência. |
| **4.3** | Engine como porta | Interface `SimulationEngine` com `run(input)`; `EngineService` como implementação | CODEMAP já trata o engine como isolado; formalizar como porta deixa a regra de simulação desacoplada. |
| **4.2** | Domínio explícito | Entidades de domínio em camada `domain/` quando regras e invariantes crescerem | Útil quando houver mais regras de negócio e validações de domínio além do engine atual. |

**Feito:** `SimulationRunRepository` + `SimulationRunTransaction` em `src/simulations/repository/`; `PrismaSimulationRunRepository` implementa com `runInTransaction`. Interface `SimulationEngine` em `src/simulations/engine/simulation-engine.port.ts`; `EngineService` implementa. **4.2** permanece opcional (sem camada `domain/` por enquanto).

---

## Prioridade 6 — Opcional / só se houver requisito explícito

| # | Item | Descrição | Justificativa |
|---|------|-----------|----------------|
| **2.1** | Driver adapter (Prisma) | Considerar adapter apenas se houver necessidade de pooling específico ou ambiente serverless | Checklist e CODEMAP não exigem; deixar para demanda futura. |

---

## Resumo executivo

- **Implementado (prioridades 1–5):** 5.2, 2.2, 1.2, 1.3, 3.1, 3.2, 4.1, 4.3.
- **Opcional / quando o domínio crescer:** 4.2 (domínio explícito).
- **Próxima prioridade (opcional):** **2.1** — Driver adapter (Prisma), somente se surgir requisito explícito (pooling, serverless, etc.). Não há mais itens obrigatórios do checklist pendentes.

Essa ordem respeita o checklist, o CODEMAP, o CONTRACT, SETUP/README e o Swagger.
