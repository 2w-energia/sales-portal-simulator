# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

Formato livre inspirado em [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

- Documentação adicional de contrato, modelo assíncrono e fórmulas (docs em evolução).
- Eventuais ajustes finos nas fórmulas conforme novos estudos de mercado.

## 2026-03-12

### Added

- `feat(app): registra ClientsModule e ajusta cálculo de preço`  
  - Registra `ClientsModule` no `AppModule`.  
  - Ajusta cálculo de preço da energia no engine de simulação para usar `Receita_m / C_loss_m`, alinhando as fórmulas de negócio.

### Changed

- Alinhamento do engine às fórmulas de negócio documentadas em `docs/calcs/formulas-explicacao.md`:  
  - Consolida o **ACL** para incluir encargos do sistema (ESS/EER) e custo de compra da energia no mercado (`Encargos_m = C^{loss}_m * P_encargos`, `Energia_m = C^{loss}_m * P_mercado`).  
  - Garante que o **ACR** não inclui encargos regulatórios (bandeiras etc.), seguindo a definição regulatória.  
  - Atualiza a regra de **preço da energia** para refletir o modelo `Preco_m = Receita_m / C^{loss}_m`, utilizando a receita/ticket do cliente como base do preço.  
  - Estende os **horizontes de simulação** para `{36, 60, 84, 120, 180}` meses (3, 5, 7, 10 e 15 anos), conforme a documentação oficial.

## 2026-03-06

### Added

- `feat(webhooks): adiciona módulo de webhooks`  
  - Cria módulo de webhooks para disparo de eventos de simulação (`simulation.created`, `simulation.queued`, `simulation.processing`, `simulation.completed`, `simulation.failed`).  
  - Integra com modelo de dados (`webhook_subscriptions`, `webhook_delivery_attempts`) para registro de tentativas e retries.

- `feat(queue): adiciona módulo de fila Bull para simulações`  
  - Cria módulo de fila baseado em Bull para processamento assíncrono de simulações.  
  - Suporta enfileiramento, retries e workers dedicados.

- `feat(simulations): fluxo assíncrono, DTOs e repositório`  
  - Introduz fluxo assíncrono para simulações com status `RECEIVED → QUEUED → PROCESSING → COMPLETED/FAILED`.  
  - Adiciona DTOs específicos para criação/consulta de simulações e repositório dedicado.

- `feat(config): adiciona configuração para fila e webhooks`  
  - Adiciona chaves de configuração para Redis/fila e webhooks (URLs, timeouts, retries).  
  - Integra com módulo de configuração central (`configuration` e `env.validation`).

- `feat(common): adiciona validators reutilizáveis`  
  - Cria validadores compartilhados (por exemplo, para horizontes de simulação, campos de consumo, etc.).  
  - Reutilização em DTOs de simulação e outros módulos.

- `feat(app): registra QueueModule e WebhooksModule`  
  - Registra `QueueModule` e `WebhooksModule` no `AppModule`, habilitando fluxo assíncrono e notificações.

### Changed

- `test(simulations): adiciona testes do SimulationsService`  
  - Amplia cobertura de testes para o serviço de simulações, garantindo comportamento do fluxo assíncrono e integração com o engine.

### Internal

- `feat(prisma): adiciona status assíncrono e modelo de webhooks`  
  - Atualiza schema Prisma com campos de status assíncrono, histórico e tabelas de webhooks.  
  - Cria migrations correspondentes para `simulation_runs`, `simulation_status_history`, `simulation_events`, `webhook_subscriptions` e `webhook_delivery_attempts`.

- `feat(auth): adiciona guard de escopos e decorator @Scopes`  
  - Introduz controle de acesso baseado em escopos por API key.  
  - Permite diferenciar permissões de leitura/escrita em endpoints.

- `chore(deps): atualiza dependências e configuração do projeto`  
  - Atualiza dependências NPM e ajustes em configuração do NestJS/TypeScript.

## 2026-03-02

### Added

- `feat(simulations): add API key scopes for write/read and document 403`  
  - Habilita escopos de leitura/escrita em simulações usando API keys.  
  - Documenta respostas HTTP 403 para acesso negado.

### Changed

- `refactor(simulations): use custom validators for dp/dfp and extract horizon validator`  
  - Refatora validações de demanda (`dp`, `dfp`) e extrai validator de horizonte de simulação para uso compartilhado.

- `refactor(common): use NestJS Logger in LoggingInterceptor`  
  - Passa a usar `NestJS Logger` no interceptor de logging, padronizando logs estruturados.

### Internal

- `chore: add validate script and supertest dependency`  
  - Adiciona script `npm run validate` (lint, build, etc.) e dependência `supertest` para testes end-to-end.

## 2026-02-27

### Added

- `feat(engine): implementa engine de simulação com expressões`  
  - Implementa engine de simulação baseado em expressões (ACR, ACL, economia, desconto, preço, receita, margem, VPL/TIR, etc.).  
  - Gera matriz de resultados por mês e por unidade consumidora.

- `feat(simulations): integra engine e ajusta DTO de resposta`  
  - Integra engine de simulação com o módulo de simulações HTTP.  
  - Ajusta DTO de resposta para retornar resultados mês a mês e demais métricas.

### Changed

- `test(engine): add fixtures, invariants and benchmarks`  
  - Adiciona fixtures de teste e invariantes para o engine, além de benchmarks básicos de performance.

- `chore(docker): atualiza configuração do docker-compose`  
  - Ajusta `docker-compose` para melhor experiência de desenvolvimento (healthchecks, volumes, etc.).

### Docs

- `docs(engine): adiciona documentação da engine, cálculos e exemplos`  
  - Documenta fórmulas do simulador, explicando conceitos de ACR, ACL, economia, desconto, preço, margem e indicadores financeiros.

## 2026-02-23

### Added

- `feat(common): adiciona requestId e logging estruturado`  
  - Middleware para injetar `X-Request-Id` e correlacionar logs por requisição.  
  - Logging estruturado com contexto (path, método, tempo de resposta, status).

- `feat(health): extrai lógica de health check para HealthService`  
  - Encapsula checagens de saúde (API e banco de dados) em `HealthService`.

### Changed

- `refactor(simulations): ports para repositório e engine, transação atômica e constantes`  
  - Refatora módulo de simulações para usar ports/repositórios ao invés de acesso direto a Prisma.  
  - Garante transações atômicas em operações críticas e centraliza constantes de domínio.

### Fixed

- `fix(simulations): require AuthModule and cast JSON payloads to Prisma types`  
  - Corrige dependência de `AuthModule` em simulações.  
  - Garante cast correto de payloads JSON para tipos Prisma.

### Docs

- `docs(simulations): documenta 429 e corpo da API no Swagger`  
  - Documenta limite de requisições (`429 Too Many Requests`) e exemplos de payload/resposta.

- `docs: atualiza checklist de boas práticas e adiciona doc de planejamento`  
  - Atualiza checklist de boas práticas (arquitetura, validação, segurança, observabilidade).  
  - Adiciona documento de planejamento do projeto.

- `docs: add project README and formulas documentation`  
  - Cria `README.md` inicial do projeto.  
  - Adiciona documentação das fórmulas do simulador.

- `docs: remove old formulas document`  
  - Remove documento de fórmulas antigo, substituído por versão consolidada.

### Internal

- `chore(deps): update package-lock.json`  
  - Atualiza lockfile de dependências.

- `chore(prisma): add snake_case column mapping to ApiClient`  
  - Ajusta mapeamento de colunas snake_case no schema Prisma de `ApiClient`.

- `chore(docker): map Postgres to host port 5433`  
  - Mapeia porta do Postgres para 5433 para evitar conflito local.

## 2026-02-22

### Added

- `feat(simulations): add simulations module and engine stub`  
  - Cria módulo inicial de simulações com stub de engine.

- `feat(health): add health check endpoint`  
  - Adiciona endpoint `/health` para verificação de liveness/readiness.

- `feat(auth): add API key authentication`  
  - Implementa autenticação por API key (`X-API-Key`) com prisma e guarda de autenticação.

### Internal

- `chore(prisma): add Prisma schema, module and migrations`  
  - Adiciona schema Prisma, módulo e migrations iniciais (clientes, api_keys, simulation_runs).

- `chore(config): add configuration and env validation`  
  - Cria módulo de configuração centralizado e validação de variáveis de ambiente.

- `chore: initial NestJS project structure`  
  - Inicializa estrutura base do NestJS (módulos principais, main bootstrap).

- `chore: add .gitignore and env examples`  
  - Adiciona `.gitignore` e arquivos `.env.example` para facilitar setup.

