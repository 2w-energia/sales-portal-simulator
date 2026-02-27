# Engine — Performance e desenho para latência mínima

Documento que define modos de execução, política numérica, limites operacionais e checklist para implementar o engine real do simulador comercial com foco em latência mínima. Complementa o [CODEMAP](CODEMAP.md) e o [CONTRACT](CONTRACT.md).

---

## 1. Modos de execução (Execution Modes)

O contrato da API define `includeMatrix: boolean` (optional, default `false`). O engine **não** deve sempre montar a matrix completa.

| Modo | Quando | O que calcular |
|------|--------|----------------|
| **SUMMARY** | `includeMatrix === false` (default) | Apenas os campos que alimentam `results[].months[]`: acr, acl, price, discountPercent, economyValue, commissions. **Não** construir a matrix em memória. |
| **MATRIX** | `includeMatrix === true` | Os mesmos campos do SUMMARY + matrix (ExpressionEnum → monthIndex → value) para auditoria/debug. Persistir matrix só neste modo. |

**Regra:** O `EngineInput` (ou o contexto de execução) deve receber um flag equivalente a `includeMatrix` para que o engine decida se constrói ou não a matrix. Nunca calcular matrix “por precaução” quando o cliente não pediu.

---

## 2. Engine por targets (target-driven)

Em vez de “sempre calcular todas as expressões e derivar o summary”, o engine resolve **targets** e só executa o necessário.

- **Target `commercial.summary.v1`** (default): produz apenas os campos do response (ACR, ACL, PRICE, DISCOUNT, ECONOMY, COMMISSIONS). Sem matrix.
- **Target `commercial.matrix.v1`**: mesmo que summary + matrix preenchida.

O engine resolve dependências entre nós (expressões) e executa em ordem. Pode usar cache por UC dentro da mesma execução (memoization) para evitar recálculo quando mais de um target usar a mesma expressão.

---

## 3. Política numérica (Numeric Policy)

Para simulador comercial com muitas UCs e 36/60/84 meses, o custo de `Decimal.js` em todo o loop é alto. A política abaixo equilibra precisão e performance.

| Camada | Tipo | Regra |
|--------|------|--------|
| **Core do cálculo** | `number` ou `Float64Array` | Operações intermediárias (loops por mês, somas, percentuais) usam `number`. Invariantes e range checks onde fizer sentido. |
| **Saída (API e persistência)** | `string` | Valores monetários e percentuais expostos como string, com arredondamento padronizado (ex.: 2 decimais). Definido em `helpers/rounding.ts`. |
| **Boundaries (opcional)** | Decimal.js | Uso de Decimal apenas em entradas/saídas sensíveis ou quando a regra de negócio exigir (ex.: input de config em string decimal). Não usar Decimal dentro do loop mensal. |

**Resumo:** “Sem float em dinheiro/percentual” aplica-se ao **output** e a pontos sensíveis; internamente é permitido `number` com rounding controlado no final.

---

## 4. Vetorização e prealocação por UC

- **Expandir `dp`/`dfp` uma vez:** Se vierem como escalar, expandir para `number[]` de tamanho N (horizonMonths) uma vez por UC.
- **Arrays prealocados:** Para cada expressão, operar com `Float64Array(N)` ou `number[]` prealocado; um único `for (m = 0; m < N; m++)` por expressão.
- **Objetos por mês:** Evitar criar objetos por mês dentro do core do cálculo; montar `MonthResult[]` em um único loop final, quando já tiver todos os vetores (acr[], acl[], etc.) prontos.

---

## 5. Limites operacionais (Operational Limits)

| Limite | Sugestão | Uso |
|--------|----------|-----|
| **maxConsumerUnits** | Ex.: 200–500 por request | Rejeitar com 400 se exceder; evita timeout e uso excessivo de memória. |
| **maxParallelUcs** | Ex.: 4–8 | Ao processar UCs em batches (worker pool ou chunking), limitar concorrência para não travar o event-loop do Node. |
| **Payload size** | Limite de tamanho do body (ex.: 1MB) | Já coberto por NestJS; documentar no SETUP/CODEMAP se houver valor específico. |
| **Rate limit** | Throttler | Já previsto no CODEMAP; manter ativo. |

Documentar esses valores em configuração (env ou `configuration.ts`) e no CODEMAP para o time saber onde ajustar.

---

## 6. Serialização e persistência

- **`includeMatrix === false`:** Não construir matrix; não persistir matrix. Persistir apenas `requestPayload` e `responsePayload` com `results` (summary por UC).
- **`includeMatrix === true`:** Incluir matrix no response e no `responsePayload`. Preferir formato compacto para a matrix (evitar `Record` com milhares de chaves soltas) para reduzir tamanho do JSON e tempo de escrita no DB.

---

## 7. Checklist para implementar o engine real

### Preparação de input (por UC)

- [ ] Validar que `cp` e `cfp` têm tamanho igual a N (horizonMonths).
- [ ] Expandir `dp`/`dfp` escalar → array de tamanho N uma vez por UC.
- [ ] Normalizar configs (ICMS, COFINS, perda, incentivo, desconto, etc.) uma vez por request ou por UC, conforme regra de negócio.

### Core do engine

- [ ] Calcular ACR[] em um único loop (vetorizado).
- [ ] Calcular ACL[] em um único loop (vetorizado).
- [ ] economy[] = ACR − ACL (vetorial).
- [ ] commissions[] em loop único ou regras específicas.
- [ ] price[] e discountPercent[] quando aplicável.
- [ ] Montar `MonthResult[]` no fim, em um único loop, convertendo números para string com rounding padronizado.
- [ ] Usar `number`/Float64Array no core; string só na saída.

### Resposta

- [ ] `includeMatrix === false` → não construir matrix (nem em memória).
- [ ] `includeMatrix === true` → construir matrix apenas para as expressões necessárias e retornar no response.

### Persistência

- [ ] Salvar sempre: `requestPayload`, `responsePayload` com `results` (summary).
- [ ] Incluir matrix em `responsePayload` somente quando `includeMatrix === true`; garantir que o service não persista matrix quando não for pedida.

### Concorrência

- [ ] Processar UCs em batches com limite (ex.: maxParallelUcs = 4–8); não usar `Promise.all` com centenas de UCs sem controle.

---

## Referências

- [CODEMAP](CODEMAP.md) — estrutura do engine e tipos.
- [CONTRACT](CONTRACT.md) — request/response e `includeMatrix`.
- [SETUP](SETUP.md) — ambiente e limites de deployment.
