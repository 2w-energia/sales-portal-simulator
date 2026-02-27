# Plano de testes do engine (níveis 1 a 5)

Baseado no arquivo `docs/swagger-example.json` e nos testes unitários existentes do engine.

---

## Estado atual

- **Jest + ts-jest** configurados (`jest.config.js`).
- Suites e testes do engine:
  - Unit tests em `src/simulations/engine/**/*.spec.ts`.
  - Total atual: **48 testes / 10 suites**.

---

## Fase 0 — Preparação (fixtures + utils)

### O que foi criado

- `test/fixtures/engine/swagger-example.json` — cópia de `docs/swagger-example.json`.
- `test/utils/readFixture.ts` — `readJsonFixture<T>(relativePath)`.
- `test/fixtures/engine/acl-case-1.json`, `acl-case-2.json`, `acl-case-3.json` — casos mínimos com **expectedAcl** congelado.

### Resultado esperado

- Fixtures versionadas.
- Leitura de fixture simples e reutilizável.

---

## Fase 1 — Nível 1 (Unit com expected numérico)

### ACL (prioridade)

- Arquivo: `src/simulations/engine/expressions/acl.expression.spec.ts`
- Foram adicionados **3 casos determinísticos** lendo fixtures `acl-case-*.json`.

**Resultado esperado**:
- `computeAcl(...)` retorna valores `toBeCloseTo(expectedAcl[i])` para cada mês do fixture.

---

## Fase 2 — Nível 2 (Integration invariants no EngineService.run)

- Arquivo: `src/simulations/engine/engine.service.spec.ts`

### Invariantes adicionadas

- Para meses amostrados:
  - `economyValue ≈ acr - acl` (tolerância por rounding a 2 decimais)
  - `discountPercent == (DISCOUNT_PCT*100).toFixed(2)`
  - `commissionPartner + commissionCloser ≈ commissionTotal`
- Caso adicional:
  - quando `economyValue < 0` ⇒ comissões devem ser `0.00`.

**Resultado esperado**:
- Testes passam tanto com `includeMatrix=false` quanto `includeMatrix=true` (quando aplicável).

---

## Fase 3 — Nível 3 (Golden test com swagger-example)

- Arquivo: `test/engine/swagger-example.golden.spec.ts`

### O que valida

- Usa o fixture `engine/swagger-example.json`.
- Extrai o JSON do bloco `-d '{ ... }'`.
- Roda `EngineService.run()` direto.
- Valida:
  - shape básico (`results.length`, `months.length`)
  - ausência de `"NaN"`/`"Infinity"` nos campos string
  - invariantes: `economy≈acr-acl`, split de comissão.

**Resultado esperado**:
- O teste passa mesmo que os valores finais sejam baixos/altos; o foco é **contrato + invariantes + finitude**.

---

## Fase 4 — Nível 4 (Property-based) — fast-check

- Arquivo: `test/engine/property/engine.properties.spec.ts`

### Propriedades

- Output do engine não contém NaN/Infinity.
- `economy≈acr-acl` para inputs válidos.
- Split de comissão consistente.

**Resultado esperado**:
- Suite passa com `numRuns=50` (CI friendly).

---

## Fase 5 — Nível 5 (Performance regression) — benchmark

- Script: `scripts/bench-engine.ts`
- NPM script: `npm run bench:engine`

### Cenários

1. 1 UC, N=84, includeMatrix=false
2. 20 UCs, N=84, includeMatrix=false
3. 20 UCs, N=84, includeMatrix=true

### Métricas

- `avg_ms`, `p95_ms`, `min_ms`, `max_ms` (10 execuções por cenário).

**Resultado esperado**:
- Comando roda local sem DB e imprime métricas.

---

## Comandos

- Testes: `npm test`
- Bench: `npm run bench:engine`
