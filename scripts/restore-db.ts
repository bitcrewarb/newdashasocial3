import dotenv from 'dotenv';
dotenv.config();

import path from 'path';
import { initAppDatabase } from '../src/server/db/database';
import { restorePostgresBackup } from '../src/server/db/backup';

const backupFile = process.argv[2];
if (!backupFile) {
  console.error('Usage: tsx scripts/restore-db.ts <path-to-dashamarg_pg_backup.json>');
  process.exit(1);
}

(async () => {
  const db = await initAppDatabase();
  const result = await restorePostgresBackup(db, path.resolve(backupFile));
  console.log(JSON.stringify(result, null, 2));
  await db.close();
})().catch((err) => {
  console.error('PostgreSQL restore failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
