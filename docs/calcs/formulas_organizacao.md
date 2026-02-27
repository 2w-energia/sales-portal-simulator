# Organização das fórmulas do simulador

## 1. Objetivo do documento

Propor uma **organização conceitual das fórmulas** do simulador para que:

- **Sejam reutilizáveis** entre diferentes produtos/opções.
- Permitam **derivar cálculos** (calcular apenas partes da cadeia, cenários diferentes, indicadores adicionais).
- Fiquem preparadas para uma implementação em engine (NestJS + Prisma) com boa separação de responsabilidades.

Este documento **não define código**, mas um modelo de organização que depois será mapeado para módulos/arquivos na engine.

---

## 2. Princípios de desenho

- **Funções puras**: cada fórmula é uma função determinística que recebe entradas tipadas (valores do mês, parâmetros de produto, tributos, etc.) e devolve saídas, sem acessar banco, I/O ou estado global.
- **Separação entre dados e fórmulas**: dados (tarifas, ICMS, incentivos, consumo) chegam preparados; as fórmulas apenas combinam e transformam.
- **Granularidade controlada**: dividir em blocos suficientemente pequenos para reuso, mas não tão micro que vire ruído.
- **Composição explícita**: cálculos mais complexos (ex.: Economia, Preço, Margem, VPL) são compostos a partir de blocos menores (ACR, ACL, Subvenções, etc.).
- **Dependências declaradas**: cada fórmula declara de quais outras fórmulas (ou variáveis) depende, permitindo montar um grafo de cálculo.
- **Mesma assinatura mês a mês**: todas as fórmulas trabalham com um mês \(m\) específico, facilitando o loop sobre o horizonte.

---

## 3. Camadas de cálculo

### 3.1. Camada de entrada (Input Model)

Definições conceituais de estruturas de entrada para **um mês e uma UC**:

- **Consumo**: \(cp_m, cfp_m, C_m, C^{loss}_m\).
- **Demanda**: \(dp_m, dfp_m\).
- **Tarifas**: \(TUSD_p, TUSD_{fp}, TE_p, TE_{fp}, Encargos_p, Encargos_{fp}\).
- **Tributos e parâmetros**: ICMS, PIS, COFINS, incentivo, fatores de perda, etc.
- **Config do produto/opção**: desconto \(d\), modelo de preço (livre, fixo, com serviços), regras comerciais.

Nesta camada **não existem fórmulas**, apenas o "contrato" de quais dados chegam para o mês.

### 3.2. Camada de fórmulas primitivas

Blocos de cálculo de **baixo nível**, diretamente apoiados pelas fórmulas do documento atual:

- **Consumo**: cálculo de \(C_m\) e \(C^{loss}_m\).
- **ACR**: \(ACR_m\).
- **Base ACL**: \(EXP_m\), divisor, \(ACL_{base,m}\).
- **Subvenções**: \(Sub_{PIS,m}\), \(Sub_{ICMS,m}\).
- **ACL final**: \(ACL_m\).
- **Economia**: \(Economia_m\).
- **Preço**: definições de \(Preco_m\) conforme tipo.
- **Receita, margem, fluxo de caixa**: \(Receita_m\), \(Margem_m\), \(FC_m\).

Cada "fórmula primitiva" deve ter **assinatura clara** (entradas/saídas) e ser reutilizável em qualquer pipeline.

### 3.3. Camada de composições (Pipelines de cálculo)

Aqui definimos **"pipelines"** que encadeiam fórmulas primitivas para responder a uma pergunta de negócio específica, por exemplo:

- **Pipeline padrão de simulação** (para um mês):
  - calcula ACR_m
  - calcula ACL_m
  - calcula Economia_m
  - calcula Preco_m
  - calcula Receita_m, Margem_m, FC_m

- **Pipeline de indicadores financeiros** (para todo o horizonte):
  - usa todos os \(FC_m\)
  - calcula VPL, TIR.

Cada pipeline conhece **quais saídas precisa** (ex.: apenas Economia e Preço) e **quais primitivas** são necessárias para chegar lá.

### 3.4. Camada de "views" de resultado

Por cima dos pipelines, definimos **formas de expor resultados**:

- **Matriz mensal** (por UC, por mês).
- **Resumos anuais**.
- **Totais do contrato**.
- **Indicadores agrupados (multi-UC)**.

Essas views apenas **agregam** o que já foi calculado, sem introduzir novas fórmulas complexas.

---

## 4. Organização em módulos de domínio

Cada grupo de fórmulas fica em um **módulo lógico**, alinhado ao conceito do negócio e ao documento de fórmulas existente:

- **`consumo`**: \(C_m\), \(C^{loss}_m\), tratamento de perdas.
- **`demanda`**: relações com \(dp_m\), \(dfp_m\) quando for necessário em outras contas.
- **`mercado_cativo`**: tudo que compõe \(ACR_m\).
- **`mercado_livre`**: \(EXP_m\), divisor, \(ACL_{base,m}\), \(Sub_{PIS,m}\), \(Sub_{ICMS,m}\), \(ACL_m\).
- **`economia`**: \(Economia_m\), desconto equivalente (FIXED), etc.
- **`preco`**: todas as variantes de \(Preco_m\).
- **`receita_margem`**: \(Receita_m\), \(Margem_m\), \(FC_m\).
- **`indicadores`**: VPL, TIR.
- **`agregacao`**: agregação multi-UC, desconto final ponderado, agregações anuais.

