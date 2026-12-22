import type { AppDb } from './app_db';
import {
  BrandExpansionSlug,
  getBrandExpansionTemplateIdsBySlug,
  isBrandExpansionTemplateId,
} from '../../shared/brandDesignExpansion';
import { KEPT_LORD_KEY_SET } from '../../shared/templateRotation';
import { TEMPLATE_LIST } from '../../shared/videoDesignSystem';
import { buildAllBrandExpansionHooks } from './brandExpansionHooks';
import { buildDoshUpayCatalog } from './doshUpayCatalog';
import { buildDoshUpayHooks } from './doshUpayHooks';
import { buildVastuCatalog } from './vastuCatalog';
import { buildVastuHooks } from './vastuHooks';
import { buildPalmistryCatalog } from './palmistryCatalog';
import { buildPalmistryHooks } from './palmistryHooks';

async function ensureCategoryAndLinkBrand(
  db: AppDb,
  slug: string,
  name: string,
  description: string,
  brandId: number
): Promise<number | null> {
  await db.run(
    `INSERT OR IGNORE INTO content_categories (slug, name, content_source, description, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [slug, name, slug, description]
  );

  const catRow = await db.get<{ id: number; assigned_brand_id: number | null }>(
    `SELECT id, assigned_brand_id FROM content_categories WHERE slug = ? LIMIT 1`,
    [slug]
  );

  if (!catRow) return null;

  if (catRow.assigned_brand_id === null || catRow.assigned_brand_id === brandId) {
    await db.run(`UPDATE content_categories SET assigned_brand_id = ?, updated_at = datetime('now') WHERE id = ?`, [
      brandId,
      catRow.id,
    ]);
    await db.run(
      `UPDATE brand_groups SET category_id = ?, updated_at = datetime('now') WHERE id = ? AND category_id IS NULL`,
      [catRow.id, brandId]
    );
  }
  return catRow.id;
}

async function seedBase72Templates(db: AppDb, brandId: number, brandName: string): Promise<void> {
  const baseTemplates = TEMPLATE_LIST.filter(
    (t) => KEPT_LORD_KEY_SET.has(t.deityKey) && !isBrandExpansionTemplateId(t.id)
  );
  await db.transaction(async (tx) => {
    for (const tpl of baseTemplates) {
      const existing = await tx.get<{ design_key: string }>(
        `SELECT design_key FROM brand_designs WHERE brand_group_id = ? AND template_id = ? LIMIT 1`,
        [brandId, tpl.id]
      );
      if (existing) continue;
      await tx.run(
        `INSERT OR IGNORE INTO brand_designs (
          design_key, brand_group_id, template_id, display_name, deity_key, is_light_theme, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [
          `b${brandId}:${tpl.id}`,
          brandId,
          tpl.id,
          `${tpl.name} (${brandName})`,
          tpl.deityKey,
          tpl.colors.isLightTheme ? 1 : 0,
        ]
      );
    }
  });
}

export async function ensureRashifalBrandAndBaseDesigns(db: AppDb): Promise<number> {
  const existingBrand = await db.get<{ id: number }>(
    `SELECT id FROM brand_groups WHERE group_key = 'brand_rashifal' OR LOWER(name) = 'rashifal' OR content_types_json = '["rashifal"]' LIMIT 1`
  );

  let brandId = existingBrand?.id;
  if (!brandId) {
    await db.run(
      `INSERT OR IGNORE INTO content_categories (slug, name, content_source, description, is_active)
       VALUES ('rashifal', 'Rashifal', 'rashifal', 'Daily zodiac forecasts, videos, carousels, images, and 3-Rashi hooks.', 1)`
    );
    const catRow = await db.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'rashifal' LIMIT 1`);

    const info = await db.run(
      `INSERT INTO brand_groups (
        group_key, name, language_scope, content_types_json, sign_mode, video_format,
        voice_provider, include_videos, include_carousels, include_images, is_enabled,
        notes, category_id, auto_generate_enabled, auto_post_enabled,
        brand_wordmark, handle_label, website_label, cta_tagline, cta_subscribe_label,
        cta_subscribe_sub, hashtag_base, rotation_pool, rotation_lord_key,
        avoid_same_day_repeats, avoid_prev_day_streak
      ) VALUES (
        'brand_rashifal', 'Rashifal', 'common', '["rashifal"]', 'triple4', 'vertical',
        'edge_neural_swara', 1, 1, 1, 1,
        'Daily 12 Rashi Forecasts & 3-Rashi Reel Broadcasts.', ?, 0, 0,
        'Rashifal', '@rashifal', 'rashifal.com', 'दैनिक सटीक राशिफल · 12 राशियां', 'FOLLOW',
        'Daily Rashifal', '#Rashifal', 'all', 'all', 1, 1
      )`,
      [catRow?.id ?? null]
    );
    brandId = Number(info.lastInsertRowid);
  }

  await ensureCategoryAndLinkBrand(
    db,
    'rashifal',
    'Rashifal',
    'Daily zodiac forecasts, videos, carousels, images, and 3-Rashi hooks.',
    brandId
  );
  await seedBase72Templates(db, brandId, 'Rashifal');

  return brandId;
}

export async function ensurePanchangBrandAndBaseDesigns(db: AppDb): Promise<number> {
  const existingBrand = await db.get<{ id: number }>(
    `SELECT id FROM brand_groups WHERE group_key = 'brand_panchang' OR LOWER(name) = 'panchang' OR content_types_json = '["panchang"]' LIMIT 1`
  );

  let brandId = existingBrand?.id;
  if (!brandId) {
    await db.run(
      `INSERT OR IGNORE INTO content_categories (slug, name, content_source, description, is_active)
       VALUES ('panchang', 'Panchang', 'panchang', 'Daily Vedic Panchang, Tithi, Nakshatra, Rahu Kaal, and sunrise timings.', 1)`
    );
    const catRow = await db.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'panchang' LIMIT 1`);

    const info = await db.run(
      `INSERT INTO brand_groups (
        group_key, name, language_scope, content_types_json, sign_mode, video_format,
        voice_provider, include_videos, include_carousels, include_images, is_enabled,
        notes, category_id, auto_generate_enabled, auto_post_enabled,
        brand_wordmark, handle_label, website_label, cta_tagline, cta_subscribe_label,
        cta_subscribe_sub, hashtag_base, rotation_pool, rotation_lord_key,
        avoid_same_day_repeats, avoid_prev_day_streak
      ) VALUES (
        'brand_panchang', 'Panchang', 'common', '["panchang"]', 'none', 'vertical',
        'edge_neural_swara', 1, 1, 1, 1,
        'City-Exact Daily Vedic Panchang, Tithi, Nakshatra, and Shubh Muhurat.', ?, 0, 0,
        'Panchang', '@panchang', 'panchang.com', 'दैनिक वैदिक पंचांग · शुभ मुहूर्त', 'FOLLOW',
        'Daily Panchang', '#Panchang', 'all', 'all', 1, 1
      )`,
      [catRow?.id ?? null]
    );
    brandId = Number(info.lastInsertRowid);
  }

  await ensureCategoryAndLinkBrand(
    db,
    'panchang',
    'Panchang',
    'Daily Vedic Panchang, Tithi, Nakshatra, Rahu Kaal, and sunrise timings.',
    brandId
  );
  await seedBase72Templates(db, brandId, 'Panchang');

  return brandId;
}

export async function ensureNumerologyBrandAndBaseDesigns(db: AppDb): Promise<number> {
  const existingBrand = await db.get<{ id: number }>(
    `SELECT id FROM brand_groups WHERE group_key = 'brand_numerology' OR LOWER(name) = 'numerology' OR content_types_json = '["numerology"]' LIMIT 1`
  );

  let brandId = existingBrand?.id;
  if (!brandId) {
    await db.run(
      `INSERT OR IGNORE INTO content_categories (slug, name, content_source, description, is_active)
       VALUES ('numerology', 'Numerology', 'numerology', 'Daily Mulank predictions, lucky numbers, colors, and remedies.', 1)`
    );
    const catRow = await db.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'numerology' LIMIT 1`);

    const info = await db.run(
      `INSERT INTO brand_groups (
        group_key, name, language_scope, content_types_json, sign_mode, video_format,
        voice_provider, include_videos, include_carousels, include_images, is_enabled,
        notes, category_id, auto_generate_enabled, auto_post_enabled,
        brand_wordmark, handle_label, website_label, cta_tagline, cta_subscribe_label,
        cta_subscribe_sub, hashtag_base, rotation_pool, rotation_lord_key,
        avoid_same_day_repeats, avoid_prev_day_streak
      ) VALUES (
        'brand_numerology', 'Numerology', 'common', '["numerology"]', 'none', 'vertical',
        'edge_neural_swara', 1, 1, 1, 1,
        'Vedic Numerology Mulank 1 to 9 Daily Guidance & Planetary Harmonies.', ?, 0, 0,
        'Numerology', '@numerology', 'numerology.com', 'दैनिक अंक ज्योतिष · मूलांक 1-9', 'FOLLOW',
        'Daily Numerology', '#Numerology', 'all', 'all', 1, 1
      )`,
      [catRow?.id ?? null]
    );
    brandId = Number(info.lastInsertRowid);
  }

  await ensureCategoryAndLinkBrand(
    db,
    'numerology',
    'Numerology',
    'Daily Mulank predictions, lucky numbers, colors, and remedies.',
    brandId
  );
  await seedBase72Templates(db, brandId, 'Numerology');

  return brandId;
}

export async function ensureDoshUpayBrandAndBaseDesigns(db: AppDb): Promise<number> {
  const existingBrand = await db.get<{ id: number }>(
    `SELECT id FROM brand_groups WHERE group_key = 'brand_dosh_upay' OR LOWER(name) = 'dosh & upay' LIMIT 1`
  );

  let brandId = existingBrand?.id;
  if (!brandId) {
    await db.run(
      `INSERT OR IGNORE INTO content_categories (slug, name, content_source, description, is_active)
       VALUES ('dosh_upay', 'Dosh & Upay', 'dosh_upay', 'Astrology & Numerology Dosh analysis and calm Vedic remedies (zero Vastu).', 1)`
    );
    const catRow = await db.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'dosh_upay' LIMIT 1`);

    const info = await db.run(
      `INSERT INTO brand_groups (
        group_key, name, language_scope, content_types_json, sign_mode, video_format,
        voice_provider, include_videos, include_carousels, include_images, is_enabled,
        notes, category_id, auto_generate_enabled, auto_post_enabled,
        brand_wordmark, handle_label, website_label, cta_tagline, cta_subscribe_label,
        cta_subscribe_sub, hashtag_base, rotation_pool, rotation_lord_key,
        avoid_same_day_repeats, avoid_prev_day_streak
      ) VALUES (
        'brand_dosh_upay', 'Dosh & Upay', 'common', '["dosh_upay"]', 'none', 'vertical',
        'edge_neural_swara', 1, 1, 1, 1,
        'Strictly Astrology & Numerology Dosh and Vedic Remedies (zero Vastu).', ?, 0, 0,
        'Dosh & Upay', '@doshupay', 'doshupay.com', 'सही समझ · शांत वैदिक समाधान', 'FOLLOW',
        'Daily Dosh & Upay', '#DoshUpay', 'all', 'all', 1, 1
      )`,
      [catRow?.id ?? null]
    );
    brandId = Number(info.lastInsertRowid);
  }

  await ensureCategoryAndLinkBrand(
    db,
    'dosh_upay',
    'Dosh & Upay',
    'Astrology & Numerology Dosh analysis and calm Vedic remedies (zero Vastu).',
    brandId
  );
  await seedBase72Templates(db, brandId, 'Dosh & Upay');

  return brandId;
}

export async function ensureVastuBrandAndBaseDesigns(db: AppDb): Promise<number> {
  const existingBrand = await db.get<{ id: number }>(
    `SELECT id FROM brand_groups WHERE group_key = 'brand_vastu' OR LOWER(name) = 'vastu & daily life rules' LIMIT 1`
  );

  let brandId = existingBrand?.id;
  if (!brandId) {
    await db.run(
      `INSERT OR IGNORE INTO content_categories (slug, name, content_source, description, is_active)
       VALUES ('vastu', 'Vastu & Daily Life Rules', 'vastu', 'Vastu Shastra zones, room placements, zero-demolition fixes, and daily habits (zero Astrology/Numerology).', 1)`
    );
    const catRow = await db.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'vastu' LIMIT 1`);

    const info = await db.run(
      `INSERT INTO brand_groups (
        group_key, name, language_scope, content_types_json, sign_mode, video_format,
        voice_provider, include_videos, include_carousels, include_images, is_enabled,
        notes, category_id, auto_generate_enabled, auto_post_enabled,
        brand_wordmark, handle_label, website_label, cta_tagline, cta_subscribe_label,
        cta_subscribe_sub, hashtag_base, rotation_pool, rotation_lord_key,
        avoid_same_day_repeats, avoid_prev_day_streak
      ) VALUES (
        'brand_vastu', 'Vastu & Daily Life Rules', 'common', '["vastu"]', 'none', 'vertical',
        'edge_neural_swara', 1, 1, 1, 1,
        'Strictly Vastu Shastra & Daily Life Rules (zero Astrology/Numerology). Rental-friendly zero-demolition fixes prioritized.', ?, 0, 0,
        'Vastu & Rules', '@vasturules', 'vasturules.com', 'संतुलित घर · शांत ऊर्जा', 'FOLLOW',
        'Daily Vastu Rules', '#VastuRules', 'all', 'all', 1, 1
      )`,
      [catRow?.id ?? null]
    );
    brandId = Number(info.lastInsertRowid);
  }

  await ensureCategoryAndLinkBrand(
    db,
    'vastu',
    'Vastu & Daily Life Rules',
    'Vastu Shastra zones, room placements, zero-demolition fixes, and daily habits (zero Astrology/Numerology).',
    brandId
  );
  await seedBase72Templates(db, brandId, 'Vastu & Daily Life Rules');

  return brandId;
}

export async function ensurePalmistryBrandAndBaseDesigns(db: AppDb): Promise<number> {
  const existingBrand = await db.get<{ id: number }>(
    `SELECT id FROM brand_groups WHERE group_key = 'brand_palmistry' OR LOWER(name) = 'palmistry & hand secrets' LIMIT 1`
  );

  let brandId = existingBrand?.id;
  if (!brandId) {
    await db.run(
      `INSERT OR IGNORE INTO content_categories (slug, name, content_source, description, is_active)
       VALUES ('palmistry', 'Palmistry & Hand Secrets', 'palmistry', 'Classical Samudrika Shastra palm lines, mounts, rare marks, fingers, nails, and left/right hand guides with calibrated overlays.', 1)`
    );
    const catRow = await db.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'palmistry' LIMIT 1`);

    const info = await db.run(
      `INSERT INTO brand_groups (
        group_key, name, language_scope, content_types_json, sign_mode, video_format,
        voice_provider, include_videos, include_carousels, include_images, is_enabled,
        notes, category_id, auto_generate_enabled, auto_post_enabled,
        brand_wordmark, handle_label, website_label, cta_tagline, cta_subscribe_label,
        cta_subscribe_sub, hashtag_base, rotation_pool, rotation_lord_key,
        avoid_same_day_repeats, avoid_prev_day_streak
      ) VALUES (
        'brand_palmistry', 'Palmistry & Hand Secrets', 'common', '["palmistry"]', 'none', 'vertical',
        'edge_neural_swara', 1, 1, 1, 1,
        'Classical Samudrika Shastra Palmistry with single calibrated master palm & deterministic SVG vector overlays.', ?, 0, 0,
        'Hand Secrets', '@handsecrets', 'handsecrets.com', 'हस्तरेखा · स्पष्ट सामुद्रिक ज्ञान', 'FOLLOW',
        'Daily Hand Secrets', '#HandSecrets', 'all', 'all', 1, 1
      )`,
      [catRow?.id ?? null]
    );
    brandId = Number(info.lastInsertRowid);
  }

  await ensureCategoryAndLinkBrand(
    db,
    'palmistry',
    'Palmistry & Hand Secrets',
    'Classical Samudrika Shastra palm lines, mounts, rare marks, fingers, nails, and left/right hand guides with calibrated overlays.',
    brandId
  );

  return brandId;
}

export function resolveBrandExpansionSlug(
  brandName?: string | null,
  contentTypesJson?: string | null
): BrandExpansionSlug | null {
  const nameLower = (brandName || '').trim().toLowerCase();
  if (nameLower.includes('rashifal')) return 'rashifal';
  if (nameLower.includes('panchang')) return 'panchang';
  if (nameLower.includes('numerology')) return 'numerology';
  if (nameLower.includes('dosh') || nameLower.includes('upay')) return 'dosh_upay';
  if (nameLower.includes('vastu')) return 'vastu';
  if (nameLower.includes('palmistry') || nameLower.includes('hand secret')) return 'palmistry';

  if (contentTypesJson) {
    try {
      const types = JSON.parse(contentTypesJson) as unknown;
      if (Array.isArray(types)) {
        const lower = types.map((t) => String(t).toLowerCase());
        if (lower.length === 1) {
          if (lower[0] === 'rashifal') return 'rashifal';
          if (lower[0] === 'panchang') return 'panchang';
          if (lower[0] === 'numerology') return 'numerology';
          if (lower[0] === 'dosh_upay') return 'dosh_upay';
          if (lower[0] === 'vastu') return 'vastu';
          if (lower[0] === 'palmistry') return 'palmistry';
        }
      }
    } catch {
      // Ignore malformed JSON; return null safely.
    }
  }
  return null;
}

/**
 * Idempotently seeds the 300 brand-exclusive designs, bilingual hooks, and domain catalogs
 * (1,500 Dosh & Upay entries + 2,000 hooks for Dosh & Upay; 1,520 Vastu entries + 2,000 hooks for Vastu;
 * 600 hooks each for Rashifal/Panchang/Numerology).
 *
 * Safe to call on every server boot (zero duplicates, zero cross-brand leakage).
 */
export async function seedBrandExpansionPacks(
  db: AppDb,
  options?: { brandGroupId?: number; reactivateExisting?: boolean }
): Promise<{ designsInserted: number; hooksInserted: number; entriesInserted: number; brandsProcessed: number }> {
  const rows = options?.brandGroupId
    ? await db.all<{
        id: number;
        name: string;
        content_types_json: string | null;
      }>(`SELECT id, name, content_types_json FROM brand_groups WHERE id = ?`, [options.brandGroupId])
    : await db.all<{
        id: number;
        name: string;
        content_types_json: string | null;
      }>(`SELECT id, name, content_types_json FROM brand_groups ORDER BY id`);

  if (rows.length === 0) {
    return { designsInserted: 0, hooksInserted: 0, entriesInserted: 0, brandsProcessed: 0 };
  }

  const templateMap = new Map<string, (typeof TEMPLATE_LIST)[number]>(
    TEMPLATE_LIST.map((t) => [t.id, t])
  );
  const allHooks = buildAllBrandExpansionHooks();

  const insertDesignIgnoreSql = `
    INSERT OR IGNORE INTO brand_designs (
      design_key, brand_group_id, template_id, display_name, deity_key, is_light_theme, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, 1)
  `;
  const insertDesignRestoreSql = `
    INSERT INTO brand_designs (
      design_key, brand_group_id, template_id, display_name, deity_key, is_light_theme, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(design_key) DO UPDATE SET is_active = 1, updated_at = datetime('now')
  `;

  const existsDesignByPairSql = `
    SELECT design_key FROM brand_designs WHERE brand_group_id = ? AND template_id = ? LIMIT 1
  `;

  const insertHookIgnoreSql = `
    INSERT OR IGNORE INTO phrases (
      phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, brand_group_id, is_active
    ) VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, 1)
  `;

  const updateHookTagsSql = `
    UPDATE phrases SET tags = ? WHERE phrase_key = ? AND brand_group_id = ?
  `;

  const insertDoshEntryIgnoreSql = `
    INSERT OR IGNORE INTO dosh_upay_entries (
      entry_key, brand_group_id, discipline, category, sub_topic, severity_label, planet_or_number,
      name_hi, name_en, summary_hi, summary_en, symptom_hi, symptom_en,
      remedy_1_hi, remedy_1_en, remedy_2_hi, remedy_2_en,
      mantra_hi, mantra_en, best_day_hi, best_day_en, caution_hi, caution_en,
      tags_json, cooldown_days, is_verified, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `;

  const upsertDoshEntryV2Sql = `
    INSERT INTO dosh_upay_entries (
      entry_key, brand_group_id, discipline, category, sub_topic, severity_label, planet_or_number,
      name_hi, name_en, summary_hi, summary_en, symptom_hi, symptom_en,
      remedy_1_hi, remedy_1_en, remedy_2_hi, remedy_2_en,
      mantra_hi, mantra_en, best_day_hi, best_day_en, caution_hi, caution_en,
      tags_json, cooldown_days, is_verified, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(entry_key) DO UPDATE SET
      sub_topic = excluded.sub_topic,
      summary_hi = excluded.summary_hi,
      summary_en = excluded.summary_en,
      symptom_hi = excluded.symptom_hi,
      symptom_en = excluded.symptom_en,
      remedy_1_hi = excluded.remedy_1_hi,
      remedy_1_en = excluded.remedy_1_en,
      remedy_2_hi = excluded.remedy_2_hi,
      remedy_2_en = excluded.remedy_2_en,
      mantra_hi = excluded.mantra_hi,
      mantra_en = excluded.mantra_en,
      best_day_hi = excluded.best_day_hi,
      best_day_en = excluded.best_day_en,
      caution_hi = excluded.caution_hi,
      caution_en = excluded.caution_en,
      tags_json = excluded.tags_json,
      is_verified = excluded.is_verified
  `;

  const insertVastuEntryIgnoreSql = `
    INSERT OR IGNORE INTO vastu_rules_entries (
      entry_key, brand_group_id, zone, element, category, sub_topic, rule_type,
      title_hi, title_en, rule_hi, rule_en, why_hi, why_en,
      correction_hi, correction_en, best_direction_hi, best_direction_en,
      avoid_note_hi, avoid_note_en, tags_json, cooldown_days, is_verified, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `;

  const upsertVastuEntryV2Sql = `
    INSERT INTO vastu_rules_entries (
      entry_key, brand_group_id, zone, element, category, sub_topic, rule_type,
      title_hi, title_en, rule_hi, rule_en, why_hi, why_en,
      correction_hi, correction_en, best_direction_hi, best_direction_en,
      avoid_note_hi, avoid_note_en, tags_json, cooldown_days, is_verified, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(entry_key) DO UPDATE SET
      zone = excluded.zone,
      element = excluded.element,
      sub_topic = excluded.sub_topic,
      rule_hi = excluded.rule_hi,
      rule_en = excluded.rule_en,
      why_hi = excluded.why_hi,
      why_en = excluded.why_en,
      correction_hi = excluded.correction_hi,
      correction_en = excluded.correction_en,
      best_direction_hi = excluded.best_direction_hi,
      best_direction_en = excluded.best_direction_en,
      avoid_note_hi = excluded.avoid_note_hi,
      avoid_note_en = excluded.avoid_note_en,
      tags_json = excluded.tags_json,
      is_verified = excluded.is_verified
  `;

  const insertPalmistryEntryIgnoreSql = `
    INSERT OR IGNORE INTO palmistry_entries (
      entry_key, brand_group_id, language, pillar, category, sub_topic, title,
      palm_feature_key, target_mount_key, mark_key, hand_side, zoom_mode,
      where_to_look, meaning, variation_note, dominant_check, takeaway, caution,
      short_caption, hashtags, cooldown_days, is_verified, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `;

  const doshV4Done = Boolean(
    await db.get(`SELECT value FROM app_settings WHERE key = 'dosh_upay_v4_sanskrit_v1'`)
  );
  const vastuV3Done = Boolean(
    await db.get(`SELECT value FROM app_settings WHERE key = 'vastu_v3_zoning_v1'`)
  );
  const vastuDesignNamesDone = Boolean(
    await db.get(`SELECT value FROM app_settings WHERE key = 'vastu_design_names_v1'`)
  );

  let designsInserted = 0;
  let hooksInserted = 0;
  let entriesInserted = 0;
  let brandsProcessed = 0;

  await db.transaction(async (tx) => {
    for (const brand of rows) {
      const slug = resolveBrandExpansionSlug(brand.name, brand.content_types_json);
      if (!slug) continue;
      brandsProcessed += 1;

      const templateIds = getBrandExpansionTemplateIdsBySlug(slug);
      for (const tplId of templateIds) {
        const tpl = templateMap.get(tplId);
        if (!tpl) continue;
        const designKey = `b${brand.id}:${tpl.id}`;
        if (options?.reactivateExisting) {
          const prev = await tx.get<{ design_key: string; is_active: number }>(
            `SELECT design_key, is_active FROM brand_designs WHERE brand_group_id = ? AND template_id = ? LIMIT 1`,
            [brand.id, tpl.id]
          );
          if (prev) {
            await tx.run(`UPDATE brand_designs SET is_active = 1, updated_at = datetime('now') WHERE design_key = ?`, [
              prev.design_key,
            ]);
            if (!prev.is_active) designsInserted += 1;
          } else {
            await tx.run(insertDesignRestoreSql, [
              designKey,
              brand.id,
              tpl.id,
              `${tpl.name} (${brand.name})`,
              tpl.deityKey,
              tpl.colors.isLightTheme ? 1 : 0,
            ]);
            designsInserted += 1;
          }
        } else {
          if (slug === 'vastu' && !vastuDesignNamesDone) {
            await tx.run(
              `UPDATE brand_designs SET display_name = ?, updated_at = datetime('now') WHERE brand_group_id = ? AND template_id = ?`,
              [`${tpl.name} (${brand.name})`, brand.id, tpl.id]
            );
          }
          if (await tx.get(existsDesignByPairSql, [brand.id, tpl.id])) continue;
          const r = await tx.run(insertDesignIgnoreSql, [
            designKey,
            brand.id,
            tpl.id,
            `${tpl.name} (${brand.name})`,
            tpl.deityKey,
            tpl.colors.isLightTheme ? 1 : 0,
          ]);
          designsInserted += r.changes;
        }
      }

      if (slug === 'dosh_upay') {
        const doshHooks = buildDoshUpayHooks();
        for (const h of doshHooks) {
          const r = await tx.run(insertHookIgnoreSql, [
            h.phrase_key,
            h.language,
            h.category,
            h.sentiment,
            h.text,
            JSON.stringify(h.tags),
            h.cooldown_days,
            brand.id,
          ]);
          hooksInserted += r.changes;
          if (!doshV4Done && r.changes === 0) {
            await tx.run(updateHookTagsSql, [JSON.stringify(h.tags), h.phrase_key, brand.id]);
          }
        }
        const doshEntries = buildDoshUpayCatalog();
        const stmtSql = doshV4Done ? insertDoshEntryIgnoreSql : upsertDoshEntryV2Sql;
        for (const e of doshEntries) {
          const r = await tx.run(stmtSql, [
            e.entry_key,
            brand.id,
            e.discipline,
            e.category,
            e.sub_topic,
            e.severity_label,
            e.planet_or_number,
            e.name_hi,
            e.name_en,
            e.summary_hi,
            e.summary_en,
            e.symptom_hi,
            e.symptom_en,
            e.remedy_1_hi,
            e.remedy_1_en,
            e.remedy_2_hi,
            e.remedy_2_en,
            e.mantra_hi,
            e.mantra_en,
            e.best_day_hi,
            e.best_day_en,
            e.caution_hi,
            e.caution_en,
            JSON.stringify(e.tags),
            e.cooldown_days,
            e.is_verified,
          ]);
          entriesInserted += r.changes;
        }
        if (!doshV4Done) {
          await tx.run(
            `INSERT INTO app_settings (key, value) VALUES ('dosh_upay_v4_sanskrit_v1', ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
            [JSON.stringify({ migratedAt: new Date().toISOString() })]
          );
        }
      } else if (slug === 'vastu') {
        if (!vastuDesignNamesDone) {
          await tx.run(
            `INSERT INTO app_settings (key, value) VALUES ('vastu_design_names_v1', ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
            [JSON.stringify({ migratedAt: new Date().toISOString() })]
          );
        }
        const vastuHooks = buildVastuHooks();
        for (const h of vastuHooks) {
          const r = await tx.run(insertHookIgnoreSql, [
            h.phrase_key,
            h.language,
            h.category,
            h.sentiment,
            h.text,
            JSON.stringify(h.tags),
            h.cooldown_days,
            brand.id,
          ]);
          hooksInserted += r.changes;
        }
        const vastuEntries = buildVastuCatalog();
        const vStmtSql = vastuV3Done ? insertVastuEntryIgnoreSql : upsertVastuEntryV2Sql;
        for (const e of vastuEntries) {
          const r = await tx.run(vStmtSql, [
            e.entry_key,
            brand.id,
            e.zone,
            e.element,
            e.category,
            e.sub_topic,
            e.rule_type,
            e.title_hi,
            e.title_en,
            e.rule_hi,
            e.rule_en,
            e.why_hi,
            e.why_en,
            e.correction_hi,
            e.correction_en,
            e.best_direction_hi,
            e.best_direction_en,
            e.avoid_note_hi,
            e.avoid_note_en,
            JSON.stringify(e.tags),
            e.cooldown_days,
            e.is_verified,
          ]);
          entriesInserted += r.changes;
        }
        if (!vastuV3Done) {
          await tx.run(
            `INSERT INTO app_settings (key, value) VALUES ('vastu_v3_zoning_v1', ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
            [JSON.stringify({ migratedAt: new Date().toISOString() })]
          );
        }
      } else if (slug === 'palmistry') {
        const palmHooks = buildPalmistryHooks();
        for (let i = 0; i < palmHooks.length; i++) {
          const h = palmHooks[i];
          const r = await tx.run(insertHookIgnoreSql, [
            `pm_hook_${h.language}_${String(i + 1).padStart(4, '0')}`,
            h.language,
            'opening_hook',
            'neutral',
            h.text,
            JSON.stringify([h.tag, h.pillar]),
            45,
            brand.id,
          ]);
          hooksInserted += r.changes;
        }
        const palmEntries = buildPalmistryCatalog();
        for (const e of palmEntries) {
          const r = await tx.run(insertPalmistryEntryIgnoreSql, [
            e.entry_key,
            brand.id,
            e.language,
            e.pillar,
            e.category,
            e.sub_topic,
            e.title,
            e.palm_feature_key,
            e.target_mount_key,
            e.mark_key,
            e.hand_side,
            e.zoom_mode,
            e.where_to_look,
            e.meaning,
            e.variation_note,
            e.dominant_check,
            e.takeaway,
            e.caution,
            e.short_caption,
            e.hashtags,
            e.cooldown_days,
          ]);
          entriesInserted += r.changes;
        }
      } else {
        const brandHooks = allHooks.filter((h) => h.brandSlug === slug);
        for (const h of brandHooks) {
          const r = await tx.run(insertHookIgnoreSql, [
            h.phrase_key,
            h.language,
            h.category,
            h.sentiment,
            h.text,
            JSON.stringify(h.tags),
            h.cooldown_days,
            brand.id,
          ]);
          hooksInserted += r.changes;
        }
      }
    }
  });

  return { designsInserted, hooksInserted, entriesInserted, brandsProcessed };
}
