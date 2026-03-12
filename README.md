# Energy Simulator API

API para simulação de contratos de energia, com resultados mês a mês e persistência com TTL.

---

## 1. Propósito

Esta API permite:

- **Simular contratos de energia** com base em consumo (ponta/fora ponta), demanda, tarifas e horizonte (3, 5 ou 7 anos).
- **Retornar resultados mês a mês** (ACR, ACL, economia, desconto, preço, comissões, etc.) para cada unidade consumidora.
- **Persistir** cada request e response com **TTL** (tempo de vida), status e versão do engine.
- **Fluxo assíncrono** (em evolução): registro da simulação, fila, worker e **webhooks** para notificação de mudança de status (RECEIVED → QUEUED → PROCESSING → COMPLETED/FAILED).
- **Autenticar** via API Key (`X-API-Key`) e opcionalmente usar **Idempotency-Key** para evitar duplicidade.

Ela substitui um simulador anterior em Java, expondo o cálculo como serviço HTTP com documentação OpenAPI e stack NestJS + Prisma + PostgreSQL.

---

## 2. Requisitos e como instalar

### Requisitos

- **Node.js** 20+
- **npm** (ou pnpm/yarn)
- **Docker** e **Docker Compose** (recomendado para subir Postgres e/ou a API)
- **PostgreSQL** 16 (se rodar o banco localmente sem Docker)

### Instalação rápida

1. **Clone o repositório** e entre na pasta do projeto.

2. **Configure o ambiente:**

   ```bash
   cp .env.example .env
   ```

   Ajuste no `.env` se precisar:

   | Variável         | Uso                                                                 |
   |------------------|---------------------------------------------------------------------|
   | `DATABASE_URL`   | Conexão PostgreSQL (ex.: `postgresql://sim:sim@localhost:5432/simulator`) |
   | `PORT`           | Porta da API (padrão `3000`)                                        |
   | `API_KEY_PEPPER` | Pepper para hash das API keys (em produção use um segredo forte)    |

3. **Subir com Docker (recomendado para dev):**

   ```bash
   docker-compose up
   ```

   - **API:** http://localhost:3000  
   - **Swagger:** http://localhost:3000/api  
   - **Postgres:** localhost:5432 (usuário/senha/db: `sim` / `sim` / `simulator`)

4. **Ou rodar localmente (Node + Postgres):**

   ```bash
   npm install
   npx prisma generate
   docker-compose up -d postgres
   npx prisma migrate deploy
   npx prisma db seed
   npm run start:dev
   ```

   O **seed** cria um cliente e uma API key de teste para usar nos endpoints.

---

## 3. Como obter informações da API

### Documentação interativa (Swagger)

- Abra **http://localhost:3000/api** no navegador.
- Clique em **Authorize** e informe a API key (ex.: `test-key-12345678`, após rodar o seed).
- Teste **POST /v1/simulations** e **GET /v1/simulations/:id** pela interface.

### Autenticação

- Todos os endpoints em `/v1/simulations` exigem o header **`X-API-Key`** com a chave do cliente.
- Opcional: **`Idempotency-Key`** no POST para evitar criar simulações duplicadas em retentativas.

### Health check (sem autenticação)

```bash
curl -s http://localhost:3000/health | jq
```

Resposta esperada: `{ "status": "ok", "database": "connected" }`.

### Contrato da API

- **POST /v1/clients/register** — Registra um cliente, gera uma API key e retorna os dados básicos (id, name, apiKey prefix, isActive). Ideal para onboarding automatizado.
- **POST /v1/simulations** — Cria uma simulação; body com `productId`, `optionCd`, `horizonMonths` (36 | 60 | 84), `consumerUnits` (com `cp`, `cfp`, `dp`, `dfp`, etc.). Retorna `id`, `status`, `engineVersion`, `results[]` com `months[]` por UC (acr, acl, price, discount, economy, commissions, etc.). No fluxo assíncrono pode retornar **202 Accepted** com dados mínimos para consulta posterior.
- **GET /v1/simulations/:id** — Retorna o resultado persistido da simulação (ou o status atual se ainda em processamento), se não expirado e autorizado pela API key.
- **(em evolução) Webhooks de simulação** — Inscrição de URLs para receber eventos de mudança de status da simulação (`simulation.created`, `simulation.queued`, `simulation.processing`, `simulation.completed`, `simulation.failed`) com assinatura HMAC.

Detalhes dos campos de request/response estão em **`docs/CONTRACT.md`**. O modelo de dados (status assíncrono, histórico, webhooks e entregas) está descrito em **`docs/CODEMAP.md`**.

---

## 4. Como obter mais detalhes (documentação)

A pasta **`docs/`** concentra a documentação do projeto:

| Documento | Conteúdo |
|-----------|----------|
| **CONTRACT.md** | Contrato da API: autenticação, payloads de POST/GET, formatos de resposta. |
| **SETUP.md** | Guia completo de setup: variáveis de ambiente, Docker vs local, seed, testes com curl e Swagger, scripts úteis. |
| **CODEMAP.md** | Mapa do código: stack, estrutura de pastas, conceitos (SimulationRun, status assíncrono, webhooks), banco (incl. webhook_subscriptions, webhook_delivery_attempts), Docker e AWS. |
| **Fórmulas do Simulador** | Regras de cálculo: ACR, ACL, economia, desconto, preço, receita, margem, fluxo de caixa, VPL/TIR, agregação de UCs. |
| **BEST-PRACTICES-CHECKLIST.md** | Checklist de boas práticas (arquitetura, validação, segurança, observabilidade). |

Para desenvolvimento e deploy, comece por **SETUP.md** e **CONTRACT.md**; para entender o domínio e as fórmulas, use **CODEMAP.md** e o documento de fórmulas.
