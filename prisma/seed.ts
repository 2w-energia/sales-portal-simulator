import { PrismaClient } from '@prisma/client';
import { createHmac } from 'crypto';

const KEY_PREFIX_LENGTH = 8;
const TEST_PLAIN_KEY = 'test-key-12345678';

function hashKey(plainKey: string, pepper: string): string {
  return createHmac('sha256', pepper).update(plainKey).digest('hex');
}

// Ao rodar local (npx prisma db seed), .env pode ter localhost:5432; o Postgres do compose está em 5434
function getDatasourceUrl(): string {
  const url = process.env.DATABASE_URL ?? '';
  if (url.includes('@localhost:5432/') || url.includes('@127.0.0.1:5432/')) {
    return url.replace(/:5432\//, ':5434/');
  }
  return url;
}

const prisma = new PrismaClient({
  datasourceUrl: getDatasourceUrl() || undefined,
});

async function main() {
  const pepper = process.env.API_KEY_PEPPER || 'dev-pepper';

  const prefix = TEST_PLAIN_KEY.slice(0, KEY_PREFIX_LENGTH);
  const keyHash = hashKey(TEST_PLAIN_KEY, pepper);

  const client = await prisma.apiClient.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Dev Client',
      isActive: true,
    },
  });

  await prisma.apiKey.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: { keyHash, prefix, scopes: ['simulations:read', 'simulations:write', 'webhooks:read', 'webhooks:write'] },
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      clientId: client.id,
      name: 'Dev API Key',
      prefix,
      keyHash,
      scopes: ['simulations:read', 'simulations:write', 'webhooks:read', 'webhooks:write'],
      isActive: true,
    },
  });

  console.log('Seed OK. Use API Key:', TEST_PLAIN_KEY);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
