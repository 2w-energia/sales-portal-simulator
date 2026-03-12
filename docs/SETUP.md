# Resumo — Subir o ambiente e testar

Guia rápido para subir o ambiente e executar testes manuais na API do Energy Simulator.

---

## Pré-requisitos

- **Node.js** 20+
- **npm** (ou pnpm/yarn)
- **Docker** e **Docker Compose** (para subir com containers)
- **PostgreSQL** 16 (se rodar o banco localmente sem Docker)

---

## 1. Variáveis de ambiente

Copie o template e ajuste se precisar:

```bash
cp .env.example .env
```

Edite `.env`:

| Variável        | Uso                                                                 |
|-----------------|---------------------------------------------------------------------|
| `DATABASE_URL`  | Conexão PostgreSQL. Local: `postgresql://sim:sim@localhost:5432/simulator`. Com Postgres via Docker: use porta **5440** (ex.: `postgresql://sim:sim@localhost:5440/simulator`). |
| `PORT`          | Porta da API (padrão `3000`)                                       |
| `API_KEY_PEPPER`| Pepper para hash das API keys (em produção use segredo forte)      |

Para **Docker (dev)** o `.env` pode ser o padrão; o compose injeta `DATABASE_URL` no serviço da API.

---

## 2. Subir o ambiente

### Opção A — Tudo com Docker (recomendado para dev)

Sobe Postgres + API com hot reload e aplica migrações na subida:

```bash
docker-compose up
```

- **API:** http://localhost:3002  
- **Swagger:** http://localhost:3002/api  
- **Postgres:** localhost:5440 (usuário/senha/db: `sim`/`sim`/`simulator`)

Para rodar em background:

```bash
docker-compose up -d
```

### Opção B — Local (Node + Postgres)

1. Instalar dependências e gerar o cliente Prisma:

```bash
npm install
npx prisma generate
```

2. Subir o Postgres (ex.: só o banco via Docker):

```bash
docker-compose up -d postgres
```

3. Aplicar migrações (init + status assíncrono e webhooks):

```bash
npx prisma migrate deploy
```

4. (Opcional) Seed — criar cliente e API key de teste:

```bash
npx prisma db seed
```

5. Iniciar a API:

```bash
npm run start:dev
```

- **API:** http://localhost:3000  
- **Swagger:** http://localhost:3000/api  

Com **Docker (Opção A)** a API e o Swagger ficam na porta **3002**; com **Local (Opção B)** na porta definida em `PORT` (padrão 3000).

---

## 3. API key para testes

Os endpoints `/v1/simulations` exigem o header **`X-API-Key`**.

Depois de rodar o seed, use:

- **API Key (dev):** `test-key-12345678`

Se não usar o seed, crie manualmente no banco (ou via Prisma Studio `npx prisma studio`):

1. Inserir em `api_clients`: um registro com `name` e `isActive = true`.
2. Inserir em `api_keys`: `client_id`, `name`, `prefix` (8 primeiros caracteres da chave), `key_hash` (HMAC-SHA256 com o mesmo `API_KEY_PEPPER` da aplicação), `is_active = true`.

---

## 4. Testes manuais

Use a porta **3002** se subiu com Docker (Opção A), ou **3000** se está rodando local (Opção B). Nos exemplos abaixo, substitua `PORT` por 3002 ou 3000 conforme o caso.

### Health (sem autenticação)

```bash
curl -s http://localhost:PORT/health | jq
```

Resposta esperada: `{ "status": "ok", "database": "connected" }`.

### Swagger

1. Abrir http://localhost:PORT/api (PORT = 3002 com Docker, 3000 local).  
2. Clicar em **Authorize** e informar a API key (ex.: `test-key-12345678`).  
3. Testar **POST /v1/simulations** e **GET /v1/simulations/:id** pela interface.

### POST /v1/simulations (criar simulação)

```bash
curl -s -X POST http://localhost:PORT/v1/simulations \
  -H "Content-Type: application/json" \
  -H "X-API-Key: test-key-12345678" \
  -d '{
    "productId": "prod-001",
    "optionCd": "OPT-A",
    "horizonMonths": 36,
    "consumerUnits": [{
      "ucId": "uc-001",
      "state": "SP",
      "categoryCd": "RESIDENTIAL",
      "cp": [100, 101, 102, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135],
      "cfp": [50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85],
      "dp": 10,
      "dfp": 1
    }]
  }' | jq
```

O array `cp` (e `cfp`) deve ter exatamente **36** elementos para `horizonMonths: 36`. Ajuste o tamanho para 60 ou 84 se usar outros horizontes.

### GET /v1/simulations/:id

Use o `id` retornado no POST:

```bash
curl -s http://localhost:PORT/v1/simulations/SEU_UUID_AQUI \
  -H "X-API-Key: test-key-12345678" | jq
```

### Idempotência (opcional)

Para repetir a mesma criação sem duplicar:

```bash
curl -s -X POST http://localhost:PORT/v1/simulations \
  -H "Content-Type: application/json" \
  -H "X-API-Key: test-key-12345678" \
  -H "Idempotency-Key: meu-key-unico-123" \
  -d '{ ... }' | jq
```

---

## 5. Scripts úteis

| Comando | Descrição |
|--------|------------|
| `npm run start:dev` | API em modo watch (local) |
| `npm run build` | Build de produção |
| `npm run start:prod` | Roda `dist/main.js` (após build) |
| `npx prisma migrate deploy` | Aplica migrações pendentes |
| `npx prisma migrate dev --name <nome>` | Cria nova migração (dev) |
| `npx prisma studio` | Interface no browser para o banco |
| `npx prisma db seed` | Roda o seed (cliente + API key de teste) |
| `docker-compose up` | Sobe ambiente dev (Postgres + API) |
| `docker-compose -f docker-compose.prod.yml up --build` | Build e sobe em modo produção |

---

## 6. Resumo mínimo (checklist)

1. `cp .env.example .env` e ajustar `DATABASE_URL` (e `API_KEY_PEPPER` se quiser). Para Postgres via Docker use porta 5440 em `DATABASE_URL`.  
2. **Docker:** `docker-compose up` e acessar http://localhost:3002/api.  
   **Local:** `npm install && npx prisma generate && docker-compose up -d postgres && npx prisma migrate deploy && npx prisma db seed && npm run start:dev`.  
3. Testar: `curl http://localhost:3002/health` (Docker) ou `curl http://localhost:3000/health` (local) e depois POST/GET em `/v1/simulations` com header `X-API-Key: test-key-12345678` (após seed).
