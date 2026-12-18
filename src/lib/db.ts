import { Pool, type PoolClient } from 'pg';

declare global {
  var __pgPool: Pool | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured in environment variables.');
  }

  const useSsl =
    connectionString.includes('sslmode=require') ||
    process.env.DATABASE_SSL === 'true';

  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
}

export function getDb(): Pool {
  if (!globalThis.__pgPool) {
    globalThis.__pgPool = createPool();
  }
  return globalThis.__pgPool;
}

export const db: Pool = new Proxy({} as Pool, {
  get(_target, prop, receiver) {
    const pool = getDb();
    const value = Reflect.get(pool, prop, receiver);
    return typeof value === 'function' ? value.bind(pool) : value;
  },
});

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getDb().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}