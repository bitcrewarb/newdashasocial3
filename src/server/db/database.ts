import path from 'path';
import fs from 'fs';
import { config, ensureStorageDirectories } from '../config';
import { INITIAL_PHRASE_BANK } from './seed_phrases';
import { INITIAL_KNOWLEDGE_LIBRARY } from './seed_knowledge';
import { DEFAULT_SCORING_WEIGHTS } from '../rules/astrology_rules';
import { isBrandExpansionTemplateId } from '../../shared/brandDesignExpansion';
import { TEMPLATE_LIST } from '../../shared/videoDesignSystem';
import {
  createPgliteAppDb,
  createPostgresAppDb,
  type AppDb,
  type DbEngineKind,
  type PgliteLike,
} from './app_db';
import { getPgPool, isPostgresConfigured } from '../../db/index.ts';
import {
  ensureDoshUpayBrandAndBaseDesigns,
  ensureNumerologyBrandAndBaseDesigns,
  ensurePalmistryBrandAndBaseDesigns,
  ensurePanchangBrandAndBaseDesigns,
  ensureRashifalBrandAndBaseDesigns,
  ensureVastuBrandAndBaseDesigns,
  seedBrandExpansionPacks,
} from './brandExpansionSeed';

let activeAppDb: AppDb | null = null;
let activeAppDbKind: DbEngineKind = 'postgres';
let externalPostgresActive = false;
let initPromise: Promise<AppDb> | null = null;

export function getActiveAppDbKind(): DbEngineKind {
  return activeAppDbKind;
}

export function isExternalPostgresActive(): boolean {
  return externalPostgresActive;
}

export function getAppDb(): AppDb {
  if (activeAppDb) return activeAppDb;
  if (isPostgresConfigured()) {
    activeAppDbKind = 'postgres';
    externalPostgresActive = true;
    activeAppDb = createPostgresAppDb(getPgPool());
    return activeAppDb;
  }
  throw new Error(
    'PostgreSQL database is not initialized yet. Call await initAppDatabase() at startup or set DATABASE_URL / POSTGRES_* env vars.'
  );
}

export function setActiveAppDbEngine(_kind: DbEngineKind): AppDb {
  if (!isPostgresConfigured() && !activeAppDb) {
    throw new Error(
      'PostgreSQL-only mode: set DATABASE_URL or POSTGRES_HOST/POSTGRES_DB in .env.'
    );
  }
  if (isPostgresConfigured()) {
    activeAppDbKind = 'postgres';
    externalPostgresActive = true;
    activeAppDb = createPostgresAppDb(getPgPool());
  }
  return activeAppDb!;
}

export async function initAppDatabase(options?: {
  pgliteDataDir?: string;
  forceReset?: boolean;
}): Promise<AppDb> {
  if (options?.forceReset) {
    if (activeAppDb && !externalPostgresActive) {
      await activeAppDb.close().catch(() => undefined);
    }
    activeAppDb = null;
    externalPostgresActive = false;
    initPromise = null;
  }
  if (activeAppDb && !initPromise) return activeAppDb;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    ensureStorageDirectories();
    let appDb: AppDb;

    if (isPostgresConfigured()) {
      appDb = createPostgresAppDb(getPgPool());
      externalPostgresActive = true;
      activeAppDbKind = 'postgres';
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'PostgreSQL is required in production. Set DATABASE_URL or POSTGRES_HOST/POSTGRES_DB/POSTGRES_USER/POSTGRES_PASSWORD in .env.'
      );
    } else {
      // Development preview sandbox without an external PostgreSQL daemon:
      // run genuine embedded PostgreSQL 16 (PGlite) on the exact same schema & query layer.
      const dataDir = options?.pgliteDataDir ?? path.join(config.storageDir, 'pgdata');
      if (dataDir !== 'memory://') {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      const { PGlite } = await import('@electric-sql/pglite');
      const pgLite = (await PGlite.create(dataDir)) as unknown as PgliteLike;
      appDb = createPgliteAppDb(pgLite);
      externalPostgresActive = false;
      activeAppDbKind = 'postgres';
    }

    activeAppDb = appDb;
    await initPostgresSchema(appDb);
    await seedInitialDataPg(appDb);
    const seedMarkers = await appDb.all<{ key: string }>(
      `SELECT key FROM app_settings
       WHERE key IN (
         'brand_expansion_seed_complete_v1',
         'dosh_upay_v4_sanskrit_v1',
         'vastu_design_names_v1',
         'vastu_v3_zoning_v1'
       )`
    );
    let skipExpansionSeed = false;
    if (seedMarkers.length === 4) {
      const counts = await appDb.get<{ brands: number; designs: number; dosh: number; vastu: number; palm: number }>(
        `SELECT
           (SELECT COUNT(*)::int FROM brand_groups) AS brands,
           (SELECT COUNT(*)::int FROM brand_designs) AS designs,
           (SELECT COUNT(*)::int FROM dosh_upay_entries) AS dosh,
           (SELECT COUNT(*)::int FROM vastu_rules_entries) AS vastu,
           (SELECT COUNT(*)::int FROM palmistry_entries) AS palm`
      );
      skipExpansionSeed = Boolean(
        counts &&
          Number(counts.brands) >= 6 &&
          Number(counts.designs) > 0 &&
          Number(counts.dosh) > 0 &&
          Number(counts.vastu) > 0 &&
          Number(counts.palm) > 0
      );
    }
    if (!skipExpansionSeed) {
      await ensureAllBrandsAndExpansionSeeded(appDb);
      await appDb.run(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('brand_expansion_seed_complete_v1', ?, NOW())
         ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        JSON.stringify({ seededAt: new Date().toISOString() })
      );
    }
    return appDb;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    activeAppDb = null;
    externalPostgresActive = false;
    throw err;
  }
}

export async function initPostgresSchema(pgDb: AppDb): Promise<void> {
  const schemaPath = path.resolve(process.cwd(), 'deployment/postgres/schema.sql');
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`PostgreSQL schema file not found: ${schemaPath}`);
  }
  const sql = fs.readFileSync(schemaPath, 'utf-8');
  await pgDb.exec(sql);

  // Idempotent additive v2 backfills (never overwrite explicit values)
  await pgDb.exec(`
    UPDATE render_jobs rj
    SET brand_group_id = (rj.input_manifest->>'brandGroupId')::BIGINT
    WHERE rj.brand_group_id IS NULL
      AND (rj.input_manifest->>'brandGroupId') ~ '^[0-9]+$'
      AND EXISTS (SELECT 1 FROM brand_groups bg WHERE bg.id = (rj.input_manifest->>'brandGroupId')::BIGINT);

    UPDATE automation_logs al
    SET brand_group_id = sap.brand_group_id
    FROM social_account_profiles sap
    WHERE al.brand_group_id IS NULL
      AND al.account_id = sap.id
      AND sap.brand_group_id IS NOT NULL;

    UPDATE publish_attempts pa
    SET brand_group_id = sap.brand_group_id
    FROM social_account_profiles sap
    WHERE pa.brand_group_id IS NULL
      AND pa.account_id = sap.id
      AND sap.brand_group_id IS NOT NULL;

    UPDATE social_account_profiles sap
    SET last_published_at = sub.max_pub
    FROM (
      SELECT account_id, MAX(published_at) AS max_pub
      FROM social_publish_queue
      WHERE status = 'PUBLISHED' AND published_at IS NOT NULL AND account_id IS NOT NULL
      GROUP BY account_id
    ) sub
    WHERE sap.id = sub.account_id
      AND sap.last_published_at IS NULL;
  `);
}

export async function createInMemoryPostgresDb(options?: {
  seed?: boolean;
  seedBrands?: boolean;
}): Promise<AppDb> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pgLite = (await PGlite.create('memory://')) as unknown as PgliteLike;
  const appDb = createPgliteAppDb(pgLite);
  await initPostgresSchema(appDb);
  if (options?.seed) {
    await seedInitialDataPg(appDb);
  }
  if (options?.seedBrands) {
    await ensureAllBrandsAndExpansionSeeded(appDb);
  }
  return appDb;
}

export async function seedInitialDataPg(db: AppDb): Promise<void> {
  // 1. Default Locations (Ludhiana primary default)
  const locCount = await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM locations');
  if (!locCount || Number(locCount.c) === 0) {
    const locs = [
      ['ludhiana-in', 'Ludhiana', 'Punjab', 'India', 30.900965, 75.857277, 247, 'Asia/Kolkata', 1],
      ['new-delhi-in', 'New Delhi', 'Delhi', 'India', 28.613939, 77.209021, 216, 'Asia/Kolkata', 0],
      ['varanasi-in', 'Varanasi', 'Uttar Pradesh', 'India', 25.317645, 82.973914, 81, 'Asia/Kolkata', 0],
      ['mumbai-in', 'Mumbai', 'Maharashtra', 'India', 19.075984, 72.877656, 14, 'Asia/Kolkata', 0],
      ['jaipur-in', 'Jaipur', 'Rajasthan', 'India', 26.912434, 75.787271, 431, 'Asia/Kolkata', 0],
      ['bengaluru-in', 'Bengaluru', 'Karnataka', 'India', 12.971599, 77.594563, 920, 'Asia/Kolkata', 0],
      ['london-uk', 'London', 'England', 'United Kingdom', 51.507351, -0.127758, 11, 'Europe/London', 0],
      ['new-york-us', 'New York', 'New York', 'United States', 40.712775, -74.005973, 10, 'America/New_York', 0],
    ];
    for (const l of locs) {
      await db.run(
        `INSERT INTO locations (id, name, state, country, latitude, longitude, elevation, timezone, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO NOTHING`,
        ...l
      );
    }
  }

  // 2. Default App Settings (PostgreSQL-only mode)
  const defaultSettings: Record<string, unknown> = {
    brand: {
      name: 'Dashamarg',
      website: 'https://dashamarg.com',
      tagline: 'Vedic Astronomy & Daily Content Studio',
      defaultLanguage: 'hi',
      logoAssetId: null,
      watermarkEnabled: false,
      watermarkPosition: 'top_right',
      watermarkOpacity: 0.85,
      watermarkScale: 'medium',
      frameStyle: 'temple_toran',
    },
    astronomy: {
      ayanamsa: 'LAHIRI',
      nodeMode: 'true',
      defaultLocationId: 'ludhiana-in',
      timezone: 'Asia/Kolkata',
    },
    video: {
      defaultFormat: 'vertical',
      defaultTheme: 'Vedic Broadcast Reel',
      defaultAnimation: 'cinematic',
      fps: 24,
      bitrate: '4M',
      slideDurationSec: 4,
      subtitlesEnabled: true,
    },
    videoDesign: {
      defaultTemplateId: 'vedic_broadcast_reel',
      defaultVerticalTemplateId: 'vedic_broadcast_reel',
      defaultAnimationId: 'cinematic',
      currentTemplateId: 'vedic_broadcast_reel',
      currentAnimationId: 'cinematic',
      presenterEnabled: true,
      presenterAssetId: null,
      ctaTagline: 'अपने दिन को सकारात्मक बनाएं... सही जानकारी के साथ!',
      ctaSubscribeLabel: 'SUBSCRIBE',
      ctaSubscribeSub: 'for Daily Horoscope',
      showSubscribeCta: true,
    },
    voice: {
      provider: 'edge_neural_swara',
      mithiVoiceHi: 'vaidehi',
      mithiVoiceEn: 'vaidehi',
      tone: 'energetic_hook',
      language: 'hi',
      speed: 1.15,
      pitch: 0,
      volume: 1.0,
      pronunciationDictionary: {
        'दशमार्ग': 'दशा मार्ग',
        'राहुकाल': 'राहु-काल',
        'अभिजीत': 'अभि-जीत',
        'पंचांग': 'पंचांग',
      },
    },
    automation: {
      enabled: false,
      scheduleTimeLocal: '05:30',
      timezone: 'Asia/Kolkata',
      autoApprove: true,
      autoGenerateVideos: true,
      autoScheduleSocial: false,
      autoExportZip: true,
      retentionDays: 30,
      enabledTypes: ['panchang', 'rashifal', 'numerology', 'captions', 'articles'],
    },
    autopilot: {
      enabled: false,
      emergencyStop: false,
      dryRun: true,
      requireManualApproval: true,
      windowStartIst: '06:00',
      windowEndIst: '20:00',
      generationLeadTimeIst: '05:15',
      autoGenerateVideos: true,
      autoGenerateCarousels: true,
      autoGenerateImages: true,
      enabledLanguages: ['hi', 'en', 'common'],
      enabledContentTypes: ['panchang', 'rashifal', 'numerology', 'knowledge'],
      signMode: 'all12',
      ttsMode: 'hybrid',
      youtubeDailyQuotaLimit: 10000,
    },
    uniqueness: {
      defaultCooldownDays: 14,
      similarityWarnThreshold: 0.45,
      protectApprovedFromOverwrite: true,
    },
    scoringWeights: DEFAULT_SCORING_WEIGHTS,
    database_backend: {
      mode: 'postgres',
      updatedAt: new Date().toISOString(),
      updatedBy: 'system',
    },
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    await db.run(
      `INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING`,
      k,
      JSON.stringify(v)
    );
  }

  // 3. Phrase Bank Seed (non-destructive + normalized-text deduplication + batched transaction)
  const existingRows = await db.all<{ language: string; category: string; text: string }>(
    'SELECT language, category, text FROM phrases'
  );
  const normalizeSeedText = (t: string) =>
    t
      .normalize('NFC')
      .toLowerCase()
      .replace(/[।.,!?;:'"()\-–—]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const existingFingerprints = new Set(
    existingRows.map((r) => `${r.language}::${r.category}::${normalizeSeedText(r.text)}`)
  );
  const phrasesToInsert: typeof INITIAL_PHRASE_BANK = [];
  for (const p of INITIAL_PHRASE_BANK) {
    const fp = `${p.language}::${p.category}::${normalizeSeedText(p.text)}`;
    if (existingFingerprints.has(fp)) continue;
    existingFingerprints.add(fp);
    phrasesToInsert.push(p);
  }
  if (phrasesToInsert.length > 0) {
    await db.transaction(async (tx) => {
      for (const p of phrasesToInsert) {
        await tx.run(
          `INSERT INTO phrases (phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
           ON CONFLICT(phrase_key) DO NOTHING`,
          p.phraseKey,
          p.language,
          p.category,
          p.sentiment,
          p.planet,
          p.house,
          p.text,
          JSON.stringify(p.tags),
          p.cooldownDays
        );
      }
    });
  }

  // 4. Curated Deterministic Knowledge Library Seed
  await db.transaction(async (tx) => {
    for (const k of INITIAL_KNOWLEDGE_LIBRARY) {
      await tx.run(
        `INSERT INTO knowledge_entries (
           entry_key, topic_category, language, title, subtitle, slides_json, caption, hashtags_json, is_active
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT(entry_key) DO NOTHING`,
        k.entryKey,
        k.topicCategory,
        k.language,
        k.title,
        k.subtitle,
        JSON.stringify(k.slides),
        k.caption,
        JSON.stringify(k.hashtags)
      );
    }
  });

  // 5. One-time idempotent starter seed for Exclusive Content Categories
  const catSeedMarker = await db.get<{ value: string }>(
    `SELECT value FROM app_settings WHERE key = 'starter_categories_seeded_v1'`
  );
  if (!catSeedMarker) {
    await db.transaction(async (tx) => {
      const cats = [
        ['rashifal', 'Rashifal', 'rashifal', 'Daily zodiac forecasts, videos, carousels, images, and 3-Rashi hooks.'],
        ['panchang', 'Panchang', 'panchang', 'Daily Vedic Panchang, Tithi, Nakshatra, Rahu Kaal, and sunrise timings.'],
        ['numerology', 'Numerology', 'numerology', 'Daily Mulank predictions, lucky numbers, colors, and remedies.'],
        ['knowledge', 'Knowledge', 'knowledge', 'Educational Vedic astrology guides, myths, and planet facts.'],
      ];
      for (const c of cats) {
        await tx.run(
          `INSERT INTO content_categories (slug, name, content_source, description, is_active)
           VALUES (?, ?, ?, ?, 1)
           ON CONFLICT(slug) DO NOTHING`,
          ...c
        );
      }

      const rashifalCat = await tx.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'rashifal'`);
      const panchangCat = await tx.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'panchang'`);
      const numerologyCat = await tx.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'numerology'`);

      if (rashifalCat) {
        await tx.run(
          `UPDATE phrases
           SET brand_category_id = ?
           WHERE category = 'reel_hook_3rashi' AND brand_category_id IS NULL`,
          rashifalCat.id
        );
      }

      const baseStarterTemplates = TEMPLATE_LIST.filter((tpl) => !isBrandExpansionTemplateId(tpl.id));

      if (panchangCat) {
        for (const tpl of baseStarterTemplates) {
          await tx.run(
            `INSERT INTO category_designs (design_key, category_id, template_id, display_name, deity_key, is_light_theme, is_active)
             VALUES (?, ?, ?, ?, ?, ?, 1)
             ON CONFLICT(design_key) DO NOTHING`,
            `panchang:${tpl.id}`,
            panchangCat.id,
            tpl.id,
            `${tpl.name} (Panchang)`,
            tpl.deityKey,
            tpl.colors.isLightTheme ? 1 : 0
          );
        }
      }

      if (numerologyCat) {
        for (const tpl of baseStarterTemplates) {
          await tx.run(
            `INSERT INTO category_designs (design_key, category_id, template_id, display_name, deity_key, is_light_theme, is_active)
             VALUES (?, ?, ?, ?, ?, ?, 1)
             ON CONFLICT(design_key) DO NOTHING`,
            `numerology:${tpl.id}`,
            numerologyCat.id,
            tpl.id,
            `${tpl.name} (Numerology)`,
            tpl.deityKey,
            tpl.colors.isLightTheme ? 1 : 0
          );
        }
      }

      await tx.run(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('starter_categories_seeded_v1', ?, NOW())
         ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        JSON.stringify({ seededAt: new Date().toISOString() })
      );
    });
  }

  // 6. Assign existing opening hooks to Panchang and copy to Rashifal
  const hooksSeedMarker = await db.get<{ value: string }>(
    `SELECT value FROM app_settings WHERE key = 'starter_hooks_rashifal_panchang_v1'`
  );
  if (!hooksSeedMarker) {
    await db.transaction(async (tx) => {
      const rashifalCat = await tx.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'rashifal'`);
      const panchangCat = await tx.get<{ id: number }>(`SELECT id FROM content_categories WHERE slug = 'panchang'`);

      if (rashifalCat) {
        await tx.run(
          `UPDATE phrases
           SET brand_category_id = ?
           WHERE category = 'reel_hook_3rashi' AND brand_category_id IS NULL`,
          rashifalCat.id
        );
      }

      if (panchangCat) {
        await tx.run(
          `UPDATE phrases
           SET brand_category_id = ?
           WHERE category = 'hook' AND brand_category_id IS NULL`,
          panchangCat.id
        );
      }

      if (rashifalCat && panchangCat) {
        const panchangHooks = await tx.all<{
          phrase_key: string;
          language: string;
          sentiment: string;
          planet: string | null;
          house: number | null;
          text: string;
          tags: string;
          cooldown_days: number;
          is_active: number;
        }>(
          `SELECT phrase_key, language, sentiment, planet, house, text, tags, cooldown_days, is_active
           FROM phrases
           WHERE category = 'hook' AND brand_category_id = ? AND phrase_key NOT LIKE 'RASHIFAL_%'`,
          panchangCat.id
        );

        for (const h of panchangHooks) {
          await tx.run(
            `INSERT INTO phrases (
               phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, brand_category_id, is_active
             ) VALUES (?, ?, 'hook', ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(phrase_key) DO NOTHING`,
            `RASHIFAL_${h.phrase_key}`,
            h.language,
            h.sentiment,
            h.planet,
            h.house,
            h.text,
            h.tags,
            h.cooldown_days,
            rashifalCat.id,
            h.is_active
          );
        }
      }

      await tx.run(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('starter_hooks_rashifal_panchang_v1', ?, NOW())
         ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        JSON.stringify({ seededAt: new Date().toISOString() })
      );
    });
  }

  // 7. One-time alignment: video fps default = 24
  const fpsMigrated = await db.get<{ value: string }>(
    `SELECT value FROM app_settings WHERE key = 'video_fps_24_migrated_v1'`
  );
  if (!fpsMigrated) {
    const videoRow = await db.get<{ value: string }>(`SELECT value FROM app_settings WHERE key = 'video'`);
    if (videoRow) {
      try {
        const parsed = JSON.parse(videoRow.value) as Record<string, unknown>;
        if (parsed.fps === 30) {
          parsed.fps = 24;
          await db.run(`UPDATE app_settings SET value = ?, updated_at = NOW() WHERE key = 'video'`, JSON.stringify(parsed));
        }
      } catch {
        // leave malformed settings untouched
      }
    }
    await db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ('video_fps_24_migrated_v1', ?, NOW())
       ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      JSON.stringify({ migratedAt: new Date().toISOString(), fps: 24 })
    );
  }
}

export async function ensureAllBrandsAndExpansionSeeded(appDb: AppDb): Promise<void> {
  await ensureRashifalBrandAndBaseDesigns(appDb);
  await ensurePanchangBrandAndBaseDesigns(appDb);
  await ensureNumerologyBrandAndBaseDesigns(appDb);
  await ensureDoshUpayBrandAndBaseDesigns(appDb);
  await ensureVastuBrandAndBaseDesigns(appDb);
  await ensurePalmistryBrandAndBaseDesigns(appDb);
  await seedBrandExpansionPacks(appDb);
}
