import crypto from 'crypto';
import type { AppDb } from '../db/app_db';
import { deterministicRank } from './shuffler_engine';

export interface PhraseRecord {
  id: number;
  phrase_key: string;
  language: 'hi' | 'en';
  category: string;
  sentiment: 'positive' | 'neutral' | 'cautious';
  planet: string | null;
  house: number | null;
  text: string;
  tags: string;
  cooldown_days: number;
  is_active: number;
}

export interface UniquenessCheckResult {
  phrase: PhraseRecord | null;
  status: 'selected_fresh' | 'selected_relaxed_planet' | 'exhausted_inventory';
  similarityWarning: string | null;
  blockedCooldownCount: number;
  totalCandidates: number;
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[।.,!?;:'"()\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hashNormalizedText(text: string): string {
  return crypto.createHash('sha256').update(normalizeText(text), 'utf8').digest('hex');
}

export function computeNgramSet(text: string, n = 3): Set<string> {
  const tokens = normalizeText(text).split(' ').filter(Boolean);
  const set = new Set<string>();
  if (tokens.length < n) {
    if (tokens.length > 0) set.add(tokens.join(' '));
    return set;
  }
  for (let i = 0; i <= tokens.length - n; i++) {
    set.add(tokens.slice(i, i + n).join(' '));
  }
  return set;
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const gram of a) {
    if (b.has(gram)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Selects a phrase deterministically while enforcing:
 * 1. Cooldown windows in phrase_history
 * 2. Exact normalized text hash check against recent scripts
 * 3. Token 3-gram similarity warning threshold
 * Never silently repeats a cooldown-blocked phrase unless explicitly requested or reports exhausted_inventory.
 */
export async function selectUniquePhrase(
  db: AppDb,
  params: {
    language: 'hi' | 'en';
    category: string;
    sentiment?: 'positive' | 'neutral' | 'cautious';
    planet?: string | null;
    seedHex: string;
    referenceDateStr: string;
    alreadyChosenHashes: Set<string>;
    recentScriptNgrams?: Set<string>;
    cooldownOverrideDays?: number;
    similarityWarnThreshold?: number;
    brandCategoryId?: number | null;
    brandGroupId?: number | null;
    preferredTags?: string[];
  }
): Promise<UniquenessCheckResult> {
  const isHookCat =
    params.category === 'hook' ||
    params.category === 'reel_hook_3rashi' ||
    params.category === 'opening_hook';
  const shouldFilterBrand = Boolean(params.brandGroupId && isHookCat);
  const shouldFilterCategory = Boolean(!shouldFilterBrand && params.brandCategoryId && isHookCat);
  const allCategory = shouldFilterBrand
    ? await db.all<PhraseRecord>(
        `SELECT * FROM phrases
         WHERE is_active = 1 AND language = ? AND category = ? AND brand_group_id = ?`,
        params.language,
        params.category,
        params.brandGroupId
      )
    : shouldFilterCategory
      ? await db.all<PhraseRecord>(
          `SELECT * FROM phrases
           WHERE is_active = 1 AND language = ? AND category = ? AND brand_category_id = ?`,
          params.language,
          params.category,
          params.brandCategoryId
        )
      : await db.all<PhraseRecord>(
          `SELECT * FROM phrases
           WHERE is_active = 1 AND language = ? AND category = ? AND brand_group_id IS NULL`,
          params.language,
          params.category
        );

  // Filter by sentiment first if provided
  let candidates = params.sentiment
    ? allCategory.filter((p) => p.sentiment === params.sentiment)
    : allCategory;
  if (candidates.length === 0) candidates = allCategory;

  // Prefer tag-matched phrases in priority order (e.g. exact category/zone/room tag before broader discipline tag)
  let tagMatched: PhraseRecord[] = [];
  if (params.preferredTags && params.preferredTags.length > 0) {
    const parsedTagsCache = new Map<number, Set<string>>();
    const getTagSet = (p: PhraseRecord): Set<string> => {
      let s = parsedTagsCache.get(p.id);
      if (!s) {
        try {
          const arr = JSON.parse(p.tags || '[]');
          s = new Set(Array.isArray(arr) ? arr.map((x) => String(x).toLowerCase()) : []);
        } catch {
          s = new Set();
        }
        parsedTagsCache.set(p.id, s);
      }
      return s;
    };
    for (const wantedRaw of params.preferredTags) {
      const wantedParts = wantedRaw
        .split('&')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (wantedParts.length === 0) continue;
      const tier = candidates.filter((p) => {
        const set = getTagSet(p);
        return wantedParts.every((part) => set.has(part));
      });
      if (tier.length > 0) {
        tagMatched = tier;
        break;
      }
    }
  }

  // Prefer planet-matching phrases if available, keeping others as secondary
  const baseForPlanet = tagMatched.length > 0 ? tagMatched : candidates;
  const planetMatched = params.planet
    ? baseForPlanet.filter((p) => p.planet && p.planet.toLowerCase() === params.planet!.toLowerCase())
    : [];
  const primaryPool = planetMatched.length > 0 ? planetMatched : baseForPlanet;

  const isEligibleCooldown = async (p: PhraseRecord): Promise<boolean> => {
    const lastUsed = params.brandGroupId
      ? await db.get<{ used_at: string }>(
          `SELECT used_at FROM phrase_history
           WHERE phrase_id = ? AND brand_group_id = ?
           ORDER BY used_at DESC LIMIT 1`,
          p.id,
          params.brandGroupId
        )
      : await db.get<{ used_at: string }>(
          `SELECT used_at FROM phrase_history
           WHERE phrase_id = ? AND brand_group_id IS NULL
           ORDER BY used_at DESC LIMIT 1`,
          p.id
        );
    if (!lastUsed) return true;
    const cooldownDays = params.cooldownOverrideDays ?? p.cooldown_days;
    const refMs = new Date(`${params.referenceDateStr}T00:00:00Z`).getTime();
    const usedMs = new Date(lastUsed.used_at.replace(' ', 'T') + (lastUsed.used_at.includes('Z') ? '' : 'Z')).getTime();
    const diffDays = (refMs - usedMs) / (1000 * 3600 * 24);
    return diffDays >= cooldownDays || diffDays < 0;
  };

  let blockedCooldownCount = 0;
  const checkPool = async (pool: PhraseRecord[]): Promise<PhraseRecord[]> => {
    const ranked = deterministicRank(pool, `${params.seedHex}_${params.category}`);
    const out: PhraseRecord[] = [];
    for (const p of ranked) {
      const h = hashNormalizedText(p.text);
      if (params.alreadyChosenHashes.has(h)) continue;
      const ok = await isEligibleCooldown(p);
      if (!ok) {
        blockedCooldownCount++;
        continue;
      }
      out.push(p);
    }
    return out;
  };

  let eligible = await checkPool(primaryPool);
  let status: UniquenessCheckResult['status'] = 'selected_fresh';

  if (eligible.length === 0 && (planetMatched.length > 0 || tagMatched.length > 0)) {
    eligible = await checkPool(candidates);
    if (eligible.length > 0) status = 'selected_relaxed_planet';
  }

  if (eligible.length === 0) {
    return {
      phrase: null,
      status: 'exhausted_inventory',
      similarityWarning: `Insufficient phrase inventory: all ${allCategory.length} phrases in (${params.language}/${params.category}) are inside cooldown windows or already claimed.`,
      blockedCooldownCount,
      totalCandidates: allCategory.length,
    };
  }

  const chosen = eligible[0];
  let similarityWarning: string | null = null;
  const warnThreshold = params.similarityWarnThreshold ?? 0.45;
  if (params.recentScriptNgrams && params.recentScriptNgrams.size > 0) {
    const sim = jaccardSimilarity(computeNgramSet(chosen.text, 3), params.recentScriptNgrams);
    if (sim > warnThreshold) {
      similarityWarning = `Moderate 3-gram overlap (${(sim * 100).toFixed(0)}%) detected against recent script history.`;
    }
  }

  return {
    phrase: chosen,
    status,
    similarityWarning,
    blockedCooldownCount,
    totalCandidates: allCategory.length,
  };
}

/**
 * Transaction-safe immediate-locked phrase claimer so concurrent workers cannot
 * claim the same cooldown-eligible phrase in parallel.
 */
export async function claimUniquePhraseAtomic(
  db: AppDb,
  params: {
    language: 'hi' | 'en';
    category: string;
    sentiment?: 'positive' | 'neutral' | 'cautious';
    planet?: string | null;
    seedHex: string;
    referenceDateStr: string;
    alreadyChosenHashes?: Set<string>;
    platform?: string;
    contentId?: number | null;
    usedAtIso?: string;
    cooldownOverrideDays?: number;
    brandCategoryId?: number | null;
    brandGroupId?: number | null;
    preferredTags?: string[];
  }
): Promise<UniquenessCheckResult> {
  return db.transaction(async (tx) => {
    const res = await selectUniquePhrase(tx, {
      ...params,
      alreadyChosenHashes: params.alreadyChosenHashes || new Set<string>(),
    });
    if (res.phrase) {
      await tx.run(
        `INSERT INTO phrase_history (phrase_id, phrase_hash, content_id, platform, used_at, brand_group_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        res.phrase.id,
        hashNormalizedText(res.phrase.text),
        params.contentId ?? null,
        params.platform || 'script',
        params.usedAtIso || `${params.referenceDateStr}T05:00:00.000Z`,
        params.brandGroupId ?? null
      );
    }
    return res;
  });
}

export async function checkPredictionDuplicateFingerprint(
  db: AppDb,
  scriptText: string,
  excludeContentId?: number
): Promise<boolean> {
  const fp = hashNormalizedText(scriptText);
  const query = excludeContentId != null
    ? `SELECT id FROM prediction_history WHERE prediction_fingerprint = ? AND content_id != ? LIMIT 1`
    : `SELECT id FROM prediction_history WHERE prediction_fingerprint = ? LIMIT 1`;
  const existing = excludeContentId != null
    ? await db.get<{ id: number }>(query, fp, excludeContentId)
    : await db.get<{ id: number }>(query, fp);
  return Boolean(existing);
}

/**
 * Atomically records phrase usage and prediction/hook/CTA/remedy fingerprints inside a DB transaction.
 */
export async function recordUniquenessHistory(
  db: AppDb,
  params: {
    contentId: number;
    phraseIds: number[];
    scriptText: string;
    hookText: string;
    ctaText: string;
    remedyText: string;
    templateId: string;
    platform?: string;
    usedAtIso?: string;
    brandGroupId?: number | null;
  }
): Promise<void> {
  const usedAt = params.usedAtIso || new Date().toISOString();
  await db.transaction(async (tx) => {
    for (const pid of params.phraseIds) {
      const row = await tx.get<{ text: string }>(`SELECT text FROM phrases WHERE id = ?`, pid);
      if (row) {
        await tx.run(
          `INSERT INTO phrase_history (phrase_id, phrase_hash, content_id, platform, used_at, brand_group_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          pid,
          hashNormalizedText(row.text),
          params.contentId,
          params.platform || 'script',
          usedAt,
          params.brandGroupId ?? null
        );
      }
    }
    await tx.run(
      `INSERT INTO prediction_history (
        prediction_fingerprint, hook_fingerprint, cta_fingerprint, remedy_fingerprint, template_id, content_id, used_at, brand_group_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      hashNormalizedText(params.scriptText),
      hashNormalizedText(params.hookText),
      hashNormalizedText(params.ctaText),
      hashNormalizedText(params.remedyText),
      params.templateId,
      params.contentId,
      usedAt,
      params.brandGroupId ?? null
    );
  });
}

export async function getUniquenessReport(db: AppDb) {
  const totalPhrases = ((await db.get<{ c: number }>('SELECT COUNT(*) as c FROM phrases WHERE is_active = 1'))?.c ?? 0);
  const totalHistory = ((await db.get<{ c: number }>('SELECT COUNT(*) as c FROM phrase_history'))?.c ?? 0);

  // Check exact duplicate script hashes in daily_content
  const duplicateScripts = await db.all<{ content_hash: string; count: number }>(
    `SELECT content_hash, COUNT(*) as count
     FROM daily_content
     GROUP BY content_hash
     HAVING COUNT(*) > 1`
  );

  // Cooldown status per phrase
  const phrases = await db.all<{
    id: number;
    phrase_key: string;
    language: string;
    category: string;
    sentiment: string;
    cooldown_days: number;
    last_used_at: string | null;
    usage_count: number;
  }>(
    `SELECT p.id, p.phrase_key, p.language, p.category, p.sentiment, p.cooldown_days,
            MAX(ph.used_at) as last_used_at, COUNT(ph.id) as usage_count
     FROM phrases p
     LEFT JOIN phrase_history ph ON ph.phrase_id = p.id
     WHERE p.is_active = 1
     GROUP BY p.id
     ORDER BY usage_count DESC, p.id ASC`
  );

  const nowMs = Date.now();
  const inCooldown = phrases.filter((p) => {
    if (!p.last_used_at) return false;
    const usedMs = new Date(p.last_used_at.replace(' ', 'T') + (p.last_used_at.includes('Z') ? '' : 'Z')).getTime();
    return (nowMs - usedMs) / (1000 * 3600 * 24) < p.cooldown_days;
  });

  const templateUsage = await db.all<{ template_id: string; count: number }>(
    `SELECT template_id, COUNT(*) as count
     FROM prediction_history
     GROUP BY template_id
     ORDER BY count DESC`
  );

  return {
    totalPhrases,
    availablePhrases: totalPhrases - inCooldown.length,
    inCooldownCount: inCooldown.length,
    totalHistoryRecords: totalHistory,
    exactDuplicateContentHashes: duplicateScripts.length,
    templateDistribution: templateUsage,
    disclaimer:
      'Uniqueness verification uses SHA-256 normalized text hashes, cooldown windows, and 3-gram similarity checks. Finite phrase banks cannot mathematically guarantee zero semantic overlap indefinitely.',
    cooldownDetails: phrases.slice(0, 50),
  };
}

export interface ThreeRashiHookContext {
  date: string;
  language: 'hi' | 'en';
  signsLabel: string;
  topSignLabel: string;
  varaLabel: string;
  nakshatraLabel: string;
  tithiLabel: string;
  chandraRashiLabel: string;
  batchIndex?: number;
  seedHex: string;
  claim?: boolean;
  preferredPhraseId?: number | null;
  excludePhraseIds?: Set<number>;
  contentId?: number | null;
  brandCategoryId?: number | null;
  brandGroupId?: number | null;
}

export interface ThreeRashiHookCandidate {
  id: number;
  phraseKey: string;
  renderedText: string;
  inCooldown: boolean;
}

export function renderThreeRashiHookTemplate(templateText: string, ctx: {
  signsLabel: string;
  topSignLabel: string;
  varaLabel: string;
  nakshatraLabel: string;
  tithiLabel: string;
  chandraRashiLabel: string;
  batchNumber: number;
}): string {
  return templateText
    .replace(/\{SIGNS\}/g, ctx.signsLabel)
    .replace(/\{TOP_SIGN\}/g, ctx.topSignLabel)
    .replace(/\{VARA\}/g, ctx.varaLabel)
    .replace(/\{NAKSHATRA\}/g, ctx.nakshatraLabel)
    .replace(/\{TITHI\}/g, ctx.tithiLabel)
    .replace(/\{CHANDRA_RASHI\}/g, ctx.chandraRashiLabel)
    .replace(/\{BATCH_NUM\}/g, String(ctx.batchNumber))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Picks (and optionally atomically claims) a unique short 3-Rashi hook from `reel_hook_3rashi`.
 * Blocks same-day and cooldown-window duplicates using phrase_history + prediction_history.hook_fingerprint,
 * isolated per brandGroupId so brands never collide or mix pools.
 */
export async function pickUniqueThreeRashiHook(
  db: AppDb,
  params: ThreeRashiHookContext
): Promise<{
  phraseId: number | null;
  phraseKey: string;
  hookText: string;
  hookFingerprint: string;
  candidates: ThreeRashiHookCandidate[];
  freshCount: number;
  totalPool: number;
}> {
  const executeSelect = async (execDb: AppDb) => {
    const pool = params.brandGroupId
      ? await execDb.all<PhraseRecord>(
          `SELECT * FROM phrases
           WHERE is_active = 1 AND language = ? AND category = 'reel_hook_3rashi' AND brand_group_id = ?
           ORDER BY id ASC`,
          params.language,
          params.brandGroupId
        )
      : params.brandCategoryId
        ? await execDb.all<PhraseRecord>(
            `SELECT * FROM phrases
             WHERE is_active = 1 AND language = ? AND category = 'reel_hook_3rashi' AND brand_category_id = ?
             ORDER BY id ASC`,
            params.language,
            params.brandCategoryId
          )
        : await execDb.all<PhraseRecord>(
            `SELECT * FROM phrases
             WHERE is_active = 1 AND language = ? AND category = 'reel_hook_3rashi' AND brand_group_id IS NULL
             ORDER BY id ASC`,
            params.language
          );

    const refEndOfDayMs = new Date(`${params.date}T23:59:59Z`).getTime();
    const recentHookRows = params.brandGroupId
      ? await execDb.all<{ hook_fingerprint: string }>(
          `SELECT hook_fingerprint FROM prediction_history
           WHERE brand_group_id = ?
           ORDER BY id DESC LIMIT 500`,
          params.brandGroupId
        )
      : await execDb.all<{ hook_fingerprint: string }>(
          `SELECT hook_fingerprint FROM prediction_history
           WHERE brand_group_id IS NULL
           ORDER BY id DESC LIMIT 500`
        );
    const recentHookFps = new Set(recentHookRows.map((r) => r.hook_fingerprint));

    const isInCooldown = async (p: PhraseRecord): Promise<boolean> => {
      const lastUsed = params.brandGroupId
        ? await execDb.get<{ used_at: string }>(
            `SELECT used_at FROM phrase_history
             WHERE phrase_id = ? AND brand_group_id = ?
             ORDER BY used_at DESC LIMIT 1`,
            p.id,
            params.brandGroupId
          )
        : await execDb.get<{ used_at: string }>(
            `SELECT used_at FROM phrase_history
             WHERE phrase_id = ? AND brand_group_id IS NULL
             ORDER BY used_at DESC LIMIT 1`,
            p.id
          );
      if (!lastUsed) return false;
      const usedMs = new Date(
        lastUsed.used_at.includes('T')
          ? lastUsed.used_at.endsWith('Z')
            ? lastUsed.used_at
            : `${lastUsed.used_at}Z`
          : `${lastUsed.used_at.replace(' ', 'T')}Z`
      ).getTime();
      if (Number.isNaN(usedMs)) return false;
      const daysBetween = Math.abs(refEndOfDayMs - usedMs) / (1000 * 3600 * 24);
      const sameCalendarDay = lastUsed.used_at.slice(0, 10) === params.date;
      return sameCalendarDay || daysBetween < p.cooldown_days;
    };

    const renderForPhrase = (p: PhraseRecord) =>
      renderThreeRashiHookTemplate(p.text, {
        signsLabel: params.signsLabel,
        topSignLabel: params.topSignLabel,
        varaLabel: params.varaLabel,
        nakshatraLabel: params.nakshatraLabel,
        tithiLabel: params.tithiLabel,
        chandraRashiLabel: params.chandraRashiLabel,
        batchNumber: Math.max(1, (params.batchIndex ?? 0) + 1),
      });

    const ranked = deterministicRank(pool, `${params.seedHex}_reel3_hook_${params.language}_${params.batchIndex ?? 0}`);
    const seenRenderedHashes = new Set<string>();
    const candidates: ThreeRashiHookCandidate[] = [];
    for (const p of ranked) {
      const renderedText = renderForPhrase(p);
      const fp = hashNormalizedText(renderedText);
      if (seenRenderedHashes.has(fp)) continue;
      seenRenderedHashes.add(fp);
      candidates.push({
        id: p.id,
        phraseKey: p.phrase_key,
        renderedText,
        inCooldown: await isInCooldown(p),
      });
    }

    const fresh = candidates.filter((c) => {
      if (params.excludePhraseIds?.has(c.id)) return false;
      if (c.inCooldown) return false;
      const fp = hashNormalizedText(c.renderedText);
      return !recentHookFps.has(fp);
    });

    let chosen: ThreeRashiHookCandidate | undefined;
    if (params.preferredPhraseId) {
      chosen = candidates.find((c) => c.id === params.preferredPhraseId);
    }
    if (!chosen) {
      chosen = fresh[0] || candidates.find((c) => !params.excludePhraseIds?.has(c.id)) || candidates[0];
    }

    if (!chosen) {
      const fallbackText =
        params.language === 'hi'
          ? `${params.signsLabel} — आज ${params.varaLabel} और ${params.nakshatraLabel} का विशेष राशिफल!`
          : `${params.signsLabel} — Special ${params.varaLabel} forecast under ${params.nakshatraLabel}!`;
      return {
        phraseId: null,
        phraseKey: 'FALLBACK_REEL3_HOOK',
        hookText: fallbackText,
        hookFingerprint: hashNormalizedText(fallbackText),
        candidates: [],
        freshCount: 0,
        totalPool: pool.length,
      };
    }

    const hookFingerprint = hashNormalizedText(chosen.renderedText);
    if (params.claim) {
      const usedAtIso = `${params.date}T0${Math.min(9, 5 + (params.batchIndex ?? 0))}:00:00.000Z`;
      await execDb.run(
        `INSERT INTO phrase_history (phrase_id, phrase_hash, content_id, platform, used_at, brand_group_id)
         VALUES (?, ?, ?, 'video_3rashi', ?, ?)`,
        chosen.id,
        hashNormalizedText(pool.find((r) => r.id === chosen!.id)?.text || chosen.renderedText),
        params.contentId ?? null,
        usedAtIso,
        params.brandGroupId ?? null
      );
      await execDb.run(
        `INSERT INTO prediction_history (
           prediction_fingerprint, hook_fingerprint, cta_fingerprint, remedy_fingerprint, template_id, content_id, used_at, brand_group_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        hashNormalizedText(`${params.date}_${params.signsLabel}_${chosen.renderedText}`),
        hookFingerprint,
        hashNormalizedText(params.brandGroupId ? `brand_${params.brandGroupId}_cta` : 'dashamarg_cta'),
        hashNormalizedText(params.signsLabel),
        chosen.phraseKey,
        params.contentId ?? null,
        usedAtIso,
        params.brandGroupId ?? null
      );
    }

    return {
      phraseId: chosen.id,
      phraseKey: chosen.phraseKey,
      hookText: chosen.renderedText,
      hookFingerprint,
      candidates,
      freshCount: fresh.length,
      totalPool: pool.length,
    };
  };

  if (params.claim) {
    return db.transaction((tx) => executeSelect(tx));
  }
  return executeSelect(db);
}

