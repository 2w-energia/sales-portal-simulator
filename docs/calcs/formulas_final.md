# Documento – Fórmulas do Simulador de Contratos de Energia

## 1. Objetivo

Este documento descreve as fórmulas utilizadas no simulador de contratos de energia, com base na projeção mensal do cliente ao longo do horizonte do contrato (ex.: 3, 5 ou 7 anos).

O cálculo é realizado mês a mês, considerando:

- Consumo
- Tarifas
- Impostos
- Incentivos
- Estratégia comercial

---

## 2. Estrutura geral do cálculo

O simulador projeta os valores financeiros para cada mês \(m\), onde:

$$
m = 1, 2, \ldots, N
$$

Sendo \(N\) o número total de meses do contrato:

- 3 anos: \(N = 36\)
- 5 anos: \(N = 60\)
- 7 anos: \(N = 84\)

Cada mês possui:

* Custos.
* Receita.
* Economia.
* Indicadores financeiros.

---

## 3. Variáveis principais

### 3.1 Consumo

- \(cp_m\) = consumo ponta no mês \(m\)
- \(cfp_m\) = consumo fora ponta no mês \(m\)

Consumo total:

$$
C_m = cp_m + cfp_m
$$

Consumo total com perdas (fator de perda \(loss\)):

$$
C^{loss}_m = C_m \cdot (1 + loss)
$$

### 3.2 Demanda

- \(dp_m\) = demanda ponta no mês \(m\)
- \(dfp_m\) = demanda fora ponta no mês \(m\)

### 3.3 Tarifas

Para cada mês \(m\) (selecionadas conforme vigência do período):

- \(TUSD_p\), \(TUSD_{fp}\)
- \(TE_p\), \(TE_{fp}\)
- Encargos e bandeiras (quando aplicável)

Essas tarifas são selecionadas conforme vigência na data do mês.

---

## 4. Cálculo do custo atual (ACR)

O custo no mercado cativo é calculado mês a mês como:

$$
\begin{aligned}
ACR_m =\;& (dp_m \cdot TUSD_p) + (dfp_m \cdot TUSD_{fp}) \\
&+ (cp_m \cdot TE_p) + (cfp_m \cdot TE_{fp}) \\
&+ (cp_m \cdot Encargos_p) + (cfp_m \cdot Encargos_{fp}) \\
&+ GenCost_m
\end{aligned}
$$

Onde:

- Encargos incluem bandeiras tarifárias (quando aplicável)
- \(GenCost_m\) representa custo de geração própria (quando aplicável)

---

## 5. Cálculo do custo no mercado livre (ACL)

### 5.1 Base do custo livre

$$
\begin{aligned}
EXP_m =\;& \bigl(TUSD_{EncP} - TUSD_{EncFP}\bigr)\cdot cp_m \cdot (1 - incentivo) \\
&+ (cp_m \cdot TUSD_{EncFP}) \\
&+ (cfp_m \cdot TUSD_{EncFP}) \\
&+ \bigl(dp_m \cdot TUSD_p + dfp_m \cdot TUSD_{fp}\bigr)\cdot (1 - incentivo)
\end{aligned}
$$

### 5.2 Ajuste de impostos (“por dentro”)

$$
Divisor = (1 - ICMS) - COFINS \cdot (1 - ICMS)
$$

$$
ACL_{base,m} = \frac{EXP_m}{Divisor}
$$

### 5.3 Subvenções fiscais

**PIS/COFINS:**

$$
Sub_{PIS,m}=
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m)\cdot incentivo}{1 - COFINS}\cdot COFINS
$$

**ICMS:**

$$
Sub_{ICMS,m}=
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m)\cdot incentivo}{1 - ICMS - COFINS\cdot(1 - ICMS)}\cdot ICMS
$$

### 5.4 Custo final no mercado livre

$$
ACL_m = ACL_{base,m} + Sub_{PIS,m} + Sub_{ICMS,m}
$$

---

## 6. Economia potencial

Para cada mês:

$$
Economia_m = ACR_m - ACL_m
$$

---

## 7. Definição do desconto

O desconto aplicado ao cliente:

$$
Desconto = d
$$

Economia monetária do cliente:

$$
Economia_{cliente,m} = d \cdot ACR_m
$$

---

## 8. Preço no mercado livre

### 8.1 Sem serviços adicionais

$$
Preco_m = \frac{Receita_m}{C^{loss}_m}
$$

onde:

$$
Receita_m = INCOME_m
$$

### 8.2 Com serviços adicionais

$$
Preco_m = \frac{Ticket_{cliente,m} + Ganho_{cliente,m}}{C^{loss}_m}
$$

### 8.3 Preço fixo

$$
Preco_m=
\left(
\frac{ACR_m\cdot(1-d) - ACL_m - Outros_m}{C^{loss}_m}
\right)\cdot(1-ICMS)
$$

---

## 9. Desconto equivalente (Preço fixo)

$$
FIXED = 1 - \frac{ACL_m + Servicos_m + Outros_m}{ACR_m}
$$

---

## 10. Receita e margem

Receita mensal:

$$
Receita_m = Ticket_{cliente,m}
$$

Margem:

$$
Margem_m = Receita_m - ACL_m - Custos_m
$$

---

## 11. Fluxo de caixa

$$
FC_m = Margem_m - Comissao_m
$$

---

## 12. Indicadores financeiros

### 12.1 Valor Presente Líquido (VPL)

$$
VPL = \sum_{m=1}^{N}\frac{FC_m}{(1+r)^m}
$$

### 12.2 Taxa Interna de Retorno (TIR)

A TIR é a taxa que satisfaz:

$$
\sum_{m=1}^{N}\frac{FC_m}{(1+TIR)^m}=0
$$

---

## 13. Agregação de múltiplas unidades

Se houver várias unidades:

$$
Desconto_{final}=\frac{\sum d_i \cdot Uso_i}{\sum Uso_i}
$$

---

## 14. Horizonte de simulação

O cálculo é realizado mensalmente até:

- 36 meses (3 anos)
- 60 meses (5 anos)
- 84 meses (7 anos)

Resultados podem ser apresentados:

- Por mês
- Por ano
- Total do contrato
