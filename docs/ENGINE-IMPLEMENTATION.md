# Engine — Arquivos, cálculos e fluxos

Documentação da implementação do engine de simulação (branch `feature/engine`). Referência: [formulas_final.md](calcs/formulas_final.md), [formulas_organizacao.md](calcs/formulas_organizacao.md), [ENGINE-PERFORMANCE.md](ENGINE-PERFORMANCE.md), [CONTRACT.md](CONTRACT.md).

---

## 1. Arquivos

### 1.1 Engine (src/simulations/engine/)

| Arquivo | Descrição |
|--------|------------|
| **engine.service.ts** | Orquestrador: recebe `EngineInput`, monta contexto, para cada UC expande dp/dfp, chama expressões em sequência, monta `MonthResult[]` e opcionalmente `matrix`. |
| **simulation-engine.port.ts** | Porta `SimulationEngine` (run, getVersion) e token de injeção. |
| **engine.module.ts** | Módulo Nest: registra e exporta `EngineService` e `SIMULATION_ENGINE`. |

### 1.2 Tipos (engine/types/)

| Arquivo | Descrição |
|--------|------------|
| **matrix.types.ts** | `EngineInput`, `EngineOutput`, `MonthResult`, `UcResult`, `SimulationMatrix` (expression → monthIndex → string). |
| **expression.enum.ts** | `ExpressionEnum`: ACR, ACL, ECONOMY, DISCOUNT_PERCENT, PRICE, COMMISSION_*. |
| **engine-context.types.ts** | `EngineContext`: tarifas, tributos e fatores (discountPct, lossFactor, icms, cofins, incentivo, tusdP/teP/encargos, etc.). `buildEngineContext(configs)` resolve `simulationConfigs` para números. |

### 1.3 Helpers (engine/helpers/)

| Arquivo | Descrição |
|--------|------------|
| **rounding.ts** | `roundToFixed(value, decimals)`, `roundToFixedOrNull(value)` — saída em string com 2 decimais (política numérica). |
| **input.ts** | `expandToArray(value, N)`: expande `dp`/`dfp` escalar ou array para `number[]` de tamanho N. |

### 1.4 Expressões (engine/expressions/)

| Arquivo | Fórmula / responsabilidade |
|--------|----------------------------|
| **consumption.ts** | `consumptionTotal(cp, cfp)` → C_m; `consumptionWithLoss(C, lossFactor)` → C_loss_m. |
| **acr.expression.ts** | `computeAcr(cp, cfp, dp, dfp, ctx)` → ACR_m = (dp*TUSD_p + dfp*TUSD_fp) + (cp*TE_p + cfp*TE_fp) + encargos + GenCost. |
| **acl.expression.ts** | `computeAcl(...)` → EXP_m, divisor, ACL_base, Sub_PIS, Sub_ICMS, ACL_m. |
| **economy.expression.ts** | `computeEconomy(acr, acl)` → Economia_m = ACR_m - ACL_m; `discountPercentForDisplay(d)` → d*100. |
| **price.expression.ts** | `computePrice(acr, acl, cLoss, ctx)` → Preco_m = ((ACR*(1-d)-ACL-Outros)/C_loss)*(1-ICMS). |
| **commission.expression.ts** | `computeCommissionTotal(economy, pct)`, `computeCommissionPartner(total, share)`, `computeCommissionCloser(total, share)` — comissão sobre economia (ex.: 10%), divisão 60%/40%. |

---

## 2. Cálculos (referência às fórmulas)

- **Consumo:** C_m = cp_m + cfp_m; C_loss_m = C_m · (1 + loss).  
  Fonte: formulas_final.md §3.1.

- **ACR_m:** (dp_m·TUSD_p + dfp_m·TUSD_fp) + (cp_m·TE_p + cfp_m·TE_fp) + (cp_m·Encargos_p + cfp_m·Encargos_fp) + GenCost_m.  
  Fonte: formulas_final.md §4.

- **ACL_m:** EXP_m conforme §5.1; Divisor = (1−ICMS) − COFINS·(1−ICMS); ACL_base,m = EXP_m/Divisor; Sub_PIS,m e Sub_ICMS,m conforme §5.3; ACL_m = ACL_base + Sub_PIS + Sub_ICMS.  
  Fonte: formulas_final.md §5.

- **Economia_m:** ACR_m − ACL_m.  
  Fonte: formulas_final.md §6.

- **Preço (fixo):** Preco_m = ((ACR_m·(1−d) − ACL_m − Outros_m) / C_loss_m) · (1−ICMS).  
  Fonte: formulas_final.md §8.3.

- **Comissão:** total = percentual sobre economia; partner/closer = 60%/40% do total (regra atual).

- **Desconto exibido:** discountPercent = d · 100 (constante por mês).

---

## 3. Fluxos

### 3.1 Fluxo geral (POST /v1/simulations)

1. Controller recebe `CreateSimulationDto` (inclui `includeMatrix`).
2. `SimulationsService.create()` valida horizonMonths e tamanho de cp/cfp.
3. Chama `engine.run(EngineInput)` com `includeMatrix: dto.includeMatrix`.
4. Engine:
   - Constrói `EngineContext` via `buildEngineContext(simulationConfigs)` (uma vez por request).
   - Para cada UC:
     - Expande `dp`/`dfp` para `number[]` de tamanho N.
     - Calcula em vetores: C, cLoss, acr, acl, economy, price, commissionTotal, commissionPartner, commissionCloser.
     - Monta `MonthResult[]` (roundToFixed para string).
     - Se `includeMatrix` e primeira UC: monta `SimulationMatrix` (expression → monthIndex → string).
   - Retorna `EngineOutput { results, matrix? }`.
5. Service monta `responsePayload` (results sempre; matrix só se `includeMatrix`); persiste e retorna.

### 3.2 Modos de execução

- **SUMMARY** (`includeMatrix === false`): engine não preenche `matrix`; apenas `results[].months[]` com acr, acl, price, discountPercent, economyValue, commissions.
- **MATRIX** (`includeMatrix === true`): engine preenche `matrix` (dados da primeira UC) para auditoria; response e, se persistido, responsePayload incluem matrix.

### 3.3 Política numérica

- **Core:** todos os cálculos em `number` e arrays `number[]` (vetorizado por mês).
- **Saída:** valores monetários e percentuais em `string` com 2 decimais (`roundToFixed` / `roundToFixedOrNull`).
- **Matrix:** quando presente, valores já em string (não usa Decimal no engine).

---

## 4. Integração com a API

- **Request:** `includeMatrix` opcional (default false) já documentado no DTO e Swagger.
- **Response:** `matrix` opcional em `SimulationResponseDto`; presente quando `includeMatrix === true`.
- **Persistência:** `responsePayload` inclui matrix somente quando foi solicitada; evita JSON desnecessário quando não pedido.

---

## 5. Referências

- [CODEMAP.md](CODEMAP.md) — estrutura do projeto e engine.
- [ENGINE-PERFORMANCE.md](ENGINE-PERFORMANCE.md) — modos, política numérica, limites, checklist.
- [CONTRACT.md](CONTRACT.md) — contrato da API.
- [calcs/01-formulas-calculo-final.md](calcs/01-formulas-calculo-final.md) — fórmulas matemáticas oficiais (fonte da verdade).
- [calcs/02-formulas-evolucao-projeto.md](calcs/02-formulas-evolucao-projeto.md) — histórico e motivação dos ajustes.
- [calcs/03-formulas-explicacao-ceo.md](calcs/03-formulas-explicacao-ceo.md) — explicação de negócio.
