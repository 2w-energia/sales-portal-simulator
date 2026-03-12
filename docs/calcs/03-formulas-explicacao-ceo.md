# 🧭 Como o simulador calcula a proposta — Versão para CEO

Este documento explica, em linguagem de negócio, **como o simulador chega nos números da proposta**:

- quanto o cliente paga hoje,  
- quanto pagaria no mercado livre,  
- qual é a economia,  
- qual é o preço da energia,  
- qual é a margem e o retorno do contrato.

Não é preciso conhecer fórmulas; o foco aqui é **entendimento e decisão**.

---

## 1. O que o simulador faz em alto nível

Para cada cliente (ou grupo de unidades consumidoras), o simulador:

1. Lê o histórico de consumo (ponta/fora de ponta, demanda, etc.).  
2. Calcula **quanto ele pagaria se continuar como está hoje** (mercado cativo).  
3. Calcula **quanto ele pagaria se migrar para o mercado livre**.  
4. Compara os dois cenários e mede a **economia potencial**.  
5. Aplica a estratégia comercial (desconto desejado, preço-alvo, margem mínima).  
6. Gera:
   - economia para o cliente,  
   - preço médio da energia (R$/MWh),  
   - fluxo de caixa da comercializadora,  
   - métricas de retorno (VPL, TIR).

Tudo isso é feito **mês a mês**, ao longo de 3, 5, 7, 10 ou 15 anos.

---

## 2. Cenário 1 — Quanto o cliente paga hoje (ACR)

Aqui olhamos para a conta de luz atual, na distribuidora.

O simulador reconstrói o que o cliente paga considerando:

- uso da rede (tarifas TUSD),  
- energia consumida (tarifas TE),  
- eventuais custos adicionais do cliente (ex.: geração própria).

Importante:

- **Não** colocamos aqui encargos operacionais do sistema (bandeiras, ESS/EER etc.).  
- Ou seja, este número reflete **o que a distribuidora cobra do cliente pela energia e uso da rede**, sem misturar outros encargos do sistema elétrico.

Este é o nosso **“custo atual”** de referência.

---

## 3. Cenário 2 — Quanto o cliente pagaria no mercado livre (ACL)

No cenário de migração para o mercado livre, o cliente continua pagando:

- pelo uso da rede,  
- pelos impostos,

mas a parte de “energia” muda completamente.

O simulador monta esse novo cenário incluindo:

1. **Uso da rede no mercado livre**  
   - Com incentivos tarifários quando aplicáveis (ex.: descontos de TUSD para fontes incentivadas).

2. **Impostos (ICMS, PIS/COFINS)**  
   - Calculados conforme a estrutura tributária aplicável ao cliente.

3. **Encargos do sistema elétrico (ESS/EER)**  
   - Custos de operação do sistema que aparecem no ACL como um componente separado.

4. **Compra de energia no mercado**  
   - A comercializadora precisa comprar energia para atender o cliente, a um certo preço de mercado (R$/MWh).

O resultado disso é o **ACL** — quanto o cliente pagaria no mercado livre, considerando:

- rede + incentivos,  
- impostos,  
- encargos do sistema,  
- custo de compra da energia.

---

## 4. Economia: por que faz sentido migrar ou não

Com ACR (custo atual) e ACL (custo no livre) calculados mês a mês, o simulador mede a economia:

- **Economia = ACR – ACL**

Interpretando:

- Se **Economia > 0**: o mercado livre é mais barato que a situação atual.  
- Se **Economia ≈ 0**: migração neutra; pode fazer sentido por outras razões (risco, flexibilidade, ESG).  
- Se **Economia < 0**: o mercado livre está mais caro naquele cenário (por exemplo, se o preço de mercado está desfavorável).

Esse cálculo é feito ao longo de todo o horizonte (3, 5, 7, 10 ou 15 anos), permitindo ver:

- anos em que a economia é maior,  
- anos em que ela diminui ou até inverte.

---

## 5. Desconto e proposta ao cliente

Com a economia na mão, entra a parte comercial.

A proposta é construída em cima de um **desconto sobre o que o cliente paga hoje**:

- por exemplo, “você vai pagar 10% a menos do que paga hoje”.

Na prática:

- escolhemos um **desconto-alvo** (ex.: 8%, 10%, 12%),  
- o sistema calcula:
  - quanto o cliente passa a pagar,  
  - quanto de economia ele enxerga na fatura,  
  - qual é a **receita da comercializadora** com esse contrato.

Podemos rodar vários cenários:

- “E se o desconto for 6% em vez de 10%?”  
- “E se quisermos segurar uma margem mínima de X R$/MWh?”

---

## 6. Preço da energia (R$/MWh)

Uma métrica central para comparar propostas é o **preço médio da energia** em R$/MWh.

O simulador calcula:

- **Preço = Receita / Energia com perdas**

Em termos práticos:

- quanto o cliente paga por mês (receita da comercializadora),  
- dividido pela energia que precisa ser contratada para atendê-lo (incluindo perdas técnicas).

Isso permite:

- comparar com outros contratos do próprio cliente,  
- comparar com preços do mercado,  
- discutir internamente se estamos vendendo caro ou barato para o risco assumido.

---

## 7. Margem, fluxo de caixa e retorno

Do lado da comercializadora, não basta saber o preço; precisamos entender **margem e retorno**.

O simulador calcula, mês a mês:

1. **Margem**  
   - Receita do contrato  
   - menos custo no mercado livre (ACL)  
   - menos outros custos (custos comerciais e operacionais).

2. **Fluxo de caixa**  
   - Margem  
   - menos comissões pagas.

Com esses fluxos, calculamos:

- **VPL (Valor Presente Líquido)**:  
  traz todos os fluxos futuros para o valor de hoje, usando uma taxa de desconto.

- **TIR (Taxa Interna de Retorno)**:  
  mostra qual é a taxa de retorno anual do contrato ao longo do tempo.

Essas métricas ajudam a responder:

- “Este contrato se paga?”  
- “Vale a pena segurar este desconto?”  
- “Estamos dentro do retorno mínimo desejado pela companhia?”

---

## 8. Por que este modelo é confiável

O simulador foi desenhado para:

- refletir a forma como o setor elétrico **realmente** cobra:  
  - tarifas de rede,  
  - impostos,  
  - encargos do sistema,  
  - preço de compra de energia;
- projetar resultados **mês a mês**, o que é essencial em contratos longos;  
- permitir simulações com horizontes de até **15 anos**;  
- ser auditável:
  - cada etapa (ACR, ACL, economia, preço, margem, VPL/TIR) está documentada,  
  - os cálculos podem ser reproduzidos e checados.

Em resumo:

- **O modelo conecta engenharia, regulação e negócio em uma única visão**,  
- dando base numérica sólida para:
  - decidir descontos,  
  - aprovar propostas,  
  - gerenciar risco,  
  - e posicionar a companhia de forma competitiva e sustentável.

