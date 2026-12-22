import { Pool, type PoolConfig } from 'pg';
import { isPostgresConfigured } from '../../db/index.ts';
import type { AppDb } from '../db/app_db';
import { getAppDb, initPostgresSchema, isExternalPostgresActive } from '../db/database';

export type DatabaseBackendMode = 'postgres';

export interface DatabaseBackendPreference {
  mode: DatabaseBackendMode;
  updatedAt: string | null;
  updatedBy: string | null;
  source: 'setting' | 'default';
}

export interface PostgresProbeResult {
  configured: boolean;
  ok: boolean;
  latencyMs: number | null;
  targetHost: string | null;
  databaseName: string | null;
  sslEnabled: boolean;
  serverVersion: string | null;
  tableCount: number | null;
  expectedTableCount: number;
  missingTables: string[];
  idempotencyUniqueIndexPresent: boolean | null;
  schemaReady: boolean;
  message: string;
}

export interface EffectiveDatabaseStatus {
  selectedMode: DatabaseBackendMode;
  activeAppDb: DatabaseBackendMode;
  activeAppDbLabel: string;
  activeQueueDb: DatabaseBackendMode;
  activeQueueDbLabel: string;
  summaryLabel: string;
  fallbackActive: boolean;
  fallbackReason: string | null;
}

export class DatabaseSwitchError extends Error {
  statusCode: number;
  pgProbe?: PostgresProbeResult;

  constructor(statusCode: number, message: string, pgProbe?: PostgresProbeResult) {
    super(message);
    this.name = 'DatabaseSwitchError';
    this.statusCode = statusCode;
    this.pgProbe = pgProbe;
  }
}

export const DATABASE_BACKEND_SETTING_KEY = 'database_backend';
export const EXPECTED_TABLE_COUNT = 30;
export const REQUIRED_CORE_TABLES = [
  'users',
  'app_settings',
  'brand_groups',
  'social_account_profiles',
  'social_publish_queue',
  'render_jobs',
] as const;

export function sanitizePgErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Connection failed.');
  return raw
    .replace(/postgres(ql)?:\/\/\S+/gi, '[redacted-url]')
    .replace(/password\s*=\s*\S+/gi, 'password=[redacted]')
    .slice(0, 220);
}

function buildShortLivedPgConfig(): {
  cfg: PoolConfig;
  host: string | null;
  database: string | null;
  sslEnabled: boolean;
} {
  const sslEnabled = process.env.PG_SSL === 'true' || process.env.PG_SSL === '1';
  const rejectUnauthorized = process.env.PG_SSL_REJECT_UNAUTHORIZED !== 'false';
  const baseOpts: PoolConfig = {
    max: 1,
    connectionTimeoutMillis: 4000,
    idleTimeoutMillis: 1000,
    ...(sslEnabled ? { ssl: { rejectUnauthorized } } : {}),
  };

  const url = (process.env.DATABASE_URL || '').trim();
  if (url && /^postgres(ql)?:\/\//i.test(url)) {
    let host: string | null = null;
    let database: string | null = null;
    try {
      const parsed = new URL(url);
      host = parsed.hostname || null;
      database = parsed.pathname.replace(/^\/+/, '') || null;
    } catch {
      // Leave null; connection attempt returns sanitized error
    }
    return {
      cfg: { ...baseOpts, connectionString: url },
      host,
      database,
      sslEnabled,
    };
  }

  const host = (process.env.SQL_HOST || process.env.POSTGRES_HOST || '').trim() || null;
  const database = (process.env.SQL_DB_NAME || process.env.POSTGRES_DB || '').trim() || null;
  return {
    cfg: {
      ...baseOpts,
      host: host || undefined,
      port: Number(process.env.SQL_PORT || process.env.POSTGRES_PORT || 5432),
      user: process.env.SQL_USER || process.env.POSTGRES_USER || undefined,
      password: process.env.SQL_PASSWORD || process.env.POSTGRES_PASSWORD || undefined,
      database: database || undefined,
    },
    host,
    database,
    sslEnabled,
  };
}

export function buildShortLivedPgConfigForMigration(): PoolConfig {
  return {
    ...buildShortLivedPgConfig().cfg,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 5_000,
  };
}

export async function getDatabaseBackendPreference(db?: AppDb): Promise<DatabaseBackendPreference> {
  try {
    const targetDb = db || getAppDb();
    const row = await targetDb.get<{ value?: string; updated_at?: string }>(
      'SELECT value, updated_at FROM app_settings WHERE key = ?',
      DATABASE_BACKEND_SETTING_KEY
    );
    if (!row?.value) {
      return { mode: 'postgres', updatedAt: null, updatedBy: null, source: 'default' };
    }
    const parsed = JSON.parse(row.value) as Partial<DatabaseBackendPreference>;
    return {
      mode: 'postgres',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : row.updated_at || null,
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : null,
      source: 'setting',
    };
  } catch {
    return { mode: 'postgres', updatedAt: null, updatedBy: null, source: 'default' };
  }
}

async function inspectActivePostgresDb(
  db: AppDb,
  meta: { configured: boolean; host: string | null; database: string | null; sslEnabled: boolean }
): Promise<PostgresProbeResult> {
  const started = Date.now();
  try {
    const pingRes = await db.get<{ version: string }>('SELECT version() AS version');
    const tablesRes = await db.all<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
    );
    const existingTables = new Set(tablesRes.map((r) => r.table_name));
    const missingTables = REQUIRED_CORE_TABLES.filter((t) => !existingTables.has(t));

    let idempotencyUniqueIndexPresent = false;
    if (existingTables.has('social_publish_queue')) {
      const idxRes = await db.get<{ c: string | number }>(
        "SELECT COUNT(*)::text AS c FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'social_publish_queue' AND indexname IN ('idx_social_queue_idempotency_unique', 'idx_pg_social_queue_idempotency')"
      );
      idempotencyUniqueIndexPresent = Number(idxRes?.c ?? 0) > 0;
    }

    const rawVer = pingRes?.version || '';
    const shortVer = rawVer.split(' on ')[0] || rawVer.slice(0, 48) || null;
    const tableCount = existingTables.size;
    const schemaReady = missingTables.length === 0 && idempotencyUniqueIndexPresent;

    let message = `Connected cleanly (${tableCount}/${EXPECTED_TABLE_COUNT} tables in public schema).`;
    if (missingTables.length > 0) {
      message = `Connected, but missing core schema tables: ${missingTables.join(', ')}. Apply deployment/postgres/schema.sql first.`;
    } else if (!idempotencyUniqueIndexPresent) {
      message =
        'Connected, but missing UNIQUE idempotency index on social_publish_queue. Re-apply deployment/postgres/schema.sql.';
    } else if (tableCount < EXPECTED_TABLE_COUNT) {
      message = `Connected (${tableCount}/${EXPECTED_TABLE_COUNT} tables ready; core queue & UNIQUE index present).`;
    }

    return {
      configured: meta.configured,
      ok: true,
      latencyMs: Date.now() - started,
      targetHost: meta.host,
      databaseName: meta.database,
      sslEnabled: meta.sslEnabled,
      serverVersion: shortVer,
      tableCount,
      expectedTableCount: EXPECTED_TABLE_COUNT,
      missingTables,
      idempotencyUniqueIndexPresent,
      schemaReady,
      message,
    };
  } catch (err) {
    return {
      configured: meta.configured,
      ok: false,
      latencyMs: Date.now() - started,
      targetHost: meta.host,
      databaseName: meta.database,
      sslEnabled: meta.sslEnabled,
      serverVersion: null,
      tableCount: null,
      expectedTableCount: EXPECTED_TABLE_COUNT,
      missingTables: [],
      idempotencyUniqueIndexPresent: null,
      schemaReady: false,
      message: sanitizePgErrorMessage(err),
    };
  }
}

export async function probePostgresConnection(): Promise<PostgresProbeResult> {
  if (!isPostgresConfigured()) {
    // Dev sandbox running embedded PostgreSQL 16 (PGlite) — inspect the live instance directly.
    try {
      const appDb = getAppDb();
      return await inspectActivePostgresDb(appDb, {
        configured: true,
        host: 'embedded-dev-postgres',
        database: 'dashamarg',
        sslEnabled: false,
      });
    } catch {
      return {
        configured: false,
        ok: false,
        latencyMs: null,
        targetHost: null,
        databaseName: null,
        sslEnabled: false,
        serverVersion: null,
        tableCount: null,
        expectedTableCount: EXPECTED_TABLE_COUNT,
        missingTables: [],
        idempotencyUniqueIndexPresent: null,
        schemaReady: false,
        message: 'PostgreSQL is not configured (set DATABASE_URL or POSTGRES_* in .env).',
      };
    }
  }

  const { cfg, host, database, sslEnabled } = buildShortLivedPgConfig();
  const pool = new Pool(cfg);
  const started = Date.now();
  try {
    const pingRes = await pool.query<{ version: string }>('SELECT version() AS version');
    const tablesRes = await pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
    );
    const existingTables = new Set(tablesRes.rows.map((r) => r.table_name));
    const missingTables = REQUIRED_CORE_TABLES.filter((t) => !existingTables.has(t));

    let idempotencyUniqueIndexPresent = false;
    if (existingTables.has('social_publish_queue')) {
      const idxRes = await pool.query<{ c: string }>(
        "SELECT COUNT(*)::text AS c FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'social_publish_queue' AND indexname IN ('idx_social_queue_idempotency_unique', 'idx_pg_social_queue_idempotency')"
      );
      idempotencyUniqueIndexPresent = Number(idxRes.rows[0]?.c ?? 0) > 0;
    }

    const rawVer = pingRes.rows[0]?.version || '';
    const shortVer = rawVer.split(' on ')[0] || rawVer.slice(0, 48) || null;
    const tableCount = existingTables.size;
    const schemaReady = missingTables.length === 0 && idempotencyUniqueIndexPresent;

    let message = `Connected cleanly (${tableCount}/${EXPECTED_TABLE_COUNT} tables in public schema).`;
    if (missingTables.length > 0) {
      message = `Connected, but missing core schema tables: ${missingTables.join(', ')}. Apply deployment/postgres/schema.sql first.`;
    } else if (!idempotencyUniqueIndexPresent) {
      message =
        'Connected, but missing UNIQUE idempotency index on social_publish_queue. Re-apply deployment/postgres/schema.sql.';
    } else if (tableCount < EXPECTED_TABLE_COUNT) {
      message = `Connected (${tableCount}/${EXPECTED_TABLE_COUNT} tables ready; core queue & UNIQUE index present).`;
    }

    return {
      configured: true,
      ok: true,
      latencyMs: Date.now() - started,
      targetHost: host,
      databaseName: database,
      sslEnabled,
      serverVersion: shortVer,
      tableCount,
      expectedTableCount: EXPECTED_TABLE_COUNT,
      missingTables,
      idempotencyUniqueIndexPresent,
      schemaReady,
      message,
    };
  } catch (err) {
    return {
      configured: true,
      ok: false,
      latencyMs: Date.now() - started,
      targetHost: host,
      databaseName: database,
      sslEnabled,
      serverVersion: null,
      tableCount: null,
      expectedTableCount: EXPECTED_TABLE_COUNT,
      missingTables: [],
      idempotencyUniqueIndexPresent: null,
      schemaReady: false,
      message: sanitizePgErrorMessage(err),
    };
  } finally {
    await pool.end().catch(() => undefined);
  }
}

export function resolveEffectiveDatabaseStatus(
  _preference: DatabaseBackendPreference,
  pgProbe: PostgresProbeResult
): EffectiveDatabaseStatus {
  const isExternal = isExternalPostgresActive() || isPostgresConfigured();
  const appLabel = isExternal ? 'PostgreSQL (30 tables)' : 'PostgreSQL 16 (Embedded Dev)';
  const queueLabel = isExternal ? 'PostgreSQL (FOR UPDATE SKIP LOCKED)' : 'PostgreSQL 16 (Dev Queue)';
  return {
    selectedMode: 'postgres',
    activeAppDb: 'postgres',
    activeAppDbLabel: appLabel,
    activeQueueDb: 'postgres',
    activeQueueDbLabel: queueLabel,
    summaryLabel: pgProbe.ok
      ? `${appLabel} — PostgreSQL-only mode`
      : 'PostgreSQL-only mode (connection needs attention)',
    fallbackActive: false,
    fallbackReason: null,
  };
}

export async function setDatabaseBackendPreference(
  db: AppDb,
  targetMode: string,
  updatedBy: string
): Promise<{
  preference: DatabaseBackendPreference;
  effective: EffectiveDatabaseStatus;
  pgProbe: PostgresProbeResult;
}> {
  if (targetMode !== 'postgres') {
    throw new DatabaseSwitchError(
      400,
      'This deployment is PostgreSQL-only. Only PostgreSQL is supported.'
    );
  }

  const pgProbe = await probePostgresConnection();
  if (!pgProbe.ok) {
    throw new DatabaseSwitchError(409, `PostgreSQL connection failed: ${pgProbe.message}`, pgProbe);
  }

  await initPostgresSchema(db);

  const nowIso = new Date().toISOString();
  const payload = { mode: 'postgres' as const, updatedAt: nowIso, updatedBy };
  await db.run(
    `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, NOW())
     ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    DATABASE_BACKEND_SETTING_KEY,
    JSON.stringify(payload)
  );

  const preference: DatabaseBackendPreference = {
    mode: 'postgres',
    updatedAt: nowIso,
    updatedBy,
    source: 'setting',
  };
  return {
    preference,
    effective: resolveEffectiveDatabaseStatus(preference, pgProbe),
    pgProbe,
  };
}
