import type { AppDb } from '../db/app_db';
import { getAppDb } from '../db/database';
import { ensurePalmistryBrandAndBaseDesigns, seedBrandExpansionPacks } from '../db/brandExpansionSeed';
import { buildBrandHashtags, resolveBrandIdentity, type BrandIdentity } from '../../shared/brandIsolation';
import type { PalmDiagramRenderSpec } from '../../shared/palmDiagramSvg';
import type { VideoSlideSpec } from '../engines/video_engine';
import { appendFullDisclaimer } from '../../shared/legalDisclaimer';
import { hashNormalizedText } from '../engines/uniqueness_engine';

export interface PalmistryDbRow {
  id: number;
  entry_key: string;
  brand_group_id: number;
  language: 'en' | 'hi';
  pillar: 'lines' | 'mounts' | 'marks' | 'digits' | 'shapes_nails' | 'dual_combos';
  category: string;
  sub_topic: string;
  title: string;
  palm_feature_key: string;
  target_mount_key: string | null;
  mark_key: string | null;
  hand_side: 'right' | 'left' | 'dual';
  zoom_mode: 'full' | 'closeup';
  where_to_look: string;
  meaning: string;
  variation_note: string;
  dominant_check: string;
  takeaway: string;
  caution: string;
  short_caption: string;
  hashtags: string;
  cooldown_days: number;
  last_used_at: string | null;
}

export interface PalmistrySlidePlan {
  slideNumber: number;
  badge: string;
  heading: string;
  body: string;
  spokenText: string;
  highlightBox?: { label: string; value: string };
  palmDiagram: PalmDiagramRenderSpec;
}

export interface PalmistryContentPackage {
  entry: PalmistryDbRow;
  language: 'en' | 'hi';
  hookText: string;
  title: string;
  caption: string;
  hashtags: string;
  videoSlides: PalmistrySlidePlan[];
  carouselSlides: PalmistrySlidePlan[];
  singleImageSlide: PalmistrySlidePlan;
}

async function ensurePalmistrySeeded(
  brandGroupId?: number | null,
  callerDb?: AppDb | null
): Promise<{ db: AppDb; brandId: number }> {
  const db = callerDb || getAppDb();
  const resolvedId = brandGroupId && brandGroupId > 0 ? brandGroupId : await ensurePalmistryBrandAndBaseDesigns(db);
  const countRow = await db.get<{ c: number }>(
    `SELECT COUNT(*) AS c FROM palmistry_entries WHERE brand_group_id = ? AND is_active = 1`,
    [resolvedId]
  );
  if ((countRow?.c ?? 0) === 0) {
    await seedBrandExpansionPacks(db, { brandGroupId: resolvedId });
  }
  return { db, brandId: resolvedId };
}

export async function selectPalmistryEntry(params: {
  db?: AppDb | null;
  brandGroupId?: number | null;
  language: 'en' | 'hi';
  signOrNumber?: string | null;
  markUsed?: boolean;
}): Promise<PalmistryDbRow> {
  const { db, brandId } = await ensurePalmistrySeeded(params.brandGroupId, params.db);
  const rawHint = (params.signOrNumber || '').trim().toLowerCase();

  let row: PalmistryDbRow | undefined;

  // Match explicit pillar or feature hint (e.g., 'palm-trishul', 'palm-lines', 'lines', 'life_line', 'mounts')
  if (rawHint && rawHint !== 'auto' && rawHint !== 'palm-auto') {
    const clean = rawHint.replace(/^palm-/, '');
    if (['lines', 'mounts', 'marks', 'digits', 'shapes_nails', 'dual_combos'].includes(clean)) {
      row = await db.get<PalmistryDbRow>(
        `SELECT * FROM palmistry_entries
         WHERE brand_group_id = ? AND language = ? AND pillar = ? AND is_active = 1
         ORDER BY COALESCE(last_used_at, '1970-01-01') ASC, id ASC LIMIT 1`,
        [brandId, params.language, clean]
      );
    } else {
      row = await db.get<PalmistryDbRow>(
        `SELECT * FROM palmistry_entries
         WHERE brand_group_id = ? AND language = ? AND is_active = 1
           AND (palm_feature_key = ? OR mark_key = ? OR target_mount_key = ? OR LOWER(entry_key) LIKE ?)
         ORDER BY COALESCE(last_used_at, '1970-01-01') ASC, id ASC LIMIT 1`,
        [brandId, params.language, clean, clean, clean, `%${clean}%`]
      );
    }
  }

  if (!row) {
    row = await db.get<PalmistryDbRow>(
      `SELECT * FROM palmistry_entries
       WHERE brand_group_id = ? AND language = ? AND is_active = 1
       ORDER BY COALESCE(last_used_at, '1970-01-01') ASC, RANDOM() LIMIT 1`,
      [brandId, params.language]
    );
  }

  if (!row) {
    throw new Error(`No active Palmistry entries found for brand ${brandId} (${params.language}).`);
  }

  if (params.markUsed !== false) {
    await db.run(`UPDATE palmistry_entries SET last_used_at = datetime('now') WHERE id = ?`, [row.id]);
  }
  return row;
}

export async function selectPalmistryHook(params: {
  db?: AppDb | null;
  brandGroupId?: number | null;
  language: 'en' | 'hi';
  pillar: string;
  featureKey: string;
  claimHook?: boolean;
}): Promise<string> {
  const { db, brandId } = await ensurePalmistrySeeded(params.brandGroupId, params.db);
  const compoundTag = `${params.pillar}&${params.featureKey}`;

  const pickHook = async (tagFilter: string | null): Promise<{ id: number; text: string } | undefined> => {
    const baseSql = tagFilter
      ? `SELECT p.id, p.text
         FROM phrases p
         LEFT JOIN (
           SELECT phrase_id, MAX(used_at) AS last_used_at
           FROM phrase_history
           WHERE brand_group_id = ?
           GROUP BY phrase_id
         ) h ON h.phrase_id = p.id
         WHERE p.brand_group_id = ? AND p.language = ? AND p.category = 'opening_hook' AND p.is_active = 1
           AND CAST(p.tags AS TEXT) LIKE ?
         ORDER BY
           CASE WHEN h.last_used_at IS NULL OR (julianday('now') - julianday(h.last_used_at)) >= p.cooldown_days THEN 0 ELSE 1 END ASC,
           COALESCE(h.last_used_at, '1970-01-01') ASC,
           RANDOM()
         LIMIT 1`
      : `SELECT p.id, p.text
         FROM phrases p
         LEFT JOIN (
           SELECT phrase_id, MAX(used_at) AS last_used_at
           FROM phrase_history
           WHERE brand_group_id = ?
           GROUP BY phrase_id
         ) h ON h.phrase_id = p.id
         WHERE p.brand_group_id = ? AND p.language = ? AND p.category = 'opening_hook' AND p.is_active = 1
         ORDER BY
           CASE WHEN h.last_used_at IS NULL OR (julianday('now') - julianday(h.last_used_at)) >= p.cooldown_days THEN 0 ELSE 1 END ASC,
           COALESCE(h.last_used_at, '1970-01-01') ASC,
           RANDOM()
         LIMIT 1`;
    return tagFilter
      ? db.get<{ id: number; text: string }>(baseSql, [brandId, brandId, params.language, `%${tagFilter}%`])
      : db.get<{ id: number; text: string }>(baseSql, [brandId, brandId, params.language]);
  };

  const hook = (await pickHook(compoundTag)) || (await pickHook(params.pillar)) || (await pickHook(null));

  const text =
    hook?.text ||
    (params.language === 'hi'
      ? `अपनी हथेली खोलें और ध्यान से देखिए यह मुख्य सामुद्रिक संकेत।`
      : `Open your palm and look closely at this classic Samudrika clue.`);

  if (hook?.id && params.claimHook) {
    await db.run(
      `INSERT INTO phrase_history (phrase_id, phrase_hash, content_id, platform, used_at, brand_group_id)
       VALUES (?, ?, NULL, 'palmistry', datetime('now'), ?)`,
      [hook.id, hashNormalizedText(text), brandId]
    );
  }
  return text;
}

export async function buildPalmistryContentPackage(params: {
  db?: AppDb | null;
  brandGroupId?: number | null;
  language: 'en' | 'hi';
  signOrNumber?: string | null;
  brandIdentity?: BrandIdentity;
  claimHook?: boolean;
  markEntryUsed?: boolean;
}): Promise<PalmistryContentPackage> {
  const isHi = params.language === 'hi';
  const entry = await selectPalmistryEntry({
    db: params.db,
    brandGroupId: params.brandGroupId,
    language: params.language,
    signOrNumber: params.signOrNumber,
    markUsed: params.markEntryUsed !== false,
  });

  const identity =
    params.brandIdentity ||
    resolveBrandIdentity({
      name: 'Palmistry & Hand Secrets',
      brandWordmark: 'Hand Secrets',
      handleLabel: '@handsecrets',
      websiteLabel: 'handsecrets.com',
      hashtagBase: '#HandSecrets',
    });

  const hookText = await selectPalmistryHook({
    db: params.db,
    brandGroupId: entry.brand_group_id,
    language: params.language,
    pillar: entry.pillar,
    featureKey: entry.palm_feature_key,
    claimHook: params.claimHook,
  });

  const baseHandSide: 'right' | 'left' = entry.hand_side === 'left' ? 'left' : 'right';

  const overviewDiagram: PalmDiagramRenderSpec = {
    palmFeatureKey: entry.palm_feature_key,
    targetMountKey: entry.target_mount_key,
    markKey: entry.mark_key,
    handSide: baseHandSide,
    zoomMode: 'full',
    isHindi: isHi,
    viewMode: 'overview',
  };

  const closeupDiagram: PalmDiagramRenderSpec = {
    palmFeatureKey: entry.palm_feature_key,
    targetMountKey: entry.target_mount_key,
    markKey: entry.mark_key,
    handSide: baseHandSide,
    zoomMode: 'closeup',
    isHindi: isHi,
    viewMode: 'closeup',
  };

  const dualDiagram: PalmDiagramRenderSpec = {
    palmFeatureKey: entry.palm_feature_key,
    targetMountKey: entry.target_mount_key,
    markKey: entry.mark_key,
    handSide: 'dual',
    zoomMode: 'full',
    isHindi: isHi,
    viewMode: 'dual',
  };

  const handLabel = isHi
    ? baseHandSide === 'left'
      ? 'बायाँ हाथ'
      : 'दायाँ हाथ'
    : baseHandSide === 'left'
      ? 'Left Hand'
      : 'Right Hand';

  // 4-Slide High-Retention Video Script (Hook -> Closeup Spot -> Meaning -> Dual Check & Spoken Disclaimer)
  const videoSlides: PalmistrySlidePlan[] = [
    {
      slideNumber: 1,
      badge: isHi ? `${entry.category} · ${handLabel}` : `${entry.category} · ${handLabel}`,
      heading: entry.title,
      body: hookText,
      spokenText: `${hookText} ${entry.title}।`,
      highlightBox: {
        label: isHi ? 'मुख्य विषय' : 'FOCUS AREA',
        value: entry.sub_topic,
      },
      palmDiagram: overviewDiagram,
    },
    {
      slideNumber: 2,
      badge: isHi ? 'सटीक स्थान' : 'WHERE TO LOOK',
      heading: isHi ? 'हथेली पर ठीक यहाँ देखें' : 'Spot This Exact Point',
      body: entry.where_to_look,
      spokenText: isHi
        ? `हथेली पर कहाँ देखें: ${entry.where_to_look}। ${entry.variation_note}`
        : `Where to look: ${entry.where_to_look}. ${entry.variation_note}`,
      highlightBox: {
        label: isHi ? 'पहचान सूत्र' : 'KEY CLUE',
        value: entry.variation_note,
      },
      palmDiagram: closeupDiagram,
    },
    {
      slideNumber: 3,
      badge: isHi ? 'सामुद्रिक अर्थ' : 'CORE MEANING',
      heading: isHi ? 'इसका वास्तविक अर्थ' : 'What It Reveals',
      body: entry.meaning,
      spokenText: isHi
        ? `इसका अर्थ: ${entry.meaning} मुख्य सीख: ${entry.takeaway}`
        : `Core meaning: ${entry.meaning}. Key takeaway: ${entry.takeaway}`,
      highlightBox: {
        label: isHi ? 'मुख्य सीख' : 'TAKEAWAY',
        value: entry.takeaway,
      },
      palmDiagram: overviewDiagram,
    },
    {
      slideNumber: 4,
      badge: isHi ? 'बायाँ व दायाँ तुलना' : 'BOTH HANDS CHECK',
      heading: isHi ? 'दोनों हाथों से मिलाएँ' : 'Compare Left & Right',
      body: entry.dominant_check,
      spokenText: isHi
        ? `अब दोनों हाथ मिलाकर देखें। ${entry.dominant_check} ${entry.caution} ऐसे ही स्पष्ट हस्तरेखा ज्ञान के लिए ${identity.handleLabel} को फॉलो करें।`
        : `Now compare both hands. ${entry.dominant_check} ${entry.caution} Save this guide and follow ${identity.handleLabel} for daily hand secrets.`,
      highlightBox: {
        label: isHi ? 'ध्यान दें' : 'TRADITIONAL NOTE',
        value: entry.caution,
      },
      palmDiagram: dualDiagram,
    },
  ];

  // 6-Slide Carousel (unique text on every slide — zero Slide 1/3 duplication!)
  const carouselSlides: PalmistrySlidePlan[] = [
    {
      slideNumber: 1,
      badge: isHi ? `हस्तरेखा · ${handLabel}` : `SAMUDRIKA · ${handLabel}`,
      heading: entry.title,
      body: isHi
        ? 'हथेली पर सटीक स्थान, सूक्ष्म अंतर और दोनों हाथों का मिलान आगे देखें।'
        : 'Swipe for exact zone zoom, subtle shifts, and dominant-hand check.',
      spokenText: hookText,
      palmDiagram: overviewDiagram,
    },
    {
      slideNumber: 2,
      badge: isHi ? 'सटीक स्थान' : 'EXACT LOCATION',
      heading: isHi ? 'कहाँ और कैसे पहचानें' : 'Where To Spot It',
      body: entry.where_to_look,
      spokenText: entry.where_to_look,
      highlightBox: {
        label: isHi ? 'केंद्र स्थान' : 'TARGET ZONE',
        value: `${entry.sub_topic} · ${handLabel}`,
      },
      palmDiagram: closeupDiagram,
    },
    {
      slideNumber: 3,
      badge: isHi ? 'पारंपरिक अर्थ' : 'CLASSIC MEANING',
      heading: isHi ? 'सामुद्रिक शास्त्र संकेत' : 'What Tradition Teaches',
      body: entry.meaning,
      spokenText: entry.meaning,
      highlightBox: {
        label: isHi ? 'सामुद्रिक सूत्र' : 'KEY TAKEAWAY',
        value: entry.takeaway,
      },
      palmDiagram: overviewDiagram,
    },
    {
      slideNumber: 4,
      badge: isHi ? 'रेखा व आकार अंतर' : 'SUBTLE VARIATIONS',
      heading: isHi ? 'अंतर पहचानने का सूत्र' : 'Reading Subtle Shifts',
      body: entry.variation_note,
      spokenText: entry.variation_note,
      highlightBox: {
        label: isHi ? 'परख का नियम' : 'WHAT TO CHECK',
        value: isHi
          ? 'स्पष्ट निरंतर बनावट और उभार की गहराई को साथ में परखें।'
          : 'Check line clarity, unbroken flow, and surrounding mount fullness together.',
      },
      palmDiagram: closeupDiagram,
    },
    {
      slideNumber: 5,
      badge: isHi ? 'दोनों हाथों का मिलान' : 'LEFT VS RIGHT',
      heading: isHi ? 'बाएँ बनाम दाएँ हाथ की जाँच' : 'Dominant Hand Check',
      body: entry.dominant_check,
      spokenText: entry.dominant_check,
      highlightBox: {
        label: isHi ? 'तुलना नियम' : 'HAND COMPARISON',
        value: isHi
          ? 'बायाँ हाथ जन्मजात प्रवृत्ति और दायाँ वर्तमान कर्म-फल दर्शाता है।'
          : 'Compare active vs passive hand: habits shift active lines over time.',
      },
      palmDiagram: dualDiagram,
    },
    {
      slideNumber: 6,
      badge: isHi ? 'सहेजें और साझा करें' : 'SAVE & FOLLOW',
      heading: isHi ? 'सावधानी एवं मार्गदर्शन' : 'Save This Palm Guide',
      body: entry.caution,
      spokenText: entry.caution,
      highlightBox: {
        label: identity.handleLabel,
        value: isHi ? 'रोज़ नया हस्तरेखा रहस्य' : 'Daily Calibrated Hand Secrets',
      },
      palmDiagram: overviewDiagram,
    },
  ];

  const cleanWhere = /[.।!?]$/.test(entry.where_to_look.trim())
    ? entry.where_to_look.trim()
    : `${entry.where_to_look.trim()}${isHi ? '।' : '.'}`;

  const singleImageSlide: PalmistrySlidePlan = {
    slideNumber: 1,
    badge: isHi ? `${entry.sub_topic} · ${handLabel}` : `${entry.sub_topic} · ${handLabel}`,
    heading: entry.title,
    body: `${cleanWhere}\n\n${entry.meaning}`,
    spokenText: entry.meaning,
    highlightBox: {
      label: isHi ? 'मुख्य सीख' : 'KEY TAKEAWAY',
      value: entry.takeaway,
    },
    palmDiagram: entry.zoom_mode === 'closeup' ? closeupDiagram : overviewDiagram,
  };

  const baseTags = entry.hashtags.split(/\s+/).filter(Boolean);
  const hashtags = buildBrandHashtags(baseTags, identity);
  const captionBody = appendFullDisclaimer(
    `${hookText}\n\n${entry.title}\n${entry.meaning}\n\n${entry.takeaway}\n\n${entry.caution}`
  );
  const caption = `${captionBody}\n\n${hashtags}`;

  return {
    entry,
    language: params.language,
    hookText,
    title: entry.title,
    caption,
    hashtags,
    videoSlides,
    carouselSlides,
    singleImageSlide,
  };
}

/**
 * Adapter returning VideoSlideSpec[] compatible with Brand Test Lab, auto_pipeline_service,
 * and video_engine. Every slide carries broadcastMeta.palmDiagram so the exact hand point
 * being narrated is highlighted cleanly on screen.
 */
export async function buildPalmistryVideoSlides(
  db: AppDb | null | undefined,
  params: {
    brandGroupId?: number | null;
    identity: BrandIdentity;
    date: string;
    locationName: string;
    language: 'hi' | 'en';
    signOrNumber?: string;
    claimHook?: boolean;
  }
) {
  const isHi = params.language === 'hi';
  const pkg = await buildPalmistryContentPackage({
    db,
    brandGroupId: params.brandGroupId,
    language: params.language,
    signOrNumber: params.signOrNumber,
    brandIdentity: params.identity,
    claimHook: params.claimHook,
    markEntryUsed: Boolean(params.claimHook),
  });
  const e = pkg.entry;

  const stages: VideoSlideSpec['stage'][] = ['opening', 'main', 'info', 'closing'];

  const slides: VideoSlideSpec[] = pkg.videoSlides.map((s, idx) => {
    const handLabel = isHi
      ? s.palmDiagram.handSide === 'dual'
        ? 'दोनों हाथ'
        : s.palmDiagram.handSide === 'left'
          ? 'बायाँ हाथ'
          : 'दायाँ हाथ'
      : s.palmDiagram.handSide === 'dual'
        ? 'Both Hands'
        : s.palmDiagram.handSide === 'left'
          ? 'Left Hand'
          : 'Right Hand';
    const zoomLabel = s.palmDiagram.zoomMode === 'closeup' ? (isHi ? 'ज़ूम दृश्य' : 'Closeup') : isHi ? 'पूर्ण हथेली' : 'Full Palm';
    const isLast = idx === pkg.videoSlides.length - 1;

    return {
      kicker: s.badge,
      headline: s.heading,
      bodyText: s.body,
      badgeText: s.badge,
      signOrNumber: e.entry_key,
      stage: stages[idx] || 'main',
      durationSec: s.slideNumber === 1 ? 5 : 6,
      narrationText: s.spokenText,
      closingMessage: isLast ? params.identity.handleLabel : undefined,
      footerLeft: s.highlightBox ? `${s.highlightBox.label}: ${s.highlightBox.value}` : params.identity.websiteLabel,
      footerRight: params.identity.handleLabel,
      broadcastMeta: {
        contentType: 'palmistry' as const,
        slideVariant: 'single' as const,
        palmDiagram: s.palmDiagram,
        dateLabel: params.date,
        weekdayLabel: handLabel,
        titleTop: params.identity.brandWordmark,
        titleMain: isHi ? 'हस्तरेखा एवं रहस्य' : 'Hand Secrets',
        titleAmp: isHi ? 'सामुद्रिक' : 'Palmistry',
        titleTagline: params.identity.ctaTagline || (isHi ? 'हस्तरेखा · स्पष्ट सामुद्रिक ज्ञान' : 'Clear Samudrika Shastra Guidance'),
        panchangHeader: isHi ? 'अध्ययन विवरण' : 'Reading Details',
        panchangRows: [
          { icon: 'star' as const, label: isHi ? 'विषय' : 'Topic', value: e.sub_topic },
          { icon: 'lotus' as const, label: isHi ? 'हाथ' : 'Hand', value: handLabel },
          { icon: 'sunrise' as const, label: isHi ? 'दृश्य' : 'View', value: zoomLabel },
          { icon: 'kalash' as const, label: isHi ? 'स्तंभ' : 'Pillar', value: e.category },
        ],
        emblemKey: `palm-${e.palm_feature_key}`,
        emblemCaption: e.sub_topic,
        featureTitle: s.heading,
        guidanceText: s.body,
        remedyLabel: s.highlightBox?.label || (isHi ? 'मुख्य सीख' : 'Takeaway'),
        remedyText: s.highlightBox?.value || e.takeaway,
        luckyPrimaryLabel: isHi ? 'हाथ' : 'Hand',
        luckyPrimaryValue: handLabel,
        luckySecondaryLabel: isHi ? 'दृष्टि' : 'Focus',
        luckySecondaryValue: zoomLabel,
        ctaTagline: params.identity.ctaTagline || (isHi ? 'रोज़ जानें नया हस्त रहस्य' : 'Daily Hand Secrets'),
        ctaSubscribeText: params.identity.ctaSubscribeLabel || (isHi ? 'फॉलो करें' : 'FOLLOW'),
        ctaSubscribeSub: params.identity.handleLabel || '@handsecrets',
        showSubscribeCta: true,
        brandWordmark: params.identity.brandWordmark,
        brandWebsite: params.identity.websiteLabel,
        brandHandle: params.identity.handleLabel,
      },
    };
  });

  return {
    title: pkg.title,
    slides,
    defaultCaption: pkg.caption,
    defaultHashtags: pkg.hashtags,
    hookInfo: {
      phraseId: null,
      phraseKey: `pm_hook_${e.palm_feature_key}`,
      hookText: pkg.hookText,
      freshCount: 1000,
      totalPool: 1000,
      sourceLabel: `${params.identity.brandWordmark} Opening Hooks`,
    },
  };
}

const DEFAULT_TEMPLATE_DIAGRAM_CYCLE: Array<{
  feature: string;
  mount?: string | null;
  mark?: string | null;
  zoom?: 'full' | 'closeup';
  side?: 'right' | 'left' | 'dual';
}> = [
  { feature: 'life_line', zoom: 'full', side: 'right' },
  { feature: 'jupiter', mount: 'jupiter', zoom: 'closeup', side: 'right' },
  { feature: 'trishul', mount: 'saturn', mark: 'trishul', zoom: 'closeup', side: 'right' },
  { feature: 'dominant_compare', zoom: 'full', side: 'dual' },
  { feature: 'thumb_yava', zoom: 'closeup', side: 'right' },
  { feature: 'nails_all', zoom: 'full', side: 'right' },
];

export function resolveDefaultPalmDiagramForTemplate(
  templateId: string,
  isHindi = false
): PalmDiagramRenderSpec {
  const numMatch = templateId.match(/(\d+)$/);
  const num = numMatch ? parseInt(numMatch[1], 10) : 0;
  const pick = DEFAULT_TEMPLATE_DIAGRAM_CYCLE[Math.abs(num) % DEFAULT_TEMPLATE_DIAGRAM_CYCLE.length];
  return {
    palmFeatureKey: pick.feature,
    targetMountKey: pick.mount || null,
    markKey: pick.mark || null,
    handSide: pick.side || 'right',
    zoomMode: pick.zoom || 'full',
    isHindi,
    viewMode: pick.side === 'dual' ? 'dual' : pick.zoom === 'closeup' ? 'closeup' : 'overview',
  };
}

export async function buildPalmistryCarouselDeckData(
  db: AppDb | null | undefined,
  params: {
    brandGroupId?: number | null;
    brandIdentity?: BrandIdentity | null;
    date: string;
    locationName: string;
    language: 'hi' | 'en' | 'common';
    format: '4:5' | '1:1' | '16:9';
    mediaType: 'image' | 'carousel';
    signOrNumber?: string;
    handleLabel: string;
    claimHook?: boolean;
  }
) {
  const isHi = params.language !== 'en';
  const langKey: 'hi' | 'en' = isHi ? 'hi' : 'en';
  const identity =
    params.brandIdentity ||
    resolveBrandIdentity({
      name: 'Palmistry & Hand Secrets',
      brandWordmark: 'Hand Secrets',
      handleLabel: '@handsecrets',
      websiteLabel: 'handsecrets.com',
      hashtagBase: '#HandSecrets',
    });

  const pkg = await buildPalmistryContentPackage({
    db,
    brandGroupId: params.brandGroupId,
    language: langKey,
    signOrNumber: params.signOrNumber,
    brandIdentity: identity,
    claimHook: params.claimHook,
    markEntryUsed: Boolean(params.claimHook),
  });
  const e = pkg.entry;
  const topicLabel = isHi ? `हस्तरेखा · ${e.category}` : `Palmistry · ${e.category}`;
  const chosen = params.mediaType === 'image' ? [pkg.singleImageSlide] : pkg.carouselSlides;

  const handLabelFor = (side?: 'right' | 'left' | 'dual') =>
    isHi
      ? side === 'dual'
        ? 'दोनों हाथ'
        : side === 'left'
          ? 'बायाँ हाथ'
          : 'दायाँ हाथ'
      : side === 'dual'
        ? 'Both Hands'
        : side === 'left'
          ? 'Left Hand'
          : 'Right Hand';

  const slides = chosen.map((s, idx) => ({
    index: idx + 1,
    total: chosen.length,
    badge: s.badge,
    kicker: topicLabel,
    heading: s.heading,
    body: s.body,
    keyPoint: s.highlightBox ? `${s.highlightBox.label}: ${s.highlightBox.value}` : e.takeaway,
  }));

  const specs = chosen.map((s, idx) => {
    const isSingle = params.mediaType === 'image';
    const isCover = !isSingle && idx === 0;
    const isClosing = !isSingle && idx === chosen.length - 1;
    return {
      kind: (isSingle ? 'single_hero' : isCover ? 'cover' : isClosing ? 'closing_cta' : 'text_feature') as
        | 'cover'
        | 'single_hero'
        | 'closing_cta'
        | 'text_feature',
      format: params.format,
      slideIndex: idx + 1,
      totalSlides: chosen.length,
      isHindi: isHi,
      topicLabel,
      dateLabel: params.date,
      locationLabel: params.locationName,
      kicker: s.badge,
      heading: s.heading,
      subheading: isCover ? e.sub_topic : isSingle ? e.sub_topic : undefined,
      body: s.body,
      emblemKey: `palm-${e.palm_feature_key}`,
      emblemCaption: handLabelFor(s.palmDiagram.handSide),
      remedyLabel: s.highlightBox?.label || (isHi ? 'सामुद्रिक सूत्र' : 'Key Secret'),
      remedyText: s.highlightBox?.value || e.takeaway,
      showDiya: false,
      palmDiagram: s.palmDiagram,
      metrics: isSingle
        ? [
            { label: isHi ? 'हाथ' : 'Hand', value: handLabelFor(s.palmDiagram.handSide) },
            { label: isHi ? 'दृष्टि' : 'View', value: s.palmDiagram.zoomMode === 'closeup' ? (isHi ? 'ज़ूम' : 'Closeup') : isHi ? 'पूर्ण' : 'Full' },
          ]
        : isCover
          ? [
              { label: isHi ? 'विषय' : 'Focus', value: e.sub_topic.slice(0, 18) },
              { label: isHi ? 'हाथ' : 'Check', value: handLabelFor(e.hand_side) },
            ]
          : undefined,
      ctaHeadline: isClosing ? (isHi ? 'सावधानी एवं मार्गदर्शन' : 'Save This Palm Guide') : undefined,
      ctaPoints: isClosing
        ? [
            { title: isHi ? 'सहेजें' : 'Save', detail: isHi ? 'रेखा व पर्वत पहचानने हेतु' : 'Keep this diagram handy' },
            { title: isHi ? 'दोनों हाथ' : 'Both Hands', detail: isHi ? 'प्रबल व अप्रबल तुलना करें' : 'Compare left & right' },
            { title: isHi ? 'फॉलो करें' : 'Follow', detail: identity.handleLabel },
          ]
        : undefined,
      handleLabel: params.handleLabel,
      brandWordmark: identity.brandWordmark,
      websiteLabel: identity.websiteLabel,
      taglineLabel: identity.ctaTagline || (isHi ? 'स्पष्ट हस्तरेखा एवं सामुद्रिक ज्ञान' : 'Calibrated Samudrika Hand Secrets'),
    };
  });

  return {
    title: pkg.title,
    hookText: pkg.hookText,
    caption: pkg.caption,
    hashtags: pkg.hashtags,
    slides,
    specs,
  };
}

