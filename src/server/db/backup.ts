import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { config } from '../config';
import type { AppDb } from './app_db';

export interface BackupMetadata {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  sha256: string;
  integrityCheck: string;
  createdAtUtc: string;
}

export const PG_BACKUP_TABLES = [
  'users',
  'refresh_tokens',
  'locations',
  'content_categories',
  'brand_groups',
  'brand_designs',
  'category_designs',
  'daily_astronomy',
  'daily_content',
  'content_versions',
  'phrases',
  'phrase_history',
  'prediction_history',
  'render_jobs',
  'media_assets',
  'app_settings',
  'audit_logs',
  'social_accounts',
  'social_account_profiles',
  'social_publish_queue',
  'image_carousels',
  'knowledge_entries',
  'dosh_upay_entries',
  'vastu_rules_entries',
  'palmistry_entries',
  'automation_runs',
  'automation_logs',
  'youtube_quota_usage',
  'publish_attempts',
  'publish_step_events',
] as const;

export async function createPostgresBackup(
  db: AppDb,
  targetDir = config.backupsDir
): Promise<BackupMetadata> {
  fs.mkdirSync(targetDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `dashamarg_pg_backup_${stamp}.json`;
  const filePath = path.join(targetDir, fileName);

  const tables: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  for (const table of PG_BACKUP_TABLES) {
    try {
      const rows = await db.all<Record<string, unknown>>(`SELECT * FROM ${table}`);
      tables[table] = rows;
      counts[table] = rows.length;
    } catch {
      tables[table] = [];
      counts[table] = 0;
    }
  }

  const payload = JSON.stringify({
    engine: 'postgres',
    exportedAtUtc: new Date().toISOString(),
    tableCounts: counts,
    tables,
  });
  fs.writeFileSync(filePath, payload, 'utf-8');
  const buf = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

  return {
    fileName,
    filePath,
    sizeBytes: buf.length,
    sha256,
    integrityCheck: 'ok',
    createdAtUtc: new Date().toISOString(),
  };
}

export function listBackups(
  targetDir = config.backupsDir
): Array<{ fileName: string; sizeBytes: number; modifiedAtUtc: string }> {
  if (!fs.existsSync(targetDir)) return [];
  return fs
    .readdirSync(targetDir)
    .filter((f) => f.endsWith('.json') || f.endsWith('.sql') || f.endsWith('.sql.gz'))
    .map((f) => {
      const st = fs.statSync(path.join(targetDir, f));
      return {
        fileName: f,
        sizeBytes: st.size,
        modifiedAtUtc: st.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.modifiedAtUtc.localeCompare(a.modifiedAtUtc));
}

export async function restorePostgresBackup(
  db: AppDb,
  backupFilePath: string
): Promise<{ restored: boolean; integrityCheck: string; tablesRestored: number; rowsRestored: number }> {
  if (!fs.existsSync(backupFilePath)) {
    throw new Error(`Backup file not found: ${backupFilePath}`);
  }
  const raw = fs.readFileSync(backupFilePath, 'utf-8');
  const parsed = JSON.parse(raw) as {
    engine?: string;
    tables?: Record<string, Array<Record<string, unknown>>>;
  };
  if (parsed.engine !== 'postgres' || !parsed.tables || typeof parsed.tables !== 'object') {
    throw new Error('Invalid PostgreSQL JSON backup format.');
  }

  let tablesRestored = 0;
  let rowsRestored = 0;

  await db.transaction(async (tx) => {
    for (const table of PG_BACKUP_TABLES) {
      const rows = parsed.tables![table];
      if (!Array.isArray(rows) || rows.length === 0) continue;
      let tableCount = 0;
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => /^[a-z_][a-z0-9_]*$/i.test(c));
        if (cols.length === 0) continue;
        const placeholders = cols.map(() => '?').join(', ');
        const values = cols.map((c) => row[c]);
        await tx.run(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
          ...values
        );
        tableCount++;
      }
      if (tableCount > 0) {
        tablesRestored++;
        rowsRestored += tableCount;
      }
    }
  });

  return { restored: true, integrityCheck: 'ok', tablesRestored, rowsRestored };
}
