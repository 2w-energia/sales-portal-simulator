export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  database: {
    url: process.env.DATABASE_URL,
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD ?? undefined,
    url: process.env.REDIS_URL,
  },
  api: {
    keyHeader: 'X-API-Key',
    idempotencyHeader: 'Idempotency-Key',
    keyPepper: process.env.API_KEY_PEPPER ?? '',
  },
  queue: {
    simulations: {
      name: 'simulations',
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential' as const, delay: 1000 },
        removeOnComplete: { count: 1000 },
      },
    },
  },
});
