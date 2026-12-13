import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  __v3PgClient?: postgres.Sql;
  __v3ConfigCache?: { data: Record<string, string>; expiresAt: number };
};

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  if (!globalForDb.__v3PgClient) {
    const isLocalDb =
      url.includes('localhost') ||
      url.includes('127.0.0.1') ||
      url.includes('@postgres:') ||
      url.includes('sslmode=disable');
    globalForDb.__v3PgClient = postgres(url, {
      prepare: false,
      fetch_types: false,
      ssl: isLocalDb ? false : 'require',
      max: Number(process.env.DB_MAX_CONNECTIONS || 6),
      idle_timeout: 20,
      max_lifetime: 300,
      connect_timeout: 12,
      keep_alive: 30,
    });
  }
  return drizzle(globalForDb.__v3PgClient, { schema });
}

export async function getRuntimeConfigs(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && globalForDb.__v3ConfigCache && globalForDb.__v3ConfigCache.expiresAt > now) {
    return globalForDb.__v3ConfigCache.data;
  }

  const db = getDb();
  const rows = await db.select().from(schema.config);
  const map: Record<string, string> = {};
  for (const r of rows) {
    if (r.name && r.value !== null && r.value !== undefined) {
      map[r.name] = r.value;
    }
  }

  globalForDb.__v3ConfigCache = {
    data: map,
    expiresAt: now + 30_000,
  };
  return map;
}

export function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    'https://aiimagevideo.io'
  ).replace(/\/+$/, '');
}
