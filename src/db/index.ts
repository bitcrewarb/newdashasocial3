import { Pool, type PoolConfig } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema.ts';

export function isPostgresConfigured(): boolean {
  return Boolean(
    (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('postgres')) ||
      (process.env.SQL_HOST && process.env.SQL_DB_NAME) ||
      (process.env.POSTGRES_HOST && process.env.POSTGRES_DB)
  );
}

function buildPoolConfig(): PoolConfig {
  const max = Math.min(30, Math.max(2, Number(process.env.PG_POOL_MAX || 12)));
  const sslEnabled = process.env.PG_SSL === 'true' || process.env.PG_SSL === '1';
  const sslConfig = sslEnabled
    ? { rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED !== 'false' }
    : false;
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('postgres')) {
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: sslConfig,
      max,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    };
  }
  return {
    host: process.env.SQL_HOST || process.env.POSTGRES_HOST || 'localhost',
    port: Number(process.env.SQL_PORT || process.env.POSTGRES_PORT || 5432),
    user: process.env.SQL_USER || process.env.POSTGRES_USER || 'postgres',
    password: process.env.SQL_PASSWORD || process.env.POSTGRES_PASSWORD || '',
    database: process.env.SQL_DB_NAME || process.env.POSTGRES_DB || 'dashamarg',
    ssl: sslConfig,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };
}

let poolInstance: Pool | null = null;
let drizzleInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;

/**
 * Lazily returns the shared PostgreSQL pool (no eager startup probe).
 */
export function getPgPool(): Pool {
  if (!poolInstance) {
    poolInstance = new Pool(buildPoolConfig());
    poolInstance.on('error', (err) => {
      console.error('[pg_pool] idle client error:', err.message);
    });
  }
  return poolInstance;
}

export function getPgDb() {
  if (!drizzleInstance) {
    drizzleInstance = drizzle(getPgPool(), { schema });
  }
  return drizzleInstance;
}

export async function closePgPool(): Promise<void> {
  if (poolInstance) {
    const p = poolInstance;
    poolInstance = null;
    drizzleInstance = null;
    await p.end();
  }
}
