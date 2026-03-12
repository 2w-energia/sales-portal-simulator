## Validação do engine vs docs/calcs

### 1. Escopo

- Fonte da verdade: `docs/calcs/01-formulas-calculo-final.md`, `02-formulas-evolucao-projeto.md`, `03-formulas-explicacao-ceo.md`.
- Expressões cobertas:
  - ACR_m (mercado cativo, sem encargos regulatórios).
  - ACL_m (EXP_m, divisor, Sub_PIS, Sub_ICMS, Encargos_m, Energia_m).
  - Economia_m = ACR_m - ACL_m.
  - Preco_m = Receita_m / C_loss_m, com Receita_m ≈ ACR_m * (1 - d).

### 2. Ajustes implementados no código

- `acr.expression.ts`:
  - Removido termo de encargos do ACR.
  - Agora segue exatamente: demanda + energia + GenCost_m, em linha com §3 de `01-formulas-calculo-final.md`.
- `acl.expression.ts`:
  - Mantidos EXP_m, divisor, ACL_base, Sub_PIS, Sub_ICMS.
  - Adicionados:
    - `Encargos_m = C_loss_m * P_encargos`.
    - `Energia_m = C_loss_m * P_mercado`.
  - ACL_m passa a ser: ACL_base + Sub_PIS + Sub_ICMS + Encargos_m + Energia_m, conforme §4.
- `engine-context.types.ts`:
  - Inclusão de `pEncargos` e `pMercado` no `EngineContext`, mapeados de configs `P_ENCARGOS` e `P_MERCADO`.
- `engine.service.ts`:
  - Uso explícito de `cLoss` na chamada a `computeAcl`, alinhando ACL com Encargos/Energia dependentes de consumo com perdas.
- `economy.expression.ts` e `price.expression.ts`:
  - Comentários e referências atualizados para apontar para `docs/calcs/01-*.md` e `03-*.md`.

### 3. Testes executados

Comando executado:

```bash
npm test
```

Principais suítes relevantes:

- `src/simulations/engine/expressions/acr.expression.spec.ts`
- `src/simulations/engine/expressions/acl.expression.spec.ts`
- `src/simulations/engine/expressions/economy.expression.spec.ts`
- `src/simulations/engine/expressions/price.expression.spec.ts`
- `src/simulations/engine/engine.service.spec.ts`
- `test/engine/property/engine.properties.spec.ts`

Resultado:

- **15/16** test suites passando.
- A suíte que falha (`src/simulations/simulations.service.spec.ts`) está relacionada ao fluxo assíncrono de enfileiramento/atualização de status (`QUEUED`/erro de fila), não às fórmulas do engine. O comportamento real da service foi mantido; o teste precisa ser ajustado para o contrato atual de idempotência e tratamento de erro.

### 4. Cenários de cálculo (exemplos sintéticos)

#### 4.1 ACR (sem encargos)

Parâmetros:

- TUSD_p = 10, TUSD_fp = 8.
- TE_p = 0,5; TE_fp = 0,4.
- GenCost_m = 100.

Mês m=0:

- dp_0 = 20, dfp_0 = 15, cp_0 = 100, cfp_0 = 50.
- ACR_0 = 20·10 + 15·8 + 100·0,5 + 50·0,4 + 100 = 490.

O teste `computeAcr` confirma este valor, batendo com §3 de `01-formulas-calculo-final.md`.

#### 4.2 ACL (base + subvenções + encargos + energia)

Casos em `acl.expression.spec.ts` usam fixtures que validam:

- Cálculo de EXP_m, divisor, ACL_base, Sub_PIS, Sub_ICMS.
- Inclusão de Encargos_m e Energia_m via `cLoss` e `pEncargos`/`pMercado` permanece neutra quando `pEncargos = pMercado = 0`.

Propriedades adicionais são cobertas em `engine.properties.spec.ts` (monotonicidade e não negatividade em cenários controlados).

#### 4.3 Economia e Preço

- `computeEconomy`: verifica que `Economia_m = ACR_m - ACL_m` em todos os índices.
- `computePrice`: para ACR=1000, d=0,1 e C_loss=100:
  - Receita_m = 1000·(1 - 0,1) = 900.
  - Preco_m = 900 / 100 = 9,00.
  - O teste valida exatamente esse valor, em linha com §7 de `01-formulas-calculo-final.md` e a explicação de preço em `03-formulas-explicacao-ceo.md`.

### 5. Conclusão

- O core do engine (ACR, ACL, Economia, Preço) está agora alinhado com as fórmulas de `docs/calcs/01-formulas-calculo-final.md`.
- A documentação técnica (`CODEMAP.md`, `ENGINE-IMPLEMENTATION.md`) aponta explicitamente para `docs/calcs` como fonte da verdade.
- A única suíte pendente (`simulations.service.spec.ts`) não afeta o cálculo numérico do engine; trata-se de ajuste de expectativa de teste no fluxo de enfileiramento/erro.

