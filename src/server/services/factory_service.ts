import crypto from 'crypto';
import type { AppDb } from '../db/app_db';
import { config } from '../config';
import { generateDailyArticle } from '../engines/article_engine';
import { generatePlatformCaptions } from '../engines/caption_engine';
import { GeoLocation, LunarNodeMode } from '../engines/ephemeris_engine';
import {
  assembleNumerologyScript,
  assemblePanchangScript,
  assembleRashifalScript,
} from '../engines/interpretation_engine';
import { generateDailyNumerologyAll } from '../engines/numerology_engine';
import { calculateDailyPanchang, DailyPanchangResult } from '../engines/panchang_engine';
import { generateAllTwelveRashifal, generateDailyRashifalForSign } from '../engines/transit_engine';
import {
  checkPredictionDuplicateFingerprint,
  computeNgramSet,
  recordUniquenessHistory,
} from '../engines/uniqueness_engine';
import { DEFAULT_SCORING_WEIGHTS, ScoringWeightsConfig } from '../rules/astrology_rules';

export async function getLocationById(db: AppDb, locationId?: string): Promise<GeoLocation> {
  const row = await (locationId
    ? db.get<GeoLocation>('SELECT * FROM locations WHERE id = ?', [locationId])
    : db.get<GeoLocation>('SELECT * FROM locations WHERE is_default = 1 LIMIT 1'));

  if (row) return row;
  const fallback = await db.get<GeoLocation>('SELECT * FROM locations LIMIT 1');
  if (fallback) return fallback;
  return {
    id: 'ludhiana-in',
    name: 'Ludhiana',
    state: 'Punjab',
    country: 'India',
    latitude: 30.900965,
    longitude: 75.857277,
    elevation: 247,
    timezone: 'Asia/Kolkata',
  };
}

export function getTodayInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export async function getAppSetting<T>(db: AppDb, key: string, fallback: T): Promise<T> {
  const row = await db.get<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [key]);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export async function getOrComputeDailyAstronomy(
  db: AppDb,
  dateStr: string,
  locationId?: string,
  forceRecalculate = false
): Promise<DailyPanchangResult> {
  const loc = await getLocationById(db, locationId);
  const astroSettings = await getAppSetting(db, 'astronomy', {
    ayanamsa: 'LAHIRI',
    nodeMode: 'true' as LunarNodeMode,
  });
  const nodeMode: LunarNodeMode = astroSettings.nodeMode === 'mean' ? 'mean' : 'true';

  if (!forceRecalculate) {
    const existing = await db.get<{ astronomy_data: string }>(
      'SELECT astronomy_data FROM daily_astronomy WHERE date = ? AND location_id = ? AND node_mode = ?',
      [dateStr, loc.id, nodeMode]
    );
    if (existing) {
      return JSON.parse(existing.astronomy_data) as DailyPanchangResult;
    }
  }

  const panchang = calculateDailyPanchang(dateStr, loc, nodeMode);
  await db.run(
    `INSERT INTO daily_astronomy (date, location_id, calculation_backend, ephemeris_version, ayanamsa, node_mode, calculation_metadata, astronomy_data)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date, location_id, node_mode) DO UPDATE SET
       calculation_backend = excluded.calculation_backend,
       ephemeris_version = excluded.ephemeris_version,
       ayanamsa = excluded.ayanamsa,
       calculation_metadata = excluded.calculation_metadata,
       astronomy_data = excluded.astronomy_data`,
    [
      dateStr,
      loc.id,
      panchang.calculationBackend,
      panchang.ephemerisVersion,
      panchang.ayanamsa,
      nodeMode,
      JSON.stringify({ referenceTimestampUtc: panchang.referenceTimestampUtc, timezone: loc.timezone }),
      JSON.stringify(panchang),
    ]
  );

  return panchang;
}

async function upsertContentAndHistory(
  db: AppDb,
  params: {
    date: string;
    locationId: string;
    contentType: 'panchang' | 'rashifal' | 'numerology' | 'article';
    zodiacOrNumber: string;
    language: 'hi' | 'en';
    title: string;
    script: string;
    captionsJson: string;
    articleJson: string;
    contentHash: string;
    rulesetVersion: string;
    manifest: Record<string, unknown>;
    phraseIds: number[];
    hookText: string;
    ctaText: string;
    remedyText: string;
    templateId: string;
    autoApprove: boolean;
    forceOverwrite?: boolean;
  }
): Promise<{ contentId: number; skippedProtected: boolean; duplicatePrediction: boolean }> {
  const approval = params.autoApprove ? 'approved' : 'draft';
  const existing = await db.get<{ id: number; version: number; approval_status: string }>(
    `SELECT id, version, approval_status FROM daily_content
     WHERE date = ? AND location_id = ? AND content_type = ? AND zodiac_or_number = ? AND language = ?`,
    [params.date, params.locationId, params.contentType, params.zodiacOrNumber, params.language]
  );

  if (existing && (existing.approval_status === 'approved' || existing.approval_status === 'published') && !params.forceOverwrite) {
    return { contentId: existing.id, skippedProtected: true, duplicatePrediction: false };
  }

  const duplicatePrediction =
    params.contentType === 'rashifal'
      ? await checkPredictionDuplicateFingerprint(db, params.script, existing?.id)
      : false;

  let contentId: number;
  if (existing) {
    const nextVer = existing.version + 1;
    await db.run(
      `UPDATE daily_content
       SET title = ?, script = ?, captions_json = ?, article_json = ?, content_hash = ?,
           ruleset_version = ?, generation_manifest = ?, version = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        params.title,
        params.script,
        params.captionsJson,
        params.articleJson,
        params.contentHash,
        params.rulesetVersion,
        JSON.stringify(params.manifest),
        nextVer,
        existing.id,
      ]
    );
    await db.run(`INSERT INTO content_versions (content_id, version, script) VALUES (?, ?, ?)`, [
      existing.id,
      nextVer,
      params.script,
    ]);
    contentId = existing.id;
  } else {
    const info = await db.run(
      `INSERT INTO daily_content (
        date, location_id, content_type, zodiac_or_number, language, title, script,
        captions_json, article_json, content_hash, ruleset_version, generation_manifest, approval_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.date,
        params.locationId,
        params.contentType,
        params.zodiacOrNumber,
        params.language,
        params.title,
        params.script,
        params.captionsJson,
        params.articleJson,
        params.contentHash,
        params.rulesetVersion,
        JSON.stringify(params.manifest),
        approval,
      ]
    );
    contentId = Number(info.lastInsertRowid);
    await db.run(`INSERT INTO content_versions (content_id, version, script) VALUES (?, 1, ?)`, [
      contentId,
      params.script,
    ]);
  }

  if (params.phraseIds.length > 0 || params.contentType === 'rashifal') {
    await recordUniquenessHistory(db, {
      contentId,
      phraseIds: params.phraseIds,
      scriptText: params.script,
      hookText: params.hookText,
      ctaText: params.ctaText,
      remedyText: params.remedyText,
      templateId: params.templateId,
      usedAtIso: `${params.date}T05:00:00.000Z`,
    });
  }

  return { contentId, skippedProtected: false, duplicatePrediction };
}

export async function generateFullDailySuite(
  db: AppDb,
  params: { date: string; locationId?: string; languages?: Array<'hi' | 'en'>; forceOverwrite?: boolean }
): Promise<{
  date: string;
  location: GeoLocation;
  generatedCount: number;
  skippedProtectedCount: number;
  panchang: DailyPanchangResult;
  warnings: string[];
}> {
  const panchang = await getOrComputeDailyAstronomy(db, params.date, params.locationId, true);
  const weights = await getAppSetting<ScoringWeightsConfig>(db, 'scoringWeights', DEFAULT_SCORING_WEIGHTS);
  const automation = await getAppSetting(db, 'automation', { autoApprove: false });
  const uniquenessCfg = await getAppSetting(db, 'uniqueness', {
    defaultCooldownDays: 14,
    similarityWarnThreshold: 0.45,
    protectApprovedFromOverwrite: true,
  });
  const languages = params.languages || ['hi', 'en'];
  const warnings: string[] = [];
  let generatedCount = 0;
  let skippedProtectedCount = 0;

  const rashifals = generateAllTwelveRashifal(panchang, weights);
  const numerology = generateDailyNumerologyAll(params.date);
  const uniquenessOpts = {
    cooldownOverrideDays: uniquenessCfg.defaultCooldownDays,
    similarityWarnThreshold: uniquenessCfg.similarityWarnThreshold,
  };

  // Run inside a single transaction so concurrent workers cannot claim the same phrase.
  await db.transaction(async (tx) => {
    const recentRows = await tx.all<{ script: string }>(
      'SELECT script FROM daily_content ORDER BY created_at DESC LIMIT 20'
    );
    const recentNgrams = new Set<string>();
    for (const r of recentRows) {
      for (const g of computeNgramSet(r.script, 3)) recentNgrams.add(g);
    }

    const generatedAtUtc = new Date().toISOString();

    for (const lang of languages) {
      // 1. Panchang script + captions
      const pScript = await assemblePanchangScript(tx, panchang, lang, uniquenessOpts);
      const pCaptions = generatePlatformCaptions({
        panchang,
        language: lang,
        summaryLine: pScript.categories10.overall,
      });
      warnings.push(...pScript.inventoryWarnings);
      const pRes = await upsertContentAndHistory(tx, {
        date: params.date,
        locationId: panchang.location.id,
        contentType: 'panchang',
        zodiacOrNumber: 'daily',
        language: lang,
        title: pScript.title,
        script: pScript.script,
        captionsJson: JSON.stringify(pCaptions),
        articleJson: '{}',
        contentHash: pScript.contentHash,
        rulesetVersion: config.rulesetVersion,
        manifest: {
          subtitlesSrt: pScript.subtitlesSrt,
          templateId: pScript.templateId,
          seedHex: pScript.seedHex,
          phraseIds: pScript.phraseIds,
          ayanamsa: panchang.ayanamsa,
          nodeMode: panchang.nodeMode,
          backend: panchang.calculationBackend,
          generatedAtUtc,
        },
        phraseIds: pScript.phraseIds,
        hookText: pScript.hookText,
        ctaText: pScript.ctaText,
        remedyText: pScript.remedyText,
        templateId: pScript.templateId,
        autoApprove: Boolean(automation.autoApprove),
        forceOverwrite: Boolean(params.forceOverwrite),
      });
      if (pRes.skippedProtected) {
        skippedProtectedCount++;
        warnings.push(`Protected approved/published panchang (${lang}) from overwrite.`);
      } else {
        generatedCount++;
      }

      // 2. 12 Rashifal scripts + captions (track used hashes across the 12 signs so phrasing stays distinct same-day)
      const dailyUsedHashes = new Set<string>();
      for (const rashi of rashifals) {
        const rScript = await assembleRashifalScript(tx, panchang, rashi, lang, recentNgrams, uniquenessOpts, dailyUsedHashes);
        const rCaptions = generatePlatformCaptions({
          panchang,
          rashifal: rashi,
          language: lang,
          summaryLine: rScript.categories10.overall_outlook,
        });
        warnings.push(...rScript.inventoryWarnings);
        const rRes = await upsertContentAndHistory(tx, {
          date: params.date,
          locationId: panchang.location.id,
          contentType: 'rashifal',
          zodiacOrNumber: rashi.slug,
          language: lang,
          title: rScript.title,
          script: rScript.script,
          captionsJson: JSON.stringify(rCaptions),
          articleJson: '{}',
          contentHash: rScript.contentHash,
          rulesetVersion: rashi.rulesetVersion,
          manifest: {
            subtitlesSrt: rScript.subtitlesSrt,
            templateId: rScript.templateId,
            seedHex: rScript.seedHex,
            phraseIds: rScript.phraseIds,
            ayanamsa: panchang.ayanamsa,
            nodeMode: panchang.nodeMode,
            backend: panchang.calculationBackend,
            scores: rashi.scores,
            luckyAttributes: rashi.luckyAttributes,
            remedy: rashi.remedy,
            categories10: rScript.categories10,
            interpretations: rScript.interpretations,
            generatedAtUtc,
          },
          phraseIds: rScript.phraseIds,
          hookText: rScript.hookText,
          ctaText: rScript.ctaText,
          remedyText: rScript.remedyText,
          templateId: rScript.templateId,
          autoApprove: Boolean(automation.autoApprove),
          forceOverwrite: Boolean(params.forceOverwrite),
        });
        if (rRes.skippedProtected) {
          skippedProtectedCount++;
          warnings.push(`Protected approved/published rashifal (${rashi.slug}/${lang}) from overwrite.`);
        } else {
          generatedCount++;
          if (rRes.duplicatePrediction) {
            warnings.push(`Duplicate full-script fingerprint detected for ${rashi.slug} (${lang}).`);
          }
          for (const g of computeNgramSet(rScript.script, 3)) recentNgrams.add(g);
        }
      }

      // 3. Numerology 1-9 scripts
      for (const numItem of numerology.numbers) {
        const nScript = await assembleNumerologyScript(numItem, lang);
        const nRes = await upsertContentAndHistory(tx, {
          date: params.date,
          locationId: panchang.location.id,
          contentType: 'numerology',
          zodiacOrNumber: `mulank-${numItem.mulank}`,
          language: lang,
          title: nScript.title,
          script: nScript.script,
          captionsJson: '{}',
          articleJson: '{}',
          contentHash: nScript.contentHash,
          rulesetVersion: config.rulesetVersion,
          manifest: {
            subtitlesSrt: nScript.subtitlesSrt,
            templateId: nScript.templateId,
            seedHex: nScript.seedHex,
            numerology: numItem,
            generatedAtUtc,
          },
          phraseIds: [],
          hookText: nScript.hookText,
          ctaText: nScript.ctaText,
          remedyText: nScript.remedyText,
          templateId: nScript.templateId,
          autoApprove: Boolean(automation.autoApprove),
          forceOverwrite: Boolean(params.forceOverwrite),
        });
        if (nRes.skippedProtected) {
          skippedProtectedCount++;
        } else {
          generatedCount++;
        }
      }

      // 4. Structured SEO Article
      const article = generateDailyArticle({ panchang, rashifals, numerology, language: lang });
      const aRes = await upsertContentAndHistory(tx, {
        date: params.date,
        locationId: panchang.location.id,
        contentType: 'article',
        zodiacOrNumber: 'daily-digest',
        language: lang,
        title: article.seoTitle,
        script: article.markdownBody,
        captionsJson: '{}',
        articleJson: JSON.stringify(article),
        contentHash: crypto.createHash('sha256').update(article.markdownBody).digest('hex'),
        rulesetVersion: config.rulesetVersion,
        manifest: {
          templateId: 'TPL_ARTICLE_V1',
          slug: article.urlSlug,
          ayanamsa: panchang.ayanamsa,
          backend: panchang.calculationBackend,
          generatedAtUtc,
        },
        phraseIds: [],
        hookText: article.introduction,
        ctaText: article.closing,
        remedyText: '',
        templateId: 'TPL_ARTICLE_V1',
        autoApprove: Boolean(automation.autoApprove),
        forceOverwrite: Boolean(params.forceOverwrite),
      });
      if (aRes.skippedProtected) {
        skippedProtectedCount++;
      } else {
        generatedCount++;
      }
    }
  });

  return {
    date: params.date,
    location: panchang.location,
    generatedCount,
    skippedProtectedCount,
    panchang,
    warnings: Array.from(new Set(warnings)),
  };
}

export async function regenerateSingleRashifal(
  db: AppDb,
  params: { date: string; locationId?: string; signSlug: string; language: 'hi' | 'en'; forceOverwrite?: boolean }
) {
  const panchang = await getOrComputeDailyAstronomy(db, params.date, params.locationId, false);
  const weights = await getAppSetting<ScoringWeightsConfig>(db, 'scoringWeights', DEFAULT_SCORING_WEIGHTS);
  const uniquenessCfg = await getAppSetting(db, 'uniqueness', {
    defaultCooldownDays: 14,
    similarityWarnThreshold: 0.45,
  });
  const all = generateAllTwelveRashifal(panchang, weights);
  const rashi = all.find((r) => r.slug === params.signSlug);
  if (!rashi) throw new Error(`Unknown zodiac sign: ${params.signSlug}`);

  return db.transaction(async (tx) => {
    const rScript = await assembleRashifalScript(tx, panchang, rashi, params.language, undefined, {
      cooldownOverrideDays: uniquenessCfg.defaultCooldownDays,
      similarityWarnThreshold: uniquenessCfg.similarityWarnThreshold,
    });
    const rCaptions = generatePlatformCaptions({
      panchang,
      rashifal: rashi,
      language: params.language,
      summaryLine: rScript.categories10.overall_outlook,
    });
    const res = await upsertContentAndHistory(tx, {
      date: params.date,
      locationId: panchang.location.id,
      contentType: 'rashifal',
      zodiacOrNumber: rashi.slug,
      language: params.language,
      title: rScript.title,
      script: rScript.script,
      captionsJson: JSON.stringify(rCaptions),
      articleJson: '{}',
      contentHash: rScript.contentHash,
      rulesetVersion: rashi.rulesetVersion,
      manifest: {
        subtitlesSrt: rScript.subtitlesSrt,
        templateId: rScript.templateId,
        seedHex: rScript.seedHex,
        phraseIds: rScript.phraseIds,
        ayanamsa: panchang.ayanamsa,
        nodeMode: panchang.nodeMode,
        backend: panchang.calculationBackend,
        scores: rashi.scores,
        luckyAttributes: rashi.luckyAttributes,
        remedy: rashi.remedy,
        categories10: rScript.categories10,
        interpretations: rScript.interpretations,
        generatedAtUtc: new Date().toISOString(),
      },
      phraseIds: rScript.phraseIds,
      hookText: rScript.hookText,
      ctaText: rScript.ctaText,
      remedyText: rScript.remedyText,
      templateId: rScript.templateId,
      autoApprove: false,
      forceOverwrite: Boolean(params.forceOverwrite),
    });
    if (res.skippedProtected) {
      throw new Error('Content is already approved or published. Explicit force confirmation is required to overwrite.');
    }
    return { id: res.contentId, rashi, script: rScript, captions: rCaptions };
  });
}

export function startAutomationScheduler(getDbFn: () => AppDb): void {
  const executedKeys = new Set<string>();
  let tickInFlight = false;
  let lastRetentionSweepMs = 0;
  setInterval(async () => {
    if (tickInFlight) return;
    tickInFlight = true;
    try {
      const db = getDbFn();
      // Hourly automatic local media retention cleanup (only deletes when enabled in settings)
      if (Date.now() - lastRetentionSweepMs >= 60 * 60 * 1000) {
        lastRetentionSweepMs = Date.now();
        try {
          const { getMediaRetentionConfig, runMediaRetentionCleanup } = await import('./media_retention_service');
          if ((await getMediaRetentionConfig(db)).enabled) {
            await runMediaRetentionCleanup(db, { dryRun: false });
          }
        } catch {
          // keep scheduler alive if cleanup encounters a locked file
        }
      }
      const { processDueSocialQueue, recoverQueuedRenderJobs, startDailyVideoBatch } = await import('./auto_pipeline_service');
      const { getAutopilotConfig, getNowIstParts, isWithinIstWindow, processAutopilotQueue, runDailyAutopilotGeneration } = await import(
        './autopilot_service'
      );

      if (process.env.DISABLE_IN_PROCESS_QUEUE !== 'true') {
        await recoverQueuedRenderJobs(db);
      }

      const autopilot = await getAutopilotConfig(db);
      const { dateIst, timeIst } = getNowIstParts();

      // 1. Respect global Emergency Stop immediately across both new and legacy queues
      if (autopilot.emergencyStop) return;

      // 2. Process multi-account Auto-Pilot queue across isolated per-platform lanes inside IST window
      //    (set DISABLE_IN_PROCESS_QUEUE=true on web replicas when dedicated worker containers own publishing)
      if (process.env.DISABLE_IN_PROCESS_QUEUE !== 'true' && isWithinIstWindow(new Date(), autopilot.windowStartIst, autopilot.windowEndIst)) {
        await processAutopilotQueue(db, { limit: 12 });
        await processDueSocialQueue(db, 3);
      }

      // 3. Unified persistent daily Auto-Pilot generation (carousels, images, videos & multi-account slots)
      if (autopilot.enabled) {
        if (timeIst >= autopilot.generationLeadTimeIst) {
          await runDailyAutopilotGeneration(db, { dateIst });
        }
        return; // Unified multi-account Auto-Pilot owns daily video + carousel generation
      }

      // 4. Legacy daily auto-pilot video generation (only when unified multi-account Auto-Pilot is disabled)
      const auto = await getAppSetting(db, 'automation', {
        enabled: false,
        scheduleTimeLocal: '05:30',
        timezone: 'Asia/Kolkata',
        autoGenerateVideos: true,
        autoScheduleSocial: false,
      });
      if (!auto.enabled) return;

      const tz = auto.timezone || 'Asia/Kolkata';
      const now = new Date();
      const localDate = getTodayInTimezone(tz);
      const localTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(now);

      const idempotencyKey = `${localDate}_${tz}`;
      if (localTime >= auto.scheduleTimeLocal && !executedKeys.has(idempotencyKey)) {
        const alreadyExists = await db.get<{ c: number }>(
          'SELECT COUNT(*) as c FROM daily_content WHERE date = ?',
          [localDate]
        );
        executedKeys.add(idempotencyKey);
        if ((alreadyExists?.c ?? 0) === 0) {
          if (auto.autoGenerateVideos !== false) {
            const { DEFAULT_VIDEO_DESIGN_PREFERENCES, resolveDefaultTemplateForFormat } = await import('../../shared/videoDesignSystem');
            const voiceCfg = await getAppSetting(db, 'voice', { provider: 'edge_neural_swara' });
            const videoCfg = await getAppSetting(db, 'video', { defaultFormat: 'vertical', defaultTheme: 'Vedic Broadcast Reel' });
            const targetFormat = (videoCfg.defaultFormat as 'vertical' | 'landscape' | 'square') || 'vertical';
            const videoDesign = {
              ...DEFAULT_VIDEO_DESIGN_PREFERENCES,
              ...(await getAppSetting<Record<string, unknown>>(db, 'videoDesign', {})),
            };
            const targetTemplateId = resolveDefaultTemplateForFormat(videoDesign, targetFormat);
            await startDailyVideoBatch(db, {
              date: localDate,
              language: 'hi',
              format: targetFormat,
              themeName: 'Vedic Broadcast Reel',
              templateId: targetTemplateId,
              animationPresetId: (videoDesign.currentAnimationId || videoDesign.defaultAnimationId || 'cinematic') as
                | 'cinematic'
                | 'devotional'
                | 'dynamic'
                | 'minimal',
              voiceProvider:
                (voiceCfg.provider as 'mithi_v2_flash' | 'edge_neural_swara' | 'edge_neural_madhur' | 'google_tts' | 'piper_local' | 'espeak_ng') ||
                'edge_neural_swara',
              includePanchang: true,
              signMode: 'all12',
              autoQueueSocial: Boolean(auto.autoScheduleSocial),
            });
          } else {
            await generateFullDailySuite(db, { date: localDate });
          }
        }
      }
    } catch {
      // keep scheduler alive
    } finally {
      tickInFlight = false;
    }
  }, 60 * 1000);
}