Cada módulo define **fórmulas primitivas** e, opcionalmente, **sub-pipelines específicos** daquele domínio.

---

## 5. Modelo de "nó de cálculo" (para derivar cálculos)

Para permitir **derivação** e reuso máximo, podemos modelar cada fórmula como um **nó de cálculo** com metadados:

- **id**: identificador único (ex.: `mercado_livre.ACL_m`).
- **descrição**: texto humano que referencia a fórmula do documento.
- **entradas**: nomes e tipos dos parâmetros (ex.: `ACR_m`, `ACL_m`, `d`, `C_loss_m`, ICMS, etc.).
- **saídas**: nome e tipo do resultado (ex.: `Preco_m`).
- **dependências**: outros nós que precisam ser avaliados antes (por id).
- **unidade**: R$, MWh, %, etc.

Com isso, podemos montar um **grafo acíclico (DAG)** onde:

- Um **pipeline** é apenas a lista de nós alvo (ex.: quero `Economia_m` e `Preco_m`).
- O engine resolve automaticamente **todas as dependências** (ACR, ACL, etc.) em ordem topológica.
- Fica fácil **adicionar um novo indicador** (novo nó) reaproveitando tudo que já existe.

---

## 6. Estratégia para derivar cálculos

Com o modelo de nós de cálculo:

- Podemos **rodar apenas parte do grafo**:
  - ex.: preciso apenas do custo ACR para fins de relatório regulatório.
- Podemos **comparar cenários** alterando apenas alguns parâmetros de entrada (ex.: ICMS, d, incentivos) e reutilizando todo o grafo.
- Podemos **criar derivados**:
  - ex.: um novo indicador de risco que depende de \(FC_m\) e VPL; basta adicionar um nó em `indicadores` que consome esses resultados.

Além disso:

- Fica simples versionar o **`engineVersion`**: cada conjunto de nós/pipelines pode ter uma versão associada.
- Podemos registrar na base **quais nós foram executados** para reconstruir ou auditar o cálculo depois (útil para a matriz e depuração).

---

## 7. Exemplo conceitual (mensal)

Para um mês \(m\):

1. **Nós básicos** (`consumo`, `demanda`, `tarifas`, `tributos`):
   - recebem os dados de entrada (já carregados de tarifário, contrato, etc.).

2. **Nós de mercado cativo** (`mercado_cativo`):
   - calculam \(ACR_m\).

3. **Nós de mercado livre** (`mercado_livre`):
   - calculam \(EXP_m\), divisor, \(ACL_{base,m}\), \(Sub_{PIS,m}\), \(Sub_{ICMS,m}\), \(ACL_m\).

4. **Nós de economia e preço** (`economia`, `preco`):
   - calculam \(Economia_m\), \(Preco_m\), FIXED, etc.

5. **Nós de resultado financeiro** (`receita_margem`):
   - calculam \(Receita_m\), \(Margem_m\), \(FC_m\).

6. **Horizonte completo** (`indicadores`):
   - usam \(FC_m\) ao longo de \(N\) para VPL e TIR.

Se, no futuro, precisarmos de **apenas um subconjunto** (ex.: só \(Economia_m\)), o pipeline pede apenas o nó `economia.Economia_m` e o motor resolve o mínimo necessário.

---

## 8. Como isso ajuda na implementação

- **Reaproveito**: uma mesma fórmula primitiva é usada por vários produtos/opções, mudando apenas entradas (tarifas, incentivos, horizonMonths, etc.).
- **Derivação**: novos indicadores ou variações de cálculo são adicionados como **novos nós** ou **novos pipelines**, sem reescrever o núcleo.
- **Teste unitário**: cada fórmula primitiva é testada isoladamente; pipelines são testados como composições.
- **Rastreabilidade**: é possível registrar para cada simulação quais nós foram executados e com quais entradas/saídas, facilitando auditoria.

Em próximos passos, este modelo pode ser traduzido para a estrutura da engine em `src/simulations/engine`, com arquivos/módulos alinhados aos domínios descritos acima e um **orquestrador de grafo de cálculo** que executa os nós conforme os pipelines definidos.

---

## 9. Performance e execução no horizonte

A API precisa devolver resultados para **vários meses** (36, 60 ou 84). A forma de executar o grafo impacta diretamente a performance.

### 9.1. Executar por nó no horizonte, não por mês no grafo

Em vez de, para cada mês \(m\), rodar o DAG inteiro (o que gera \(N \times \text{nós}\) execuções), o motor deve:

