import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryPostgresDb, initPostgresSchema } from '../src/server/db/database';

test('Additive PostgreSQL migrations are idempotent and preserve existing columns', async () => {
  const db = await createInMemoryPostgresDb();

  // Running schema initialization twice must succeed without destructive errors
  await initPostgresSchema(db);
  await initPostgresSchema(db);

  const tables = [
    { table: 'brand_groups', cols: ['logo_asset_id', 'description', 'default_schedule_json'] },
    { table: 'social_account_profiles', cols: ['last_published_at', 'last_diagnostics_json'] },
    { table: 'render_jobs', cols: ['brand_group_id', 'generation_source', 'generation_reason'] },
    { table: 'media_assets', cols: ['brand_group_id', 'generation_source', 'generation_reason'] },
    { table: 'daily_content', cols: ['brand_group_id', 'generation_source', 'generation_reason'] },
    { table: 'image_carousels', cols: ['generation_source', 'generation_reason'] },
    { table: 'automation_logs', cols: ['brand_group_id'] },
    { table: 'publish_attempts', cols: ['brand_group_id'] },
    { table: 'automation_runs', cols: ['brand_group_id'] },
  ];

  for (const spec of tables) {
    const rows = await db.all<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ?`,
      spec.table
    );
    const colSet = new Set(rows.map((r) => r.column_name));
    for (const col of spec.cols) {
      assert.ok(colSet.has(col), `Expected additive column ${spec.table}.${col} to exist`);
    }
  }

  // Confirm brand_groups allows inserting legacy rows without new optional fields
  await db.run(
    `INSERT INTO brand_groups (group_key, name, language_scope, content_types_json)
     VALUES ('legacy_test_brand', 'Legacy Test Brand', 'hi', '["panchang"]')`
  );
  const inserted = await db.get<{ id: number; description: string | null }>(
    `SELECT id, description FROM brand_groups WHERE group_key = 'legacy_test_brand'`
  );
  assert.ok(inserted && inserted.id > 0);
  assert.equal(inserted.description, '');

  await db.close();
});
