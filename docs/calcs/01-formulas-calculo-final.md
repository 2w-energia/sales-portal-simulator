# 📘 Simulador de Contratos de Energia — Documento Final de Cálculo

Este documento consolida as **fórmulas oficiais** usadas pelo engine de simulação comercial.

Serve como referência única para implementação, auditoria e revisão técnica.

---

## 1. Horizonte da simulação

O cálculo é sempre **mensal**. Seja \( N = horizonMonths \).

Horizontes permitidos:

| Anos | Meses |
|------|-------|
| 3    | 36    |
| 5    | 60    |
| 7    | 84    |
| 10   | 120   |
| 15   | 180   |

Índice de mês: \( m = 0, 1, \dots, N-1 \).

---

## 2. Consumo e perdas técnicas

### 2.1 Consumo mensal

Consumo em kWh ou MWh:

$$
C_m = cp_m + cfp_m
$$

onde:

- \( cp_m \) = consumo em ponta  
- \( cfp_m \) = consumo fora de ponta

### 2.2 Consumo com perdas

Perdas técnicas:

$$
C^{loss}_m = C_m \cdot (1 + loss)
$$

onde `loss` é o percentual de perdas.

---

## 3. Custo atual (ACR — mercado cativo)

O ACR representa o custo que o cliente paga hoje na distribuidora.

Inclui:

- uso da rede (TUSD)  
- energia (TE)  
- custos adicionais do cliente (GenCost_m)

**Encargos regulatórios (bandeiras, etc.) NÃO entram no ACR.**

### 3.1 Fórmula

$$
ACR_m =
(dp_m \cdot TUSD_p)
+
(dfp_m \cdot TUSD_{fp})
+
(cp_m \cdot TE_p)
+
(cfp_m \cdot TE_{fp})
+
GenCost_m
$$

---

## 4. Custo no mercado livre (ACL)

O ACL estima o custo após a migração para o mercado livre.

Componentes:

1. Custo da rede (EXP_m)  
2. Ajuste de impostos (ICMS, PIS/COFINS)  
3. Encargos do sistema (ESS/EER)  
4. Custo de compra da energia (preço de mercado)

### 4.1 Custo da rede

$$
EXP_m =
(TUSD_{EncP} - TUSD_{EncFP}) \cdot cp_m \cdot (1 - incentivo)
+
(cp_m \cdot TUSD_{EncFP})
+
(cfp_m \cdot TUSD_{EncFP})
+
(dp_m \cdot TUSD_p + dfp_m \cdot TUSD_{fp}) \cdot (1 - incentivo)
$$

### 4.2 Ajuste tributário

Divisor de impostos:

$$
Divisor = (1 - ICMS) - COFINS \cdot (1 - ICMS)
$$

Base do ACL:

$$
ACL_{base,m} = \frac{EXP_m}{Divisor}
$$

Subvenções:

$$
Sub_{PIS,m} =
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m) \cdot incentivo}{1 - COFINS} \cdot COFINS
$$

$$
Sub_{ICMS,m} =
\frac{(TUSD_p \cdot dp_m + TUSD_{fp} \cdot dfp_m) \cdot incentivo}{1 - ICMS - COFINS \cdot (1 - ICMS)} \cdot ICMS
$$

### 4.3 Encargos do sistema

Encargos ESS/EER:

$$
Encargos_m = C^{loss}_m \cdot P_{encargos}
$$

onde \( P_{encargos} \) (R$/MWh) é parametrizável (default 20,60 R$/MWh).

### 4.4 Custo de compra da energia

Energia comprada no mercado:

$$
Energia_m = C^{loss}_m \cdot P_{mercado}
$$

onde \( P_{mercado} \) é o preço de compra da energia (R$/MWh).

### 4.5 Fórmula final do ACL

$$
ACL_m =
ACL_{base,m}
+
Sub_{PIS,m}
+
Sub_{ICMS,m}
+
Encargos_m
+
Energia_m
$$

---

## 5. Economia potencial

Economia por mês:

$$
Economia_m = ACR_m - ACL_m
$$

---

## 6. Desconto comercial

Desconto aplicado sobre o custo atual:

$$
Economia_{cliente,m} = d \cdot ACR_m
$$

onde \( d \) é o desconto percentual (0–1).

---

## 7. Receita e preço da energia

### 7.1 Receita mensal

Seja \( Ticket_{cliente,m} \) a receita mensal cobrada do cliente:

$$
Receita_m = Ticket_{cliente,m}
$$

### 7.2 Preço médio da energia

Preço médio por unidade de energia:

$$
Preco_m = \frac{Receita_m}{C^{loss}_m}
$$

Com a convenção de que, se \( C^{loss}_m = 0 \), o engine retorna 0 ou `null` (definido em implementação).

---

## 8. Margem, fluxo de caixa e indicadores

### 8.1 Margem

$$
Margem_m = Receita_m - ACL_m - Custos_m
$$

onde \( Custos_m \) agrega outros custos operacionais/comerciais.

### 8.2 Fluxo de caixa

$$
FC_m = Margem_m - Comissao_m
$$

### 8.3 Valor Presente Líquido (VPL)

$$
VPL = \sum_{m=1}^{N} \frac{FC_m}{(1+r)^m}
$$

### 8.4 Taxa Interna de Retorno (TIR)

$$
\sum_{m=1}^{N} \frac{FC_m}{(1+TIR)^m} = 0
$$

---

## 9. Política numérica

- Cálculos internos usam `number` (double).  
- Saída para API/persistência usa `string` com arredondamento padronizado.  
- Divisões verificam divisor igual a zero e aplicam convenção explícita.  
- Todos os vetores são dimensionados por \( N = horizonMonths \).

