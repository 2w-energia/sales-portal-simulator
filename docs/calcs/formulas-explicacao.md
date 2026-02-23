# 📘 Documento – Fórmulas e Explicação do Simulador de Contratos de Energia

## 1. Objetivo

Este documento descreve as fórmulas utilizadas no simulador de contratos de energia e explica, de forma simples, o que cada cálculo representa para o negócio.

O simulador projeta mensalmente:

* Custos do cliente.
* Economia gerada.
* Preço final.
* Margem.
* Retorno financeiro.

Essas projeções são realizadas ao longo do período do contrato (3, 5 ou 7 anos).

---

# 2. Estrutura do cálculo

O sistema realiza cálculos **mês a mês**, considerando:

* Consumo.
* Tarifas.
* Impostos.
* Incentivos.
* Estratégia comercial.

Cada mês é analisado de forma independente e depois consolidado.

---

# 3. Consumo e Demanda

## Fórmula

Consumo total mensal:

$$
C_m = cp_m + cfp_m
$$

Com perdas:

$$
C^{loss}_m = C_m \cdot (1 + loss)
$$

### Explicação

O consumo é dividido entre horários de ponta e fora de ponta.
Depois, aplicamos um fator de perdas técnicas do sistema elétrico.

Isso representa o volume real de energia necessário para atender o cliente.

---

# 4. Cálculo do custo atual (Mercado Cativo – ACR)

## Fórmula

$$
\begin{aligned}
ACR_m =\;& (dp_m \cdot TUSD_p) + (dfp_m \cdot TUSD_{fp}) \\
&+ (cp_m \cdot TE_p) + (cfp_m \cdot TE_{fp}) \\
&+ (cp_m \cdot Encargos_p) + (cfp_m \cdot Encargos_{fp}) \\
&+ GenCost_m
\end{aligned}
$$

### Explicação

Este é o valor que o cliente paga hoje.

O cálculo inclui:

* Uso da rede elétrica.
* Energia consumida.
* Encargos regulatórios.
* Custos adicionais (como geração própria).

O objetivo é criar uma base de comparação para a economia.

Essa etapa é fundamental porque a proposta sempre é comparada com o custo atual.

Esse custo também é conhecido como **Custo de Referência**.

---

# 5. Cálculo do custo no mercado livre (ACL)

## Fórmula

Base do custo livre:

$$
\begin{aligned}
EXP_m =\;& \bigl(TUSD_{EncP} - TUSD_{EncFP}\bigr)\cdot cp_m \cdot (1 - incentivo) \\
&+ (cp_m \cdot TUSD_{EncFP}) \\
&+ (cfp_m \cdot TUSD_{EncFP}) \\
&+ \bigl(dp_m \cdot TUSD_p + dfp_m \cdot TUSD_{fp}\bigr)\cdot (1 - incentivo)
\end{aligned}
$$

Ajuste de impostos (divisor “por dentro”):

$$
Divisor = (1 - ICMS) - COFINS \cdot (1 - ICMS)
$$

$$
ACL_{base,m} = \frac{EXP_m}{Divisor}
$$

Subvenções fiscais (PIS/COFINS e ICMS):

$$
Sub_{PIS,m}=
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m)\cdot incentivo}{1 - COFINS}\cdot COFINS
$$

$$
Sub_{ICMS,m}=
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m)\cdot incentivo}{1 - ICMS - COFINS\cdot(1 - ICMS)}\cdot ICMS
$$

Custo final no mercado livre:

$$
ACL_m = ACL_{base,m} + Sub_{PIS,m} + Sub_{ICMS,m}
$$

---

### Explicação

Este cálculo estima quanto o cliente pagaria no mercado livre.

Ele considera:

* Redução de encargos.
* Benefícios fiscais.
* Incentivos.
* Estrutura tributária.

Esse valor representa o custo real da energia após a migração.

---

# 6. Economia potencial

## Fórmula

