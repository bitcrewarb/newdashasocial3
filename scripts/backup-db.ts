import 'dotenv/config';

import { closePgPool } from '../src/db/index.ts';
import { initAppDatabase, isExternalPostgresActive } from '../src/server/db/database';
import { createPostgresBackup } from '../src/server/db/backup';

async function main() {
  const db = await initAppDatabase();
  const meta = await createPostgresBackup(db);
  console.log(JSON.stringify(meta, null, 2));
  if (isExternalPostgresActive()) {
    await closePgPool();
  } else {
    await db.close();
  }
}

main().catch((err) => {
  console.error('Backup failed:', err);
  process.exit(1);
});
