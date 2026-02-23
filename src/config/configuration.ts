export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  database: {
    url: process.env.DATABASE_URL,
  },
  api: {
    keyHeader: 'X-API-Key',
    idempotencyHeader: 'Idempotency-Key',
    keyPepper: process.env.API_KEY_PEPPER ?? '',
  },
});
