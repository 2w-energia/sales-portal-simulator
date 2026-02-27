# Engine — Testes unitários

Este documento descreve os testes unitários criados para o engine, o que cada arquivo valida e o **resultado esperado**.

Para executar:

```bash
npm test
```

Resultado esperado: **todos os testes passando**.

---

## 1. Helpers

### `src/simulations/engine/helpers/input.spec.ts`

- **Alvo**: `expandToArray(value, N)` (`src/simulations/engine/helpers/input.ts`)
- **O que testa**:
  - **Escalar → array**: expande um `number` para um array de tamanho N com o mesmo valor.
  - **Array do tamanho certo**: quando `value.length === N`, retorna a **mesma referência** (sem cópia).
  - **Array tamanho diferente**:
    - se menor: completa com o último valor
    - se maior: trunca
  - **Array vazio**: retorna array N preenchido com 0.
- **Retorno esperado**:
  - Arrays exatamente iguais aos esperados nos `expect(...).toEqual([...])`.

### `src/simulations/engine/helpers/rounding.spec.ts`

- **Alvo**: `roundToFixed`, `roundToFixedOrNull` (`src/simulations/engine/helpers/rounding.ts`)
- **O que testa**:
  - `roundToFixed`:
    - arredonda para **2 decimais** por padrão
    - aceita `decimals` customizado
    - valores não-finitos retornam **"0.00"**
  - `roundToFixedOrNull`:
    - arredonda números finitos
    - retorna **null** para `null`/`undefined`
    - retorna **null** para `NaN`/`Infinity`
    - aceita `decimals` customizado
- **Retorno esperado**:
  - Strings formatadas como `"10.12"`, `"0.00"` etc., ou `null` nos casos previstos.

---

## 2. Resolução de contexto (`simulationConfigs`)

### `src/simulations/engine/types/engine-context.types.spec.ts`

- **Alvo**: `buildEngineContext(configs)` (`src/simulations/engine/types/engine-context.types.ts`)
- **O que testa**:
  - Sem configs (`undefined` ou `[]`) → retorna `DEFAULT_ENGINE_CONTEXT`.
  - Chaves conhecidas são parseadas para `number` (ex.: ICMS, COFINS, DISCOUNT_PCT, LOSS_FACTOR, TUSD_*).
  - Chaves desconhecidas são ignoradas.
  - Valores inválidos viram 0.
  - Fallback de encargo: se `TUSD_ENC_*` não vier, usa `TUSD_*`.
  - Se `TUSD_ENC_*` vier explicitamente, não faz fallback por cima.
- **Retorno esperado**:
  - Um `EngineContext` com os campos numéricos preenchidos conforme os `expect(ctx.<campo>).toBe(...)`.

---

## 3. Expressões (cálculos puros)

### `src/simulations/engine/expressions/consumption.spec.ts`

- **Alvo**: `consumptionTotal`, `consumptionWithLoss` (`src/simulations/engine/expressions/consumption.ts`)
- **O que testa**:
  - `consumptionTotal`: soma `cp[m] + cfp[m]` para cada mês.
  - `consumptionWithLoss`: multiplica por `(1 + lossFactor)`.
- **Retorno esperado**:
  - Vetores com valores corretos (comparação direta ou `toBeCloseTo` para floats).

### `src/simulations/engine/expressions/acr.expression.spec.ts`

- **Alvo**: `computeAcr` (`src/simulations/engine/expressions/acr.expression.ts`)
- **O que testa**:
  - Fórmula do ACR: demanda (dp/dfp × TUSD) + energia (cp/cfp × TE) + encargos + genCost.
  - Inclusão de encargos quando configurado.
- **Retorno esperado**:
  - Valores numéricos por mês batendo com os cálculos manuais (validados com `toBeCloseTo`).

### `src/simulations/engine/expressions/acl.expression.spec.ts`

- **Alvo**: `computeAcl` (`src/simulations/engine/expressions/acl.expression.ts`)
- **O que testa**:
  - Retorna array do mesmo tamanho do input.
  - Com impostos zerados (`icms=0`, `cofins=0`) não gera resultados inválidos.
  - Não produz `NaN` (divisor seguro).
- **Retorno esperado**:
  - `result.length` igual ao horizonte.
  - `result[m]` finito (`Number.isFinite(...) === true`).

### `src/simulations/engine/expressions/economy.expression.spec.ts`

- **Alvo**: `computeEconomy`, `discountPercentForDisplay` (`src/simulations/engine/expressions/economy.expression.ts`)
- **O que testa**:
  - `computeEconomy`: ACR − ACL mês a mês, inclusive quando negativo.
  - `discountPercentForDisplay`: converte `d` (0..1) para `%` (`d*100`).
- **Retorno esperado**:
  - Vetores corretos para economia.
  - `discountPercentForDisplay(0.05) === 5`.

### `src/simulations/engine/expressions/price.expression.spec.ts`

- **Alvo**: `computePrice` (`src/simulations/engine/expressions/price.expression.ts`)
- **O que testa**:
  - Fórmula do preço fixo: `((ACR*(1-d) - ACL - Outros)/C_loss) * (1-ICMS)`.
  - Evita divisão por zero: `cLoss[m] === 0` → retorna 0.
- **Retorno esperado**:
  - `result[0]` próximo do valor calculado manualmente.
  - `result[0] === 0` quando `cLoss[0] === 0`.

### `src/simulations/engine/expressions/commission.expression.spec.ts`

- **Alvo**: `computeCommissionTotal`, `computeCommissionPartner`, `computeCommissionCloser` (`src/simulations/engine/expressions/commission.expression.ts`)
- **O que testa**:
  - `computeCommissionTotal`: por padrão 10% da economia; aceita percent customizado; economia negativa gera 0.
  - `computeCommissionPartner`: por padrão 60% do total; aceita share customizado.
  - `computeCommissionCloser`: por padrão 40% do total; aceita share customizado.
- **Retorno esperado**:
  - Arrays exatamente iguais aos esperados (ex.: `[100,200,50]` → total `[10,20,5]`).

---

## 4. Orquestração do engine (integração unitária do serviço)

### `src/simulations/engine/engine.service.spec.ts`

- **Alvo**: `EngineService` (`src/simulations/engine/engine.service.ts`)
- **O que testa**:
  - `getVersion()` retorna `"1.0.0"`.
  - `run()`:
    - retorna 1 `UcResult` por UC.
    - retorna `months.length === horizonMonths`.
    - cada mês contém os campos esperados do contrato: `acr`, `acl`, `price`, `discountPercent`, `economyValue`, `commissions.*` (como strings).
    - `includeMatrix`:
      - `false`/`undefined` → **não** retorna `matrix`.
      - `true` → retorna `matrix` com chaves `ExpressionEnum` e quantidade de meses correta.
    - Multi-UC: retorna `ucId` corretos e meses para cada UC.
    - `simulationConfigs`: `DISCOUNT_PCT` afeta `discountPercent` (ex.: 0.08 → "8.00").
- **Retorno esperado**:
  - Estrutura do output conforme asserts (shape e presença/ausência de `matrix`).

---

## 5. Resultado final esperado

Ao executar `npm test`:

- **10 suites** passando
- **48 testes** passando
- Exit code **0**
