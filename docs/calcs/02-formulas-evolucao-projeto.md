# 📚 Evolução do Cálculo — Histórico de Ajustes do Simulador

Este documento registra **como o modelo de cálculo foi evoluindo** ao longo do projeto, com foco em:

- decisões de modelagem,
- correções de alinhamento regulatório,
- ajustes para refletir melhor a realidade de mercado.

Ele complementa o `CHANGELOG.md` (nível de código) com uma visão **de regra de negócio e fórmulas**.

---

## 1. Versão inicial do simulador

Na primeira versão:

- Horizonte limitado a **3, 5 e 7 anos** (36, 60, 84 meses).  
- Engine estruturado em expressões para:
  - ACR (custo no mercado cativo),
  - ACL (custo no mercado livre),
  - economia,
  - preço,
  - receita e margem.
- Cálculo focado na experiência comercial básica, sem detalhamento explícito de encargos ESS/EER e preço de compra de energia.

Principais documentos de referência inicial:

- `docs/calcs/formulas_*.md` (agora consolidados no `01-formulas-calculo-final.md`).

---

## 2. Alinhamento regulatório do ACR

### Situação anterior

Em algumas versões, o ACR considerava componentes que se aproximavam de encargos regulatórios, o que poderia:

- distorcer a comparação entre ACR e ACL;  
- dificultar alinhamento com documentos oficiais da distribuidora/regulador.

### Decisão tomada

Padronizar o ACR como:

- **apenas** demanda (TUSD_p, TUSD_fp),  
- energia (TE_p, TE_fp),  
- mais eventuais custos específicos do cliente (GenCost_m),
- **sem encargos regulatórios** (bandeiras, ESS/EER etc.).

### Resultado

- Fórmula final de ACR consolidada em `01-formulas-calculo-final.md`.  
- Comparações ACR vs ACL passaram a ser **mais limpas** e auditáveis.

---

## 3. Inclusão de encargos ESS/EER e preço de mercado no ACL

### Situação anterior

O ACL original:

- modelava bem o efeito de TUSD, incentivos e impostos,  
- mas não trazia de forma explícita:
  - os **encargos do sistema elétrico** (ESS/EER),  
  - o **custo de compra da energia no mercado** (preço de contratação).

Isso tornava o ACL mais “limpo” matematicamente, porém menos aderente ao custo real de operação.

### Ajuste implementado

Passamos a decompor o ACL em:

1. **Custo da rede (EXP_m)**  
2. **Ajuste tributário (ACL_base, Sub_PIS, Sub_ICMS)**  
3. **Encargos do sistema (ESS/EER)**  
4. **Energia comprada no mercado (P_mercado)**  

Com as fórmulas:

$$
Encargos_m = C^{loss}_m \cdot P_{encargos}
$$

$$
Energia_m = C^{loss}_m \cdot P_{mercado}
$$

$$
ACL_m = ACL_{base,m} + Sub_{PIS,m} + Sub_{ICMS,m} + Encargos_m + Energia_m
$$

### Motivação

- Aproximar o ACL do **custo econômico real** para a comercializadora.  
- Permitir simulações de sensibilidade variando:
  - preço de energia no mercado (`P_mercado`),
  - custo de encargos (`P_{encargos}`).

---

## 4. Extensão de horizontes (10 e 15 anos)

### Situação anterior

O simulador aceitou originalmente:

- 36, 60 e 84 meses.

Embora suficiente para muitos casos, alguns contratos estratégicos exigem:

- horizontes de **10 anos (120 meses)**,
- e **15 anos (180 meses)**.

### Ajuste implementado

- DTOs e validadores foram atualizados para aceitar exatamente:

  \{36, 60, 84, 120, 180\} meses.

### Efeito prático

- Permite analisar:
  - contratos mais longos,  
  - impacto de incentivos e encargos ao longo de períodos estendidos,  
  - VPL/TIR em horizontes mais estratégicos.

---

## 5. Ajuste da definição de preço da energia

### Situação anterior

O preço (`Preco_m`) era derivado em algumas versões a partir de uma combinação de:

- ACR,  
- ACL,  
- “Outros” custos,  
- ICMS,  
- e desconto.

Isso era útil em um modelo de **preço fixo** simplificado, porém:

- nem sempre refletia diretamente a **receita efetiva** do contrato,  
- dificultava explicar o preço como “quanto o cliente paga por MWh”.

### Definição final adotada

Preço da energia definido como:

$$
Preco_m = \frac{Receita_m}{C^{loss}_m}
$$

onde:

- \( Receita_m \) = ticket mensal do cliente,  
- \( C^{loss}_m \) = consumo com perdas técnicas.

### Benefícios

- Interpretação direta:  
  > “Preço é o quanto o cliente paga dividido pela energia efetivamente contratada.”
- Facilita:
  - comparação com preços de mercado (R$/MWh),
  - discussão com times comerciais e de risco.

---

## 6. Consolidação do documento canônico de fórmulas

### Situação anterior

Havia múltiplos arquivos de fórmulas:

- versões antigas,  
- rascunhos de comparação com mercado,  
- documentos com anotações e comentários.

Isso aumentava risco de:

- divergência entre código e documentação,  
- dúvidas sobre “qual versão é a oficial”.

### Decisão

- Consolidar tudo em **um documento canônico**:
  - `01-formulas-calculo-final.md` (este é o **documento oficial de cálculo**).
- Manter este arquivo:
  - enxuto,  
  - matematicamente preciso,  
  - estável ao longo do tempo (mudanças passam por revisão).

### Papel deste documento (02)

- Registrar **por que** as fórmulas foram ajustadas.  
- Permitir auditar:
  - decisões de negócio,  
  - mudanças estruturais no modelo de cálculo,
  - alinhamento com mercado e regulação.

---

## 7. Diretrizes futuras

- Qualquer alteração de regra de cálculo deve:
  1. Ser primeiro especificada (ou revisada) em `01-formulas-calculo-final.md`.  
  2. Ter o impacto narrado aqui em `02-formulas-evolucao-projeto.md`.  
  3. Ser refletida no código (engine) e no `CHANGELOG.md`.

- Mudanças que afetam:
  - **ACR** ou **ACL**,  
  - **economia**,  
  - **preço**,  
  - **margem**,  
  - **fluxos de caixa e VPL/TIR**  
  são consideradas **mudanças de primeira ordem** e exigem:
  - testes adicionais,  
  - comparação com casos de mercado,  
  - revisão conjunta (produto + risco + comercial).

