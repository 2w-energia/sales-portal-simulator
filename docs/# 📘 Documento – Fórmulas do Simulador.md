# 📘 Documento – Fórmulas do Simulador de Contratos de Energia

## 1. Objetivo

Este documento descreve as fórmulas utilizadas no simulador de contratos de energia, com base na projeção mensal do cliente ao longo do horizonte do contrato (ex.: 3, 5 ou 7 anos).

O cálculo é realizado mês a mês, considerando:

* Consumo.
* Tarifas.
* Impostos.
* Incentivos.
* Estratégia comercial.

---

# 2. Estrutura geral do cálculo

O simulador projeta os valores financeiros para cada mês (m), onde:

[
m = 1, 2, ..., N
]

Sendo (N) o número de meses do contrato.

Cada mês possui:

* Custos.
* Receita.
* Economia.
* Indicadores financeiros.

---

# 3. Variáveis principais

## 3.1 Consumo

* (cp_m) = Consumo ponta no mês (m)
* (cfp_m) = Consumo fora ponta no mês (m)

Consumo total:

[
C_m = cp_m + cfp_m
]

Com perdas:

[
C^{loss}_m = C_m \times (1 + loss)
]

---

## 3.2 Demanda

* (dp_m) = Demanda ponta
* (dfp_m) = Demanda fora ponta

---

## 3.3 Tarifas

Para cada mês:

* (TUSD_p), (TUSD_{fp})
* (TE_p), (TE_{fp})
* Encargos e bandeiras.

Essas tarifas são selecionadas conforme vigência na data do mês.

---

# 4. Cálculo do custo atual (ACR)

O custo no mercado cativo é calculado por mês.

[
ACR_m =
(dp_m \cdot TUSD_p) +
(dfp_m \cdot TUSD_{fp}) +
(cp_m \cdot TE_p) +
(cfp_m \cdot TE_{fp}) +
(cp_m \cdot Encargos_p) +
(cfp_m \cdot Encargos_{fp}) +
GenCost_m
]

Onde:

* Encargos incluem bandeiras tarifárias.
* GenCost é o custo de geração própria, quando aplicável.

---

# 5. Cálculo do custo no mercado livre (ACL)

## 5.1 Base do custo livre

[
EXP_m =
((TUSD_{EncP} - TUSD_{EncFP}) \cdot cp_m \cdot (1 - incentivo))

* (cp_m \cdot TUSD_{EncFP})
* (cfp_m \cdot TUSD_{EncFP})
* ((dp_m \cdot TUSD_p + dfp_m \cdot TUSD_{fp}) \cdot (1 - incentivo))
  ]

---

## 5.2 Ajuste de impostos (por dentro)

[
Divisor = (1 - ICMS) - COFINS \cdot (1 - ICMS)
]

[
ACL_{base,m} = \frac{EXP_m}{Divisor}
]

---

## 5.3 Subvenções fiscais

### PIS/COFINS:

[
Sub_{PIS,m} =
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m) \cdot incentivo}{1 - COFINS}
\times COFINS
]

### ICMS:

[
Sub_{ICMS,m} =
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m) \cdot incentivo}
{1 - ICMS - COFINS(1 - ICMS)}
\times ICMS
]

---

## 5.4 Custo final no mercado livre

[
ACL_m = ACL_{base,m} + Sub_{PIS,m} + Sub_{ICMS,m}
]

---

# 6. Economia potencial

Para cada mês:

[
Economia_m = ACR_m - ACL_m
]

---

# 7. Definição do desconto

O desconto aplicado ao cliente:

[
Desconto = d
]

A economia monetária:

[
Economia_{cliente,m} = d \cdot ACR_m
]

---

# 8. Preço no mercado livre

## 8.1 Sem serviços adicionais

[
Preço_m =
\frac{Receita_m}{C^{loss}_m}
]

Onde:

[
Receita_m = INCOME_m
]

---

## 8.2 Com serviços adicionais

[
Preço_m =
\frac{Ticket_{cliente,m} + Ganho_{cliente,m}}
{C^{loss}_m}
]

---

## 8.3 Preço fixo

[
Preço_m =
\left(
\frac{ACR_m(1 - d) - ACL_m - Outros_m}
{C^{loss}_m}
\right)
\times (1 - ICMS)
]

---

# 9. Desconto equivalente (Preço fixo)

[
FIXED =
1 -
\frac{ACL_m + Serviços_m + Outros_m}
{ACR_m}
]

---

# 10. Receita e margem

Receita mensal:

[
Receita_m = Ticket_{cliente,m}
]

Margem:

[
Margem_m = Receita_m - ACL_m - Custos_m
]

---

# 11. Fluxo de caixa

[
FC_m = Margem_m - Comissão_m
]

---

# 12. Indicadores financeiros

## 12.1 Valor presente líquido (VPL)

[
VPL = \sum_{m=1}^{N}
\frac{FC_m}{(1 + r)^m}
]

---

## 12.2 Taxa interna de retorno (TIR)

A TIR é calculada pela taxa que satisfaz:

[
\sum_{m=1}^{N}
\frac{FC_m}{(1 + TIR)^m} = 0
]

---

# 13. Agregação de múltiplas unidades

Se houver várias unidades:

[
Desconto_{final} =
\frac{\sum d_i \cdot Uso_i}
{\sum Uso_i}
]

---

# 14. Horizonte de simulação

O cálculo é realizado mensalmente até:

* 36 meses (3 anos)
* 60 meses (5 anos)
* 84 meses (7 anos)

Resultados são apresentados:

* Por mês.
* Por ano.
* Total do contrato.

---