$$
Economia_m = ACR_m - ACL_m
$$

### Explicação

Essa é a diferença entre o que o cliente paga hoje e o que pagaria no mercado livre.

Esse valor representa o potencial de economia.

Essa etapa é a base da proposta comercial.

---

# 7. Definição do desconto

## Fórmula

$$
Economia_{cliente,m} = d \cdot ACR_m
$$

Onde:

* (d) = percentual de desconto.

### Explicação

O sistema transforma o desconto percentual em valor financeiro.

Isso permite que a empresa ajuste a proposta mantendo a competitividade.

O desconto é calibrado automaticamente para garantir a margem.

---

# 8. Cálculo do preço no mercado livre

## Fórmula

Sem serviços adicionais:

$$
Preco_m = \frac{Receita_m}{C^{loss}_m}
$$

Com serviços adicionais:

$$
Preco_m = \frac{Ticket_{cliente,m} + Ganho_{cliente,m}}{C^{loss}_m}
$$

Preço fixo:

$$
Preco_m=
\left(
\frac{ACR_m\cdot(1-d) - ACL_m - Outros_m}{C^{loss}_m}
\right)\cdot(1-ICMS)
$$

---

### Explicação

Essa fórmula define o valor cobrado por unidade de energia.

Ela considera:

* O custo.
* A economia.
* Os serviços.
* O retorno esperado.

Essa é a base da precificação.

---

# 9. Desconto equivalente para preço fixo

## Fórmula

$$
FIXED = 1 - \frac{ACL_m + Servicos_m + Outros_m}{ACR_m}
$$

---

### Explicação

Essa fórmula mostra qual desconto equivale ao preço fixo.

Ou seja, traduz um valor fixo em percentual.

Isso facilita a comparação entre propostas.

---

# 10. Receita e margem

## Fórmula

Receita mensal:

$$
Receita_m = Ticket_{cliente,m}
$$

Margem:

$$
Margem_m = Receita_m - ACL_m - Custos_m
$$

---

### Explicação

Essa etapa mostra o lucro da empresa em cada mês.

Ela permite:

* Controlar rentabilidade.
* Garantir sustentabilidade.

---

# 11. Fluxo de caixa

## Fórmula

$$
FC_m = Margem_m - Comissao_m
$$

---

### Explicação

O fluxo de caixa considera:

* Receita.
* Custos.
* Comissões.

Isso mostra o impacto financeiro real do contrato.

---

# 12. Indicadores financeiros

## Valor Presente Líquido

$$
VPL = \sum_{m=1}^{N}\frac{FC_m}{(1+r)^m}
$$

### Explicação

Esse cálculo traz todos os fluxos futuros para o valor atual.

Isso permite comparar contratos com diferentes prazos.

---

## Taxa Interna de Retorno

$$
\sum_{m=1}^{N}\frac{FC_m}{(1+TIR)^m}=0
$$

### Explicação

A TIR mostra a rentabilidade do contrato ao longo do tempo.

Esse indicador é fundamental para tomada de decisão.

---

# 13. Agregação de múltiplas unidades

## Fórmula

$$
Desconto_{final}=\frac{\sum d_i \cdot Uso_i}{\sum Uso_i}
$$

---

### Explicação

Quando o cliente tem várias unidades:

* O sistema calcula uma média ponderada.
* O peso é o consumo.

Isso garante justiça e precisão.

---

# 14. Horizonte da simulação

O cálculo é realizado mensalmente até:

* 3 anos (36 meses)
* 5 anos (60 meses)
* 7 anos (84 meses)

O sistema apresenta:

* Resultados mensais.
* Resultados anuais.
* Resultado total.

---

# 🎯 Conclusão

O simulador utiliza uma abordagem financeira estruturada e mensal, considerando:

* Tarifas regulatórias.
* Impostos.
* Incentivos.
* Estratégia comercial.

Isso garante:

* Precisão.
* Transparência.
* Controle de risco.
* Sustentabilidade.