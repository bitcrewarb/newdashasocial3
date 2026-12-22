import type { Pool } from 'pg';

export type DbEngineKind = 'postgres';

export interface DbRunResult {
  changes: number;
  lastInsertRowid: number | bigint;
}

export interface AppDb {
  readonly kind: DbEngineKind;
  get<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]>;
  run(sql: string, ...params: unknown[]): Promise<DbRunResult>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: AppDb) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export const PG_BOOL_COLS = new Set([
  'is_active',
  'is_default',
  'is_enabled',
  'is_paused_by_health',
  'tos_compliance_ack',
  'dry_run',
  'warmup_enabled',
  'policy_paused',
  'include_videos',
  'include_carousels',
  'include_images',
  'auto_generate_enabled',
  'auto_post_enabled',
  'avoid_same_day_repeats',
  'avoid_prev_day_streak',
  'is_light_theme',
  'is_verified',
]);

export const PG_JSON_COLS = new Set([
  'calculation_metadata',
  'astronomy_data',
  'captions_json',
  'article_json',
  'generation_manifest',
  'tags',
  'tags_json',
  'input_manifest',
  'validation_report',
  'metadata',
  'value',
  'encrypted_credentials',
  'content_types_json',
  'allowed_formats_json',
  'rest_days_json',
  'hashtag_pack_json',
  'media_paths_json',
  'slides_json',
  'file_paths_json',
  'hashtags_json',
  'summary_json',
  'details_json',
  'rate_limit_headers_json',
]);

export const PG_NO_ID_TABLES = new Set([
  'locations',
  'app_settings',
  'social_accounts',
  'brand_designs',
  'category_designs',
  'youtube_quota_usage',
]);

const BOOL_COL_ALTERNATION = Array.from(PG_BOOL_COLS).join('|');
const BOOL_LITERAL_RE = new RegExp(`\\b(${BOOL_COL_ALTERNATION})\\s*(=|!=|<>)\\s*([01])\\b`, 'gi');
const BOOL_PARAM_RE = new RegExp(`\\b(${BOOL_COL_ALTERNATION})\\s*(=|!=|<>)\\s*\\?`, 'gi');
const JSON_COL_ALTERNATION = Array.from(PG_JSON_COLS).join('|');
const JSON_COL_LIKE_RE = new RegExp(`(?<!AS\\s+TEXT\\)\\s+)((?:\\b[a-z_][a-z0-9_]*\\.)?\\b(?:${JSON_COL_ALTERNATION}))\\s+(?:I?LIKE)\\b`, 'gi');

export function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  if (e.code === '23505') {
    return true;
  }
  const msg = String(e.message || '');
  return msg.includes('duplicate key value violates unique constraint');
}

/**
 * Splits SQL into segments outside single-quoted literals and comments so
 * dialect rewrites never corrupt string values or user copy.
 */
function mapOutsideSqlLiterals(sql: string, transform: (chunk: string) => string): string {
  let out = '';
  let buf = '';
  let i = 0;

  const flush = () => {
    if (buf) {
      out += transform(buf);
      buf = '';
    }
  };

  while (i < sql.length) {
    const ch = sql[i];
    // Single-quoted literal ('...' with '' escapes)
    if (ch === "'") {
      flush();
      let lit = "'";
      i++;
      while (i < sql.length) {
        lit += sql[i];
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            lit += sql[i + 1];
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      out += lit;
      continue;
    }
    // Line comment (-- ...\n)
    if (ch === '-' && sql[i + 1] === '-') {
      flush();
      const end = sql.indexOf('\n', i);
      if (end === -1) {
        out += sql.slice(i);
        break;
      }
      out += sql.slice(i, end + 1);
      i = end + 1;
      continue;
    }
    // Block comment (/* ... */)
    if (ch === '/' && sql[i + 1] === '*') {
      flush();
      const end = sql.indexOf('*/', i + 2);
      if (end === -1) {
        out += sql.slice(i);
        break;
      }
      out += sql.slice(i, end + 2);
      i = end + 2;
      continue;
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

function buildParamOffsetMap(sql: string): Map<number, number> {
  const paramOffsetToIdx = new Map<number, number>();
  let pIdx = 0;
  let i = 0;
  while (i < sql.length) {
    if (sql[i] === "'") {
      i++;
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          i += 2;
          continue;
        }
        if (sql[i] === "'") {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (sql[i] === '?') {
      paramOffsetToIdx.set(i, pIdx++);
    }
    i++;
  }
  return paramOffsetToIdx;
}

function findMatchingParen(sql: string, openIdx: number): number {
  let depth = 0;
  let i = openIdx;
  while (i < sql.length) {
    const ch = sql[i];
    if (ch === "'") {
      i++;
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          i += 2;
          continue;
        }
        if (sql[i] === "'") {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

function splitTopLevelSqlList(sql: string, start: number, end: number): Array<{ text: string; start: number; end: number }> {
  const items: Array<{ text: string; start: number; end: number }> = [];
  let depth = 0;
  let itemStart = start;
  let i = start;
  while (i < end) {
    const ch = sql[i];
    if (ch === "'") {
      i++;
      while (i < end) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          i += 2;
          continue;
        }
        if (sql[i] === "'") {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      items.push({ text: sql.slice(itemStart, i), start: itemStart, end: i });
      itemStart = i + 1;
    }
    i++;
  }
  items.push({ text: sql.slice(itemStart, end), start: itemStart, end });
  return items;
}

function preprocessBooleansForPostgres(
  rawSql: string
): { sql: string; boolParamIndices: Set<number> } {
  const paramOffsetToIdx = buildParamOffsetMap(rawSql);
  const boolParamIndices = new Set<number>();

  // Case 1: col = ? / col != ? / col <> ?
  let m: RegExpExecArray | null;
  BOOL_PARAM_RE.lastIndex = 0;
  while ((m = BOOL_PARAM_RE.exec(rawSql)) !== null) {
    const qOffset = m.index + m[0].lastIndexOf('?');
    const idx = paramOffsetToIdx.get(qOffset);
    if (idx !== undefined) boolParamIndices.add(idx);
  }

  // Case 2: INSERT INTO tbl (col1, col2, ...) VALUES (...), (...)
  const insertHeaderRe = /\bINSERT\s+(?:OR\s+(?:IGNORE|REPLACE)\s+)?INTO\s+(?:public\.)?(?:"?\w+"?)\s*\(/gi;
  const replacements: Array<{ start: number; end: number; text: string }> = [];
  let headerMatch: RegExpExecArray | null;
  while ((headerMatch = insertHeaderRe.exec(rawSql)) !== null) {
    const colsOpenIdx = headerMatch.index + headerMatch[0].length - 1;
    const colsCloseIdx = findMatchingParen(rawSql, colsOpenIdx);
    if (colsCloseIdx === -1) continue;

    const cols = rawSql
      .slice(colsOpenIdx + 1, colsCloseIdx)
      .split(',')
      .map((c) => c.trim().replace(/^["`]|["`]$/g, '').toLowerCase());

    const afterCols = rawSql.slice(colsCloseIdx + 1);
    const valuesMatch = /^\s*VALUES\s*\(/i.exec(afterCols);
    if (!valuesMatch) continue;

    let tupleOpenIdx = colsCloseIdx + 1 + valuesMatch[0].length - 1;
    while (tupleOpenIdx !== -1 && tupleOpenIdx < rawSql.length) {
      const tupleCloseIdx = findMatchingParen(rawSql, tupleOpenIdx);
      if (tupleCloseIdx === -1) break;

      const items = splitTopLevelSqlList(rawSql, tupleOpenIdx + 1, tupleCloseIdx);
      for (let cIdx = 0; cIdx < Math.min(cols.length, items.length); cIdx++) {
        if (!PG_BOOL_COLS.has(cols[cIdx])) continue;
        const item = items[cIdx];
        const trimmed = item.text.trim();
        if (trimmed === '1' || trimmed === '0') {
          const leadingWs = item.text.match(/^\s*/)?.[0] ?? '';
          const trailingWs = item.text.match(/\s*$/)?.[0] ?? '';
          replacements.push({
            start: item.start,
            end: item.end,
            text: `${leadingWs}${trimmed === '1' ? 'TRUE' : 'FALSE'}${trailingWs}`,
          });
        } else if (trimmed === '?') {
          const qLocalIdx = item.text.indexOf('?');
          const idx = paramOffsetToIdx.get(item.start + qLocalIdx);
          if (idx !== undefined) boolParamIndices.add(idx);
        }
      }

      // Check for additional multi-row tuples: , ( ... )
      const restAfterTuple = rawSql.slice(tupleCloseIdx + 1);
      const nextTupleMatch = /^\s*,\s*\(/.exec(restAfterTuple);
      if (!nextTupleMatch) break;
      tupleOpenIdx = tupleCloseIdx + 1 + nextTupleMatch[0].length - 1;
    }
  }

  if (replacements.length === 0) {
    return { sql: rawSql, boolParamIndices };
  }

  replacements.sort((a, b) => a.start - b.start);
  let rebuilt = '';
  let cursor = 0;
  for (const r of replacements) {
    rebuilt += rawSql.slice(cursor, r.start) + r.text;
    cursor = r.end;
  }
  rebuilt += rawSql.slice(cursor);
  return { sql: rebuilt, boolParamIndices };
}

function unpackBindParams(params: unknown[]): unknown[] {
  if (params.length === 1 && Array.isArray(params[0])) {
    return params[0];
  }
  return params;
}

export function translateSqlForPostgres(
  rawSql: string,
  rawParams: unknown[],
  options?: { appendReturningId?: boolean }
): { text: string; values: unknown[] } {
  const unpacked = unpackBindParams(rawParams);
  const preprocessed = preprocessBooleansForPostgres(rawSql);
  const boolParamIndices = preprocessed.boolParamIndices;
  const values = unpacked.map((v, idx) => {
    if (boolParamIndices.has(idx) && (v === 0 || v === 1)) {
      return v === 1;
    }
    return v;
  });

  // 1. datetime('now', ?) or datetime('now', '...') => PostgreSQL NOW() + interval
  let sql = preprocessed.sql.replace(/datetime\(\s*'now'\s*,\s*\?\s*\)/gi, '(NOW() + (?)::interval)');
  sql = sql.replace(/datetime\(\s*'now'\s*,\s*'([^']+)'\s*\)/gi, "NOW() + INTERVAL '$1'");
  // 2. datetime('now') => NOW()
  sql = sql.replace(/datetime\(\s*'now'\s*\)/gi, 'NOW()');
  // 3. date('now') => CURRENT_DATE
  sql = sql.replace(/date\(\s*'now'\s*\)/gi, 'CURRENT_DATE');
  // 4. julianday('now') - julianday(col) => (EXTRACT(EPOCH FROM (NOW() - col)) / 86400.0)
  sql = sql.replace(
    /julianday\(\s*'now'\s*\)\s*-\s*julianday\(\s*([^)]+)\s*\)/gi,
    '(EXTRACT(EPOCH FROM (NOW() - $1)) / 86400.0)'
  );

  // 5. Rewrite INSERT OR IGNORE => INSERT ... ON CONFLICT DO NOTHING
  const isInsertOrIgnore = /^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i.test(sql);
  if (isInsertOrIgnore) {
    sql = sql.replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO\s+/i, 'INSERT INTO ');
  }

  // 6. Rewrite tokens outside string literals & comments
  let paramCounter = 0;
  sql = mapOutsideSqlLiterals(sql, (chunk) => {
    let c = chunk;
    // Boolean literal comparisons (e.g. is_active = 1 => is_active = TRUE)
    c = c.replace(BOOL_LITERAL_RE, (_all, col: string, op: string, bit: string) => {
      return `${col} ${op} ${bit === '1' ? 'TRUE' : 'FALSE'}`;
    });
    // Cast JSONB columns to TEXT before ILIKE
    c = c.replace(JSON_COL_LIKE_RE, (_all, colExpr: string) => `CAST(${colExpr} AS TEXT) ILIKE`);
    // Case-insensitive LIKE
    c = c.replace(/\bLIKE\b/gi, 'ILIKE');
    // Number ? placeholders to $1, $2, ...
    c = c.replace(/\?/g, () => `$${++paramCounter}`);
    return c;
  });

  if (isInsertOrIgnore && !/\bON\s+CONFLICT\b/i.test(sql)) {
    sql = `${sql.trim().replace(/;\s*$/, '')} ON CONFLICT DO NOTHING`;
  }

  // 7. Auto-append RETURNING id for INSERTs into BIGSERIAL tables during .run()
  if (options?.appendReturningId && /^\s*INSERT\s+INTO\s+/i.test(sql) && !/\bRETURNING\b/i.test(sql)) {
    const tblMatch = /^\s*INSERT\s+INTO\s+(?:public\.)?("?\w+"?)/i.exec(sql);
    const tblName = (tblMatch?.[1] || '').replace(/"/g, '').toLowerCase();
    if (tblName && !PG_NO_ID_TABLES.has(tblName)) {
      sql = `${sql.trim().replace(/;\s*$/, '')} RETURNING id`;
    }
  }

  return { text: sql, values };
}

function normalizePgRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date) {
      out[k] = v.toISOString();
    } else if (typeof v === 'boolean' && PG_BOOL_COLS.has(k)) {
      out[k] = v ? 1 : 0;
    } else if (v !== null && typeof v === 'object' && PG_JSON_COLS.has(k)) {
      out[k] = JSON.stringify(v);
    } else if (
      typeof v === 'string' &&
      /^-?\d+$/.test(v) &&
      (k === 'id' || k === 'c' || k === 'count' || k.endsWith('_id') || k.endsWith('_count') || k === 'total' || k === 'active' || k.startsWith('active_') || k.startsWith('total_'))
    ) {
      const n = Number(v);
      out[k] = Number.isSafeInteger(n) ? n : v;
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

interface PgLikeResult<R = Record<string, unknown>> {
  rows: R[];
  rowCount?: number | null;
  affectedRows?: number | null;
}

export interface PgLikeQueryable {
  query(text: string, values?: unknown[]): Promise<PgLikeResult>;
}

export interface PgliteLike extends PgLikeQueryable {
  exec(sql: string): Promise<unknown>;
  transaction?<T>(fn: (tx: PgLikeQueryable) => Promise<T>): Promise<T>;
  close?(): Promise<void>;
}

type PgQueryFn = (text: string, values?: unknown[]) => Promise<PgLikeResult>;

function buildPgAppDbFromQueryable(
  runQuery: PgQueryFn,
  options?: {
    poolForTx?: Pool;
    pgliteExec?: (sql: string) => Promise<unknown>;
    pgliteTx?: <T>(fn: (tx: PgLikeQueryable) => Promise<T>) => Promise<T>;
    onClose?: () => Promise<void>;
  }
): AppDb {
  const poolForTx = options?.poolForTx;
  let pgSavepointCounter = 0;
  const appDb: AppDb = {
    kind: 'postgres',
    async get<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | undefined> {
      const { text, values } = translateSqlForPostgres(sql, params);
      const res = await runQuery(text, values);
      const row = res.rows[0];
      return row ? normalizePgRow<T>(row) : undefined;
    },
    async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
      const { text, values } = translateSqlForPostgres(sql, params);
      const res = await runQuery(text, values);
      return res.rows.map((r) => normalizePgRow<T>(r));
    },
    async run(sql: string, ...params: unknown[]): Promise<DbRunResult> {
      const { text, values } = translateSqlForPostgres(sql, params, { appendReturningId: true });
      const res = await runQuery(text, values);
      const idVal = res.rows[0]?.id;
      const changes =
        typeof res.rowCount === 'number'
          ? res.rowCount
          : typeof res.affectedRows === 'number'
            ? res.affectedRows
            : res.rows.length;
      return {
        changes,
        lastInsertRowid: idVal !== undefined && idVal !== null ? Number(idVal) : 0,
      };
    },
    async exec(sql: string): Promise<void> {
      if (options?.pgliteExec) {
        await options.pgliteExec(sql);
        return;
      }
      await runQuery(sql);
    },
    async transaction<T>(fn: (tx: AppDb) => Promise<T>): Promise<T> {
      if (options?.pgliteTx) {
        return options.pgliteTx(async (txQueryable) => {
          const txDb = buildPgAppDbFromQueryable((text, values) => txQueryable.query(text, values));
          return fn(txDb);
        });
      }
      if (!poolForTx) {
        const spName = `sp_pg_${++pgSavepointCounter}`;
        await runQuery(`SAVEPOINT ${spName}`);
        try {
          const res = await fn(appDb);
          await runQuery(`RELEASE SAVEPOINT ${spName}`);
          return res;
        } catch (err) {
          await runQuery(`ROLLBACK TO SAVEPOINT ${spName}`).catch(() => undefined);
          await runQuery(`RELEASE SAVEPOINT ${spName}`).catch(() => undefined);
          throw err;
        }
      }
      const client = await poolForTx.connect();
      try {
        await client.query('BEGIN');
        const txDb = buildPgAppDbFromQueryable((text, values) => client.query(text, values) as Promise<PgLikeResult>);
        const res = await fn(txDb);
        await client.query('COMMIT');
        return res;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      if (options?.onClose) {
        await options.onClose();
        return;
      }
      if (poolForTx) {
        await poolForTx.end();
      }
    },
  };
  return appDb;
}

export function createPostgresAppDb(pool: Pool): AppDb {
  return buildPgAppDbFromQueryable((text, values) => pool.query(text, values) as Promise<PgLikeResult>, {
    poolForTx: pool,
  });
}

export function createPgliteAppDb(pglite: PgliteLike): AppDb {
  return buildPgAppDbFromQueryable((text, values) => pglite.query(text, values), {
    pgliteExec: (sql) => pglite.exec(sql),
    pgliteTx: pglite.transaction ? (fn) => pglite.transaction!(fn) : undefined,
    onClose: pglite.close ? () => pglite.close!() : undefined,
  });
}
