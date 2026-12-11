import 'dotenv/config';
import { Pool } from 'pg';
import { createApp } from './app.js';
import { PostgresStoreRepository } from './db/postgresRepo.js';
import { initializeDatabase } from './db/schema.js';
import { StoreService } from './domain/storeService.js';

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const normalizedUrl = connectionString.includes('sslmode=require')
    ? connectionString.replace('sslmode=require', 'sslmode=verify-full')
    : connectionString;

  const isLocal = /localhost|127\.0\.0\.1/i.test(normalizedUrl);
  const pool = new Pool({
    connectionString: normalizedUrl,
    max: 5,
    ssl: !isLocal && !normalizedUrl.includes('sslmode=') ? true : undefined,
  });

  await initializeDatabase(pool);

  const repo = new PostgresStoreRepository(pool);
  const service = new StoreService(repo);

  const app = createApp({
    service,
    checkDb: async () => {
      try {
        await pool.query('SELECT 1');
        return true;
      } catch {
        return false;
      }
    },
  });

  const port = Number(process.env.PORT ?? 3000);
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Al-Souq Al-Kabeer store running on http://0.0.0.0:${port}`);
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
    process.exit(0);
  };

  process.on('SIGTERM', () => {
    void shutdown();
  });
  process.on('SIGINT', () => {
    void shutdown();
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