- Rodar **cada nó uma vez**, com **entradas e saídas vetorizadas** para todo o horizonte.
- Exemplo: em vez de `for m = 1..N { ACR_m = calcACR(inputs_m) }`, fazer `ACR[1..N] = calcACR(inputs)` onde `inputs` já contém arrays por mês (cp, cfp, tarifas por mês, etc.).
- O orquestrador: (1) ordena o grafo em ordem topológica; (2) para cada nó, invoca **uma vez** a função com o horizonte inteiro; (3) guarda os vetores (ACR[], ACL[], Economia[], etc.) para consumo pelos nós downstream.

Assim reduz-se o número de chamadas e melhora-se cache e possibilidade de otimização.

### 9.2. Preparar a entrada uma vez

- **Tarifas por mês**: resolver vigência (qual período cobre cada mês) **uma vez** para \(m = 1..N\) e montar estruturas indexadas por mês (ou por período).
- **Tributos e fatores** (ICMS, PIS, COFINS, incentivo, loss): em geral constantes no horizonte; calcular **uma vez** o divisor, \((1 + loss)\), fatores de subvenção, etc., e reutilizar em todos os meses.
- **Consumo e demanda**: já chegam como arrays no request; evitar retrabalho.

### 9.3. Paralelismo por UC

- **Dentro de uma UC**: os meses compartilham a mesma cadeia; o ganho está em vetorizar (item 9.1).
- **Entre UCs**: os cálculos são independentes. Com várias unidades consumidoras, processar cada UC em **worker threads** ou **promises paralelas** (ex.: `Promise.all` por UC), cada uma rodando o pipeline vetorizado para os \(N\) meses daquela UC. Usar um pool limitado (ex.: número de CPUs − 1) para não criar overhead.

### 9.4. Fórmulas vetorizadas e alocação

- Cada primitiva deve operar em **arrays**: ex. `ACR[m] = f(cp[m], cfp[m], ...)` para todo \(m\), em um único passe.
- **Prealocar** os vetores de saída (ACR, ACL, Economia, Preço, FC, etc.) com tamanho \(N\) e preencher em um passe; evita realocações e GC.
- Onde a regra de negócio permitir, usar **number** em intermediários e **Decimal** apenas nos valores finais/persistência para reduzir custo por mês (configurável se necessário).

### 9.5. Resposta e matriz sob demanda

- Se `includeMatrix === false`, não montar a estrutura completa de matriz no payload; devolver apenas vetores agregados (por mês ou por ano) e indicadores (VPL, TIR, totais).
- Se `includeMatrix === true`, montar a matriz a partir dos **arrays já calculados** em um único passe, sem recalcular.

### 9.6. Indicadores no horizonte (VPL, TIR)

- **VPL**: um único loop sobre `FC[1..N]` com os fatores \((1+r)^{-m}\).
- **TIR**: iterar (Newton-Raphson ou bissection) usando o array `FC[]` já em memória; não recomputar fluxo por mês a cada iteração.

### 9.7. Resumo (performance)

| Aspecto | Abordagem |
|--------|-----------|
| Ordem de execução | Uma vez o grafo em ordem topológica; cada nó roda **uma vez** para **todo o horizonte** (vetores de tamanho \(N\)). |
| Entrada | Preparar vigência, tributos e fatores **uma vez**; consumo/demanda já como arrays. |
| Memória | Prealocar vetores por nó; evitar objetos gigantes por mês. |
| Múltiplas UCs | Paralelizar por UC (workers/promises), cada UC com pipeline vetorizado. |
| Resposta | Montar matriz só se `includeMatrix === true`; agregar a partir dos vetores já calculados. |
| Decimal | Usar onde a regra exige; considerar number em intermediários se a precisão permitir. |

---

## 10. Documentação para desenvolvedores

É necessário **documentar esta ideia e a forma como ela se materializa em código**, para que outros desenvolvedores entendam:

- **Onde está o desenho**: este documento (`docs/calcs/formulas_organizacao.md`) descreve o modelo (camadas, nós, pipelines, performance). Manter aqui a visão conceitual e a estratégia de execução.
- **Onde está o código**: na engine (`src/simulations/engine`), mapear explicitamente:
  - quais módulos/arquivos implementam cada domínio (consumo, mercado_cativo, mercado_livre, economia, preco, receita_margem, indicadores, agregacao);
  - onde fica o orquestrador do grafo e como ele invoca os nós em ordem topológica com vetores;
  - como os nós recebem entradas vetorizadas (por mês) e devolvem saídas vetorizadas.
- **Como os documentos se ligam**: um README ou doc na pasta da engine (ex.: `src/simulations/engine/README.md`) deve referenciar `docs/calcs/formulas_final.md` (fórmulas matemáticas), `docs/calcs/formulas_organizacao.md` (organização e performance) e explicar em poucas palavras o fluxo: request → preparação de entrada → execução do pipeline vetorizado → montagem da resposta (e matriz se solicitada).
- **Rastreabilidade**: ao alterar uma fórmula ou um nó, atualizar o doc de fórmulas e/ou o de organização conforme o caso, e deixar claro no código (comentários ou JSDoc) qual fórmula ou nó está implementado, para facilitar manutenção e onboarding.

Com isso, qualquer dev consegue entender tanto a **ideia** (docs) quanto **onde e como** ela está implementada (código + README da engine).