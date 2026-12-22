import assert from 'node:assert/strict';
import test from 'node:test';
import type { AppDb } from './app_db';
import { createInMemoryPostgresDb } from './database';
import { resolveBrandExpansionSlug, seedBrandExpansionPacks } from './brandExpansionSeed';
import { importBrandDesignPack } from '../services/brand_studio_service';

async function makeFreshTempDb(): Promise<{ db: AppDb; cleanup: () => Promise<void> }> {
  const db = await createInMemoryPostgresDb({ seed: true, seedBrands: true });
  return {
    db,
    cleanup: async () => {
      await db.close();
    },
  };
}

test('resolveBrandExpansionSlug maps all 6 brands strictly and ignores custom brands', () => {
  assert.equal(resolveBrandExpansionSlug('Rashifal', '["rashifal"]'), 'rashifal');
  assert.equal(resolveBrandExpansionSlug('Daily Panchang', null), 'panchang');
  assert.equal(resolveBrandExpansionSlug('Ank Jyotish', '["numerology"]'), 'numerology');
  assert.equal(resolveBrandExpansionSlug('Dosh & Upay', '["dosh_upay"]'), 'dosh_upay');
  assert.equal(resolveBrandExpansionSlug('Vastu & Daily Life Rules', '["vastu"]'), 'vastu');
  assert.equal(resolveBrandExpansionSlug('Palmistry & Hand Secrets', '["palmistry"]'), 'palmistry');
  assert.equal(resolveBrandExpansionSlug('Vedic Wisdom', '["knowledge"]'), null);
  assert.equal(resolveBrandExpansionSlug('Custom Mix', '["rashifal","panchang"]'), null);
});

test('seedBrandExpansionPacks seeds designs, hooks, and domain catalogs idempotently and restores all 372 designs', async () => {
  const { db, cleanup } = await makeFreshTempDb();
  try {
    const rfBrand = await db.get<{ id: number; category_id: number | null }>(
      `SELECT id, category_id FROM brand_groups WHERE group_key = 'brand_rashifal'`
    );
    assert.ok(rfBrand?.id, 'Rashifal brand should be auto-seeded');
    assert.ok(rfBrand?.category_id, 'Rashifal brand should have linked category_id');

    const pnBrand = await db.get<{ id: number; category_id: number | null }>(
      `SELECT id, category_id FROM brand_groups WHERE group_key = 'brand_panchang'`
    );
    assert.ok(pnBrand?.id, 'Panchang brand should be auto-seeded');
    assert.ok(pnBrand?.category_id, 'Panchang brand should have linked category_id');

    const nmBrand = await db.get<{ id: number; category_id: number | null }>(
      `SELECT id, category_id FROM brand_groups WHERE group_key = 'brand_numerology'`
    );
    assert.ok(nmBrand?.id, 'Numerology brand should be auto-seeded');
    assert.ok(nmBrand?.category_id, 'Numerology brand should have linked category_id');

    const duBrand = await db.get<{ id: number; category_id: number | null }>(
      `SELECT id, category_id FROM brand_groups WHERE group_key = 'brand_dosh_upay'`
    );
    assert.ok(duBrand?.id, 'Dosh & Upay brand should be auto-seeded');
    assert.ok(duBrand?.category_id, 'Dosh & Upay brand should have linked category_id');

    const vsBrand = await db.get<{ id: number; category_id: number | null }>(
      `SELECT id, category_id FROM brand_groups WHERE group_key = 'brand_vastu'`
    );
    assert.ok(vsBrand?.id, 'Vastu & Daily Life Rules brand should be auto-seeded');
    assert.ok(vsBrand?.category_id, 'Vastu & Daily Life Rules brand should have linked category_id');

    const pmBrand = await db.get<{ id: number; category_id: number | null }>(
      `SELECT id, category_id FROM brand_groups WHERE group_key = 'brand_palmistry'`
    );
    assert.ok(pmBrand?.id, 'Palmistry & Hand Secrets brand should be auto-seeded');
    assert.ok(pmBrand?.category_id, 'Palmistry & Hand Secrets brand should have linked category_id');

    const countDesigns = async (id: number, like: string) =>
      Number((await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM brand_designs WHERE brand_group_id = ? AND template_id LIKE ?`, id, like))?.c ?? 0);
    const countAllActiveDesigns = async (id: number) =>
      Number((await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM brand_designs WHERE brand_group_id = ? AND is_active = 1`, id))?.c ?? 0);
    const countHooks = async (id: number, lang: string) =>
      Number((await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM phrases WHERE brand_group_id = ? AND language = ? AND is_active = 1`, id, lang))?.c ?? 0);
    const countDoshEntries = async (disc: string) =>
      Number((await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM dosh_upay_entries WHERE brand_group_id = ? AND discipline = ? AND is_active = 1`, duBrand.id, disc))?.c ?? 0);
    const countVastuEntries = async (cat: string) =>
      Number((await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM vastu_rules_entries WHERE brand_group_id = ? AND category = ? AND is_active = 1`, vsBrand.id, cat))?.c ?? 0);
    const countPalmistryEntries = async (pillar: string) =>
      Number((await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM palmistry_entries WHERE brand_group_id = ? AND pillar = ? AND is_active = 1`, pmBrand.id, pillar))?.c ?? 0);

    // Verify all 6 brands receive all 372 active designs (72 base + 300 exclusive)
    assert.equal(await countAllActiveDesigns(rfBrand.id), 372);
    assert.equal(await countDesigns(rfBrand.id, 'rf_%'), 300);
    assert.equal(await countHooks(rfBrand.id, 'hi'), 300);
    assert.equal(await countHooks(rfBrand.id, 'en'), 300);

    assert.equal(await countAllActiveDesigns(pnBrand.id), 372);
    assert.equal(await countDesigns(pnBrand.id, 'pn_%'), 300);
    assert.equal(await countHooks(pnBrand.id, 'hi'), 300);
    assert.equal(await countHooks(pnBrand.id, 'en'), 300);

    assert.equal(await countAllActiveDesigns(nmBrand.id), 372);
    assert.equal(await countDesigns(nmBrand.id, 'nm_%'), 300);
    assert.equal(await countHooks(nmBrand.id, 'hi'), 300);
    assert.equal(await countHooks(nmBrand.id, 'en'), 300);

    assert.equal(await countAllActiveDesigns(duBrand.id), 372);
    assert.equal(await countDesigns(duBrand.id, 'du_%'), 300);
    assert.equal(await countDesigns(duBrand.id, 'vs_%'), 0);
    assert.equal(await countDesigns(duBrand.id, 'pm_%'), 0);
    assert.equal(await countHooks(duBrand.id, 'hi'), 1000);
    assert.equal(await countHooks(duBrand.id, 'en'), 1000);
    assert.equal(await countDoshEntries('astrology'), 900);
    assert.equal(await countDoshEntries('numerology'), 600);

    assert.equal(await countAllActiveDesigns(vsBrand.id), 372);
    assert.equal(await countDesigns(vsBrand.id, 'vs_%'), 300);
    assert.equal(await countDesigns(vsBrand.id, 'du_%'), 0);
    assert.equal(await countDesigns(vsBrand.id, 'pm_%'), 0);
    assert.equal(await countHooks(vsBrand.id, 'hi'), 1000);
    assert.equal(await countHooks(vsBrand.id, 'en'), 1000);
    assert.equal(await countVastuEntries('zone_direction'), 360);
    assert.equal(await countVastuEntries('room_placement'), 640);
    assert.equal(await countVastuEntries('daily_life_habits'), 520);

    assert.equal(await countAllActiveDesigns(pmBrand.id), 300);
    assert.equal(await countDesigns(pmBrand.id, 'pm_%'), 300);
    assert.equal(await countDesigns(pmBrand.id, 'du_%'), 0);
    assert.equal(await countDesigns(pmBrand.id, 'vs_%'), 0);
    assert.equal(await countHooks(pmBrand.id, 'hi'), 1000);
    assert.equal(await countHooks(pmBrand.id, 'en'), 1000);
    assert.equal(await countPalmistryEntries('lines'), 420);
    assert.equal(await countPalmistryEntries('mounts'), 240);
    assert.equal(await countPalmistryEntries('marks'), 420);
    assert.equal(await countPalmistryEntries('digits'), 180);
    assert.equal(await countPalmistryEntries('shapes_nails'), 140);
    assert.equal(await countPalmistryEntries('dual_combos'), 120);

    // Re-running seedBrandExpansionPacks on boot is an idempotent zero-insert no-op
    const rerun = await seedBrandExpansionPacks(db);
    assert.equal(rerun.designsInserted, 0);
    assert.equal(rerun.hooksInserted, 0);
    assert.equal(rerun.entriesInserted, 0);

    // Simulate clearing all Rashifal designs and restoring via all372 button
    await db.run(`DELETE FROM brand_designs WHERE brand_group_id = ?`, rfBrand.id);
    const restored = await importBrandDesignPack(db, rfBrand.id, 'all372');
    assert.equal(restored.added, 372);
    assert.equal(restored.totalActive, 372);
    assert.equal(await countDesigns(rfBrand.id, 'rf_%'), 300);
    assert.equal(await countDesigns(rfBrand.id, 'pn_%'), 0);
    assert.equal(await countDesigns(rfBrand.id, 'nm_%'), 0);

    // Restore expansion300 after clearing custom brand stays isolated at 0
    const customInfo = await db.run(`
      INSERT INTO brand_groups (group_key, name, content_types_json, language_scope)
      VALUES ('b_cu', 'Knowledge Studio', '["knowledge"]', 'common')
    `);
    const customId = Number(customInfo.lastInsertRowid);
    const customExp = await importBrandDesignPack(db, customId, 'expansion300');
    assert.equal(customExp.added, 0);
    assert.equal(customExp.totalActive, 0);
  } finally {
    await cleanup();
  }
});
