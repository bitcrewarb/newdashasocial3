import crypto from 'node:crypto';
import type { AppDb } from '../db/app_db';
import type { BrandIdentity } from '../../shared/brandIsolation';
import type { BroadcastPanchangRow, BroadcastReelMeta } from '../../shared/videoDesignSystem';
import type { SocialFormat, SocialSlideSpec } from '../engines/social_carousel_composer';
import type { VideoSlideSpec } from '../engines/video_engine';
import { hashNormalizedText, selectUniquePhrase } from '../engines/uniqueness_engine';
import { appendFullDisclaimer } from '../../shared/legalDisclaimer';

export interface DoshUpayEntryRow {
  id: number;
  entry_key: string;
  brand_group_id: number | null;
  discipline: 'astrology' | 'numerology';
  category: string;
  sub_topic?: string;
  severity_label: string;
  planet_or_number: string;
  name_hi: string;
  name_en: string;
  summary_hi: string;
  summary_en: string;
  symptom_hi: string;
  symptom_en: string;
  remedy_1_hi: string;
  remedy_1_en: string;
  remedy_2_hi: string;
  remedy_2_en: string;
  mantra_hi: string;
  mantra_en: string;
  best_day_hi: string;
  best_day_en: string;
  caution_hi: string;
  caution_en: string;
  tags_json: string;
  cooldown_days?: number;
  last_used_at?: string | null;
  use_count?: number;
  is_verified?: number;
}

export interface VastuRuleEntryRow {
  id: number;
  entry_key: string;
  brand_group_id: number | null;
  zone: string;
  element: string;
  category: string;
  sub_topic?: string;
  rule_type: 'do' | 'dont' | 'tip' | 'correction';
  title_hi: string;
  title_en: string;
  rule_hi: string;
  rule_en: string;
  why_hi: string;
  why_en: string;
  correction_hi: string;
  correction_en: string;
  best_direction_hi: string;
  best_direction_en: string;
  avoid_note_hi: string;
  avoid_note_en: string;
  tags_json: string;
  cooldown_days?: number;
  last_used_at?: string | null;
  use_count?: number;
  is_verified?: number;
}

function parseEntryTags(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map((x) => String(x).toLowerCase()) : [];
  } catch {
    return [];
  }
}

function interpolatePlaceholders(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([A-Z_]+)\}/g, (_match, key: string) => vars[key] ?? '');
}

async function recordClaimedHook(
  db: AppDb,
  phraseId: number | null | undefined,
  text: string,
  date: string,
  brandGroupId: number | null | undefined
): Promise<void> {
  if (!phraseId) return;
  await db.run(
    `INSERT INTO phrase_history (phrase_id, phrase_hash, content_id, platform, used_at, brand_group_id)
     VALUES (?, ?, NULL, 'video', ?, ?)`,
    phraseId,
    hashNormalizedText(text),
    `${date}T05:00:00.000Z`,
    brandGroupId ?? null
  );
}

async function selectDoshEntry(
  db: AppDb,
  brandGroupId: number | null | undefined,
  signOrFilter?: string
): Promise<DoshUpayEntryRow> {
  const filter = (signOrFilter || '').trim().toLowerCase();
  const brandClause = brandGroupId != null ? 'AND (brand_group_id = ? OR brand_group_id IS NULL)' : '';
  const brandParams = brandGroupId != null ? [brandGroupId] : [];
  let row: DoshUpayEntryRow | undefined;

  if (filter && filter !== 'auto' && filter !== 'dosh-auto') {
    const cleanCat = filter.replace(/^dosh-/, '').replace(/-/g, '_');
    row = await db.get<DoshUpayEntryRow>(
      `SELECT * FROM dosh_upay_entries
       WHERE is_active = 1
         ${brandClause}
         AND (LOWER(entry_key) = ? OR LOWER(category) LIKE ? OR LOWER(discipline) = ?)
       ORDER BY
         CASE WHEN last_used_at IS NULL OR (julianday('now') - julianday(last_used_at)) >= cooldown_days THEN 0 ELSE 1 END ASC,
         COALESCE(last_used_at, '1970-01-01') ASC,
         id ASC
       LIMIT 1`,
      ...brandParams,
      filter,
      `%${cleanCat}%`,
      cleanCat
    );
  }

  if (!row) {
    row = await db.get<DoshUpayEntryRow>(
      `SELECT * FROM dosh_upay_entries
       WHERE is_active = 1
         ${brandClause}
       ORDER BY
         CASE WHEN last_used_at IS NULL OR (julianday('now') - julianday(last_used_at)) >= cooldown_days THEN 0 ELSE 1 END ASC,
         COALESCE(last_used_at, '1970-01-01') ASC,
         id ASC
       LIMIT 1`,
      ...brandParams
    );
  }

  if (!row) {
    throw new Error('No active Dosh & Upay entries found in database.');
  }
  return row;
}

async function selectVastuEntry(
  db: AppDb,
  brandGroupId: number | null | undefined,
  signOrFilter?: string
): Promise<VastuRuleEntryRow> {
  const filter = (signOrFilter || '').trim().toLowerCase();
  const brandClause = brandGroupId != null ? 'AND (brand_group_id = ? OR brand_group_id IS NULL)' : '';
  const brandParams = brandGroupId != null ? [brandGroupId] : [];
  let row: VastuRuleEntryRow | undefined;

  if (filter && filter !== 'auto' && filter !== 'vastu-auto') {
    const cleanZone = filter.replace(/^vastu-/, '').toUpperCase();
    const cleanCat = filter.replace(/^vastu-/, '').replace(/-/g, '_');
    row = await db.get<VastuRuleEntryRow>(
      `SELECT * FROM vastu_rules_entries
       WHERE is_active = 1
         ${brandClause}
         AND (LOWER(entry_key) = ? OR UPPER(zone) = ? OR LOWER(category) LIKE ? OR LOWER(sub_topic) LIKE ?)
       ORDER BY
         CASE WHEN last_used_at IS NULL OR (julianday('now') - julianday(last_used_at)) >= cooldown_days THEN 0 ELSE 1 END ASC,
         COALESCE(last_used_at, '1970-01-01') ASC,
         id ASC
       LIMIT 1`,
      ...brandParams,
      filter,
      cleanZone,
      `%${cleanCat}%`,
      `%${cleanCat}%`
    );
  }

  if (!row) {
    row = await db.get<VastuRuleEntryRow>(
      `SELECT * FROM vastu_rules_entries
       WHERE is_active = 1
         ${brandClause}
       ORDER BY
         CASE WHEN last_used_at IS NULL OR (julianday('now') - julianday(last_used_at)) >= cooldown_days THEN 0 ELSE 1 END ASC,
         COALESCE(last_used_at, '1970-01-01') ASC,
         id ASC
       LIMIT 1`,
      ...brandParams
    );
  }

  if (!row) {
    throw new Error('No active Vastu & Daily Life Rules entries found in database.');
  }
  return row;
}

function ensureSentenceEnd(text: string, isHi: boolean): string {
  const t = text.trim();
  if (!t) return '';
  if (/[।.!?]$/.test(t)) return t;
  return `${t}${isHi ? '।' : '.'}`;
}

function localizePlanetOrNum(raw: string, isHi: boolean): string {
  if (!isHi) return raw;
  const map: Array<[RegExp, string]> = [
    [/\bMangal\s*\(Mars\)/gi, 'मंगल ग्रह'],
    [/\bShani\s*\(Saturn\)/gi, 'शनि ग्रह'],
    [/\bGuru\s*\(Jupiter\)/gi, 'बृहस्पति ग्रह'],
    [/\bSurya\s*\(Sun\)/gi, 'सूर्य ग्रह'],
    [/\bChandra\s*\(Moon\)/gi, 'चंद्र ग्रह'],
    [/\bBudh\s*\(Mercury\)/gi, 'बुध ग्रह'],
    [/\bShukra\s*\(Venus\)/gi, 'शुक्र ग्रह'],
    [/\bRahu[\s-]+Ketu/gi, 'राहु-केतु'],
    [/\bRahu\b/gi, 'राहु'],
    [/\bKetu\b/gi, 'केतु'],
    [/\bLo\s*Shu\b/gi, 'लो-शू'],
    [/\bMulank\b/gi, 'मूलांक'],
    [/\bBhagyank\b/gi, 'भाग्यांक'],
    [/\bPersonal Year\b/gi, 'व्यक्तिगत वर्ष'],
    [/\bKarmic Debt\b/gi, 'कर्मिक संख्या'],
    [/\bNumber\s+(\d+)/gi, 'अंक $1'],
    [/\bMissing\b/gi, 'लुप्त'],
    [/\bExcess\b/gi, 'अधिक'],
    [/\bName\b/gi, 'नाम अंक'],
    [/\bMobile\b/gi, 'मोबाइल अंक'],
    [/\bVehicle\b/gi, 'वाहन अंक'],
    [/\bHouse\b/gi, 'गृह अंक'],
  ];
  let out = raw;
  for (const [re, rep] of map) out = out.replace(re, rep);
  return out;
}

function localizeVastuElement(raw: string, isHi: boolean): string {
  if (!isHi) return raw;
  const map: Record<string, string> = {
    water: 'जल तत्व',
    fire: 'अग्नि तत्व',
    earth: 'पृथ्वी तत्व',
    air: 'वायु तत्व',
    space: 'आकाश तत्व',
    ether: 'आकाश तत्व',
  };
  let out = raw;
  for (const [k, v] of Object.entries(map)) {
    out = out.replace(new RegExp(`\\b${k}\\b`, 'gi'), v);
  }
  return out;
}

function localizeVastuZone(raw: string, isHi: boolean): string {
  if (!isHi) return raw.toUpperCase();
  const map: Record<string, string> = {
    N: 'उत्तर',
    NE: 'ईशान (उ-पू)',
    E: 'पूर्व',
    SE: 'आग्नेय (द-पू)',
    S: 'दक्षिण',
    SW: 'नैऋत्य (द-प)',
    W: 'पश्चिम',
    NW: 'वायव्य (उ-प)',
    BRAHMASTHAN: 'ब्रह्मस्थान',
  };
  return map[raw.toUpperCase()] || raw.toUpperCase();
}

function localizeVastuRuleType(raw: string, isHi: boolean): string {
  if (!isHi) {
    return raw === 'dont' ? "DON'T" : raw === 'correction' ? 'FIX' : raw.toUpperCase();
  }
  if (raw === 'do') return 'क्या करें';
  if (raw === 'dont') return 'क्या न करें';
  if (raw === 'tip') return 'सरल सुझाव';
  return 'सरल सुधार';
}

function localizeVastuCategory(raw: string, isHi: boolean): string {
  if (!isHi) return raw.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  if (raw === 'zone_direction') return 'दिशा नियम';
  if (raw === 'room_placement') return 'कक्ष व्यवस्था';
  if (raw === 'daily_life_habits') return 'दैनिक आदतें';
  return raw;
}

function buildDoshPreferredTags(entry: DoshUpayEntryRow): string[] {
  const entryTags = parseEntryTags(entry.tags_json);
  const specific: string[] = [];
  for (const t of entryTags) {
    if (t.startsWith('compound_') || t.startsWith('num_')) specific.push(t);
  }
  return [...specific, entry.category.toLowerCase(), entry.discipline.toLowerCase(), 'dosh_upay'];
}

function buildVastuPreferredTags(entry: VastuRuleEntryRow): string[] {
  const entryTags = parseEntryTags(entry.tags_json);
  const cat = entry.category.toLowerCase();
  const zoneTag = `zone_${entry.zone.toLowerCase()}`;
  const specific: string[] = [];
  for (const t of entryTags) {
    if (
      (t.startsWith('room_') && t !== 'room_placement') ||
      t === 'morning_light' ||
      t === 'entrance_care' ||
      t === 'sleep_direction' ||
      t === 'dining_rules' ||
      t === 'work_desk' ||
      t === 'mirror_rules' ||
      t === 'electronics_hygiene' ||
      t === 'salt_camphor_diya' ||
      t === 'footwear_care' ||
      t === 'plants_tulsi' ||
      t === 'art_clocks' ||
      t === 'declutter_air' ||
      t === 'evening_calm' ||
      t === 'rental_home' ||
      t === 'small_flat' ||
      t === 'monsoon' ||
      t === 'summer' ||
      t === 'festive' ||
      t === 'night_reset'
    ) {
      specific.push(t);
    }
  }
  // Prefer same-pillar zone match BEFORE cross-pillar zone match so zone_direction never picks festive habit hooks
  return [...specific, `${cat}&${zoneTag}`, cat, zoneTag, 'vastu'];
}

function buildDoshSidebarRows(entry: DoshUpayEntryRow, isHi: boolean): BroadcastPanchangRow[] {
  return [
    {
      icon: 'moon',
      label: isHi ? 'विधा' : 'Discipline',
      value: entry.discipline === 'astrology' ? (isHi ? 'वैदिक ज्योतिष' : 'Astrology') : (isHi ? 'अंक ज्योतिष' : 'Numerology'),
    },
    {
      icon: 'sunrise',
      label: isHi ? 'ग्रह / अंक' : 'Planet / #',
      value: localizePlanetOrNum(entry.planet_or_number, isHi).slice(0, 18),
    },
    {
      icon: 'star',
      label: isHi ? 'शुभ वार' : 'Best Day',
      value: (isHi ? entry.best_day_hi : entry.best_day_en).slice(0, 18),
    },
    {
      icon: 'lotus',
      label: isHi ? 'तीव्रता' : 'Focus Level',
      value:
        entry.severity_label === 'focused'
          ? isHi ? 'विशेष ध्यान' : 'Focused'
          : entry.severity_label === 'mild'
            ? isHi ? 'सौम्य' : 'Mild'
            : isHi ? 'मध्यम' : 'Moderate',
    },
  ];
}

function buildVastuSidebarRows(entry: VastuRuleEntryRow, isHi: boolean): BroadcastPanchangRow[] {
  return [
    { icon: 'sunrise', label: isHi ? 'दिशा क्षेत्र' : 'Zone', value: localizeVastuZone(entry.zone, isHi).slice(0, 16) },
    { icon: 'lotus', label: isHi ? 'तत्व' : 'Element', value: localizeVastuElement(entry.element, isHi).slice(0, 16) },
    { icon: 'star', label: isHi ? 'नियम प्रकार' : 'Rule Type', value: localizeVastuRuleType(entry.rule_type, isHi) },
    { icon: 'kalash', label: isHi ? 'श्रेणी' : 'Category', value: localizeVastuCategory(entry.category, isHi).slice(0, 16) },
  ];
}

function makeSeedHex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function buildDoshRemedyNarration(rem1: string, rem2: string, mantra: string, isHi: boolean): string {
  const norm = (s: string) => s.toLowerCase().replace(/["'“”‘’।.,:;!?—–-]/g, '').replace(/\s+/g, ' ').trim();
  const cleanMantra = norm(mantra);
  const alreadySpoken =
    cleanMantra.length > 4 && (norm(rem1).includes(cleanMantra) || norm(rem2).includes(cleanMantra));
  const parts = [ensureSentenceEnd(rem1, isHi), ensureSentenceEnd(rem2, isHi)];
  if (!alreadySpoken && mantra.trim()) {
    parts.push(ensureSentenceEnd(`${isHi ? 'मंत्र स्मरण: ' : 'Mantra: '}${mantra}`, isHi));
  }
  return parts.join(' ');
}

export async function buildDoshUpayVideoSlides(
  db: AppDb,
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
  const entry = await selectDoshEntry(db, params.brandGroupId, params.signOrNumber);
  const pickedHook = await selectUniquePhrase(db, {
    language: params.language,
    category: 'opening_hook',
    seedHex: makeSeedHex(`du|${params.brandGroupId ?? 0}|${params.date}|${entry.entry_key}|${params.language}`),
    referenceDateStr: params.date,
    alreadyChosenHashes: new Set<string>(),
    brandGroupId: params.brandGroupId ?? null,
    preferredTags: buildDoshPreferredTags(entry),
  });

  const entryName = isHi ? entry.name_hi : entry.name_en;
  const shortTitle = entryName.split('·')[0].trim();
  const rawHookText = pickedHook?.phrase?.text || (isHi ? entry.summary_hi : entry.summary_en);
  const localizedPlanetOrNum = localizePlanetOrNum(entry.planet_or_number, isHi);
  const hookText = interpolatePlaceholders(rawHookText, {
    DOSH_NAME: shortTitle,
    PLANET_OR_NUM: localizedPlanetOrNum,
    REMEDY_TAG: isHi ? entry.best_day_hi : entry.best_day_en,
  });

  if (params.claimHook) {
    await recordClaimedHook(db, pickedHook?.phrase?.id, hookText, params.date, params.brandGroupId);
    await db.run(
      `UPDATE dosh_upay_entries SET last_used_at = datetime('now'), use_count = use_count + 1 WHERE id = ?`,
      entry.id
    );
  }

  const emblemKey = entry.discipline === 'numerology' ? 'dosh-num' : 'dosh-astro';
  const entrySummary = isHi ? entry.summary_hi : entry.summary_en;
  const entrySymptom = isHi ? entry.symptom_hi : entry.symptom_en;
  const rem1 = isHi ? entry.remedy_1_hi : entry.remedy_1_en;
  const rem2 = isHi ? entry.remedy_2_hi : entry.remedy_2_en;
  const mantra = isHi ? entry.mantra_hi : entry.mantra_en;
  const caution = isHi ? entry.caution_hi : entry.caution_en;
  const bestDay = isHi ? entry.best_day_hi : entry.best_day_en;
  const disclaimer = isHi
    ? 'यह पारंपरिक वैदिक / अंक ज्योतिष मार्गदर्शन है।'
    : 'Traditional Vedic / numerology guidance only.';

  const baseMeta: BroadcastReelMeta = {
    contentType: entry.discipline === 'numerology' ? 'numerology' : 'rashifal',
    slideVariant: 'single',
    dateLabel: params.date,
    weekdayLabel: bestDay,
    titleTop: params.identity.brandWordmark,
    titleMain: isHi ? 'दोष एवं उपाय' : 'Dosh & Upay',
    titleAmp: entry.discipline === 'astrology' ? (isHi ? 'ज्योतिष' : 'Astrology') : (isHi ? 'अंक' : 'Numerology'),
    titleTagline: isHi ? 'सही समझ · शांत वैदिक समाधान' : 'Calm Clarity · Authentic Remedies',
    panchangHeader: isHi ? 'मुख्य विवरण' : 'Remedy Overview',
    panchangRows: buildDoshSidebarRows(entry, isHi),
    emblemKey,
    emblemCaption: localizedPlanetOrNum,
    featureTitle: shortTitle,
    guidanceText: hookText,
    remedyLabel: isHi ? 'प्रमुख उपाय' : 'Key Remedy',
    remedyText: rem1,
    luckyPrimaryLabel: isHi ? 'शुभ वार' : 'Best Day',
    luckyPrimaryValue: bestDay.split(' ')[0],
    luckySecondaryLabel: isHi ? 'विधा' : 'Focus',
    luckySecondaryValue: entry.discipline === 'astrology' ? (isHi ? 'ज्योतिष' : 'Jyotish') : (isHi ? 'अंक' : 'Number'),
    ctaTagline: params.identity.ctaTagline || (isHi ? 'रोज़ पाएं शांत वैदिक उपाय' : 'Daily Calm Vedic Remedies'),
    ctaSubscribeText: params.identity.ctaSubscribeLabel || (isHi ? 'फॉलो करें' : 'FOLLOW'),
    ctaSubscribeSub: params.identity.handleLabel || '@doshupay',
    showSubscribeCta: true,
    brandWordmark: params.identity.brandWordmark,
    brandWebsite: params.identity.websiteLabel,
    brandHandle: params.identity.handleLabel,
  };

  const mainNarration = `${ensureSentenceEnd(entrySummary, isHi)} ${ensureSentenceEnd(
    `${isHi ? 'प्रमुख संकेत: ' : 'Key sign: '}${entrySymptom}`,
    isHi
  )}`;
  const remedyNarration = buildDoshRemedyNarration(rem1, rem2, mantra, isHi);
  const closingNarration = `${ensureSentenceEnd(caution, isHi)} ${ensureSentenceEnd(disclaimer, isHi)}`;

  const slides: VideoSlideSpec[] = [
    {
      kicker: isHi ? 'दोष एवं उपाय' : 'DOSH & UPAY',
      headline: entryName,
      bodyText: hookText,
      badgeText: isHi ? 'दोष एवं उपाय' : 'DOSH & UPAY',
      signOrNumber: entry.entry_key,
      durationSec: 4.5,
      stage: 'opening',
      narrationText: ensureSentenceEnd(hookText, isHi),
      broadcastMeta: { ...baseMeta, guidanceText: hookText },
    },
    {
      kicker: isHi ? 'संकेत एवं अर्थ' : 'SIGNS & MEANING',
      headline: entryName,
      bodyText: `${entrySummary} ${isHi ? 'प्रमुख संकेत:' : 'Key Pattern:'} ${entrySymptom}`,
      badgeText: isHi ? 'संकेत' : 'PATTERN',
      signOrNumber: entry.entry_key,
      durationSec: 5.5,
      stage: 'main',
      narrationText: mainNarration,
      broadcastMeta: { ...baseMeta, guidanceText: mainNarration },
    },
    {
      kicker: isHi ? 'दो सरल उपाय' : 'TWO REMEDIES',
      headline: isHi ? 'सरल एवं सात्त्विक उपाय' : 'Simple Sattvic Remedies',
      bodyText: `1. ${rem1} 2. ${rem2} ${isHi ? 'मंत्र:' : 'Mantra:'} ${mantra}`,
      badgeText: isHi ? 'उपाय' : 'REMEDY',
      signOrNumber: entry.entry_key,
      durationSec: 6.0,
      stage: 'info',
      narrationText: remedyNarration,
      broadcastMeta: { ...baseMeta, featureTitle: isHi ? 'सरल उपाय' : 'Daily Remedies', guidanceText: `${rem1} · ${rem2}`, remedyText: mantra },
    },
    {
      kicker: isHi ? 'संतुलित संदेश' : 'MINDFUL NOTE',
      headline: params.identity.brandWordmark,
      bodyText: `${caution} ${disclaimer}`,
      closingMessage: params.identity.handleLabel,
      badgeText: isHi ? 'संदेश' : 'NOTE',
      signOrNumber: entry.entry_key,
      durationSec: 4.5,
      stage: 'closing',
      narrationText: closingNarration,
      broadcastMeta: { ...baseMeta, featureTitle: isHi ? 'सावधानी एवं संदेश' : 'Mindful Guidance', guidanceText: closingNarration, remedyText: rem1 },
    },
  ];

  const tags = [
    '#DoshUpay',
    entry.discipline === 'astrology' ? '#VedicAstrology' : '#Numerology',
    '#VedicRemedies',
    params.identity.hashtagBase,
  ].filter(Boolean);

  return {
    title: entryName,
    slides,
    defaultCaption: appendFullDisclaimer(`${hookText}\n\n${entryName}\n• ${rem1}\n• ${rem2}\n${isHi ? 'मंत्र:' : 'Mantra:'} ${mantra}\n\n${caution}\n${disclaimer}`),
    defaultHashtags: Array.from(new Set(tags)).join(' '),
    hookInfo: {
      phraseId: pickedHook?.phrase?.id ?? null,
      phraseKey: pickedHook?.phrase?.phrase_key || entry.entry_key,
      hookText,
      freshCount: Math.max(0, (pickedHook?.totalCandidates ?? 0) - (pickedHook?.blockedCooldownCount ?? 0)),
      totalPool: pickedHook?.totalCandidates ?? 0,
      sourceLabel: `${params.identity.brandWordmark} Hooks`,
    },
  };
}

export async function buildVastuVideoSlides(
  db: AppDb,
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
  const entry = await selectVastuEntry(db, params.brandGroupId, params.signOrNumber);
  const pickedHook = await selectUniquePhrase(db, {
    language: params.language,
    category: 'opening_hook',
    seedHex: makeSeedHex(`vs|${params.brandGroupId ?? 0}|${params.date}|${entry.entry_key}|${params.language}`),
    referenceDateStr: params.date,
    alreadyChosenHashes: new Set<string>(),
    brandGroupId: params.brandGroupId ?? null,
    preferredTags: buildVastuPreferredTags(entry),
  });

  const title = isHi ? entry.title_hi : entry.title_en;
  const shortRoom = title.split('·')[0].trim();
  const rawHookText = pickedHook?.phrase?.text || (isHi ? entry.rule_hi : entry.rule_en);
  const localizedZone = localizeVastuZone(entry.zone, isHi);
  const localizedElement = localizeVastuElement(entry.element, isHi);
  const hookText = interpolatePlaceholders(rawHookText, {
    DIRECTION: localizedZone,
    ROOM: shortRoom,
    ELEMENT: localizedElement,
  });

  if (params.claimHook) {
    await recordClaimedHook(db, pickedHook?.phrase?.id, hookText, params.date, params.brandGroupId);
    await db.run(
      `UPDATE vastu_rules_entries SET last_used_at = datetime('now'), use_count = use_count + 1 WHERE id = ?`,
      entry.id
    );
  }

  const ruleText = isHi ? entry.rule_hi : entry.rule_en;
  const whyText = isHi ? entry.why_hi : entry.why_en;
  const correction = isHi ? entry.correction_hi : entry.correction_en;
  const avoidNote = isHi ? entry.avoid_note_hi : entry.avoid_note_en;
  const bestDir = isHi ? entry.best_direction_hi : entry.best_direction_en;
  const emblemKey = `vastu-${entry.zone.toLowerCase()}`;
  const closingNote = isHi
    ? `व्यावहारिक वास्तु संतुलन, प्रकाश, स्वच्छता और आराम पर आधारित है। प्रतिदिन ऐसे सरल नियमों के लिए ${params.identity.handleLabel || '@vasturules'} को फॉलो करें।`
    : `Practical Vastu focuses on light, airflow, comfort, and clutter-free living. Follow ${params.identity.handleLabel || '@vasturules'} for daily zero-demolition tips.`;

  const baseMeta: BroadcastReelMeta = {
    contentType: 'panchang',
    slideVariant: 'single',
    dateLabel: params.date,
    weekdayLabel: bestDir,
    titleTop: params.identity.brandWordmark,
    titleMain: isHi ? 'वास्तु नियम' : 'Vastu Rules',
    titleAmp: localizedZone,
    titleTagline: isHi ? 'संतुलित घर · शांत ऊर्जा' : 'Balanced Space · Calm Energy',
    panchangHeader: isHi ? 'दिशा विवरण' : 'Zone Overview',
    panchangRows: buildVastuSidebarRows(entry, isHi),
    emblemKey,
    emblemCaption: localizedZone,
    featureTitle: shortRoom,
    guidanceText: hookText,
    remedyLabel: isHi ? 'सरल सुधार' : 'Zero-Demo Fix',
    remedyText: correction,
    luckyPrimaryLabel: isHi ? 'तत्व' : 'Element',
    luckyPrimaryValue: localizedElement,
    luckySecondaryLabel: isHi ? 'क्षेत्र' : 'Zone',
    luckySecondaryValue: localizedZone,
    ctaTagline: params.identity.ctaTagline || (isHi ? 'दैनिक वास्तु एवं जीवन नियम' : 'Daily Vastu & Harmony Rules'),
    ctaSubscribeText: params.identity.ctaSubscribeLabel || (isHi ? 'फॉलो करें' : 'FOLLOW'),
    ctaSubscribeSub: params.identity.handleLabel || '@vasturules',
    showSubscribeCta: true,
    brandWordmark: params.identity.brandWordmark,
    brandWebsite: params.identity.websiteLabel,
    brandHandle: params.identity.handleLabel,
  };

  const slides: VideoSlideSpec[] = [
    {
      kicker: isHi ? 'वास्तु नियम' : 'VASTU RULE',
      headline: title,
      bodyText: hookText,
      badgeText: isHi ? 'वास्तु' : 'VASTU',
      signOrNumber: entry.entry_key,
      durationSec: 4.5,
      stage: 'opening',
      narrationText: ensureSentenceEnd(hookText, isHi),
      broadcastMeta: baseMeta,
    },
    {
      kicker: isHi ? 'नियम एवं कारण' : 'RULE & WHY',
      headline: title,
      bodyText: `${ruleText} ${whyText}`,
      badgeText: localizedZone,
      signOrNumber: entry.entry_key,
      durationSec: 5.5,
      stage: 'main',
      narrationText: `${ensureSentenceEnd(ruleText, isHi)} ${ensureSentenceEnd(whyText, isHi)}`,
      broadcastMeta: { ...baseMeta, guidanceText: `${ruleText} ${whyText}` },
    },
    {
      kicker: isHi ? 'सरल सुधार' : 'PRACTICAL FIX',
      headline: isHi ? 'बिना तोड़-फोड़ सुधार' : 'Zero-Demolition Correction',
      bodyText: `${correction} ${isHi ? 'सावधानी:' : 'Avoid:'} ${avoidNote}`,
      badgeText: isHi ? 'सुधार' : 'FIX',
      signOrNumber: entry.entry_key,
      durationSec: 5.0,
      stage: 'info',
      narrationText: `${ensureSentenceEnd(correction, isHi)} ${ensureSentenceEnd(
        `${isHi ? 'सावधानी: ' : 'Avoid: '}${avoidNote}`,
        isHi
      )}`,
      broadcastMeta: { ...baseMeta, guidanceText: correction, remedyText: avoidNote },
    },
    {
      kicker: isHi ? 'दैनिक अभ्यास' : 'SAVE & FOLLOW',
      headline: params.identity.brandWordmark,
      bodyText: closingNote,
      closingMessage: params.identity.handleLabel,
      badgeText: isHi ? 'सेव करें' : 'SAVE',
      signOrNumber: entry.entry_key,
      durationSec: 4.0,
      stage: 'closing',
      narrationText: closingNote,
      broadcastMeta: { ...baseMeta, featureTitle: isHi ? 'सेव व शेयर करें' : 'Save & Follow', guidanceText: closingNote, remedyText: correction },
    },
  ];

  return {
    title,
    slides,
    defaultCaption: appendFullDisclaimer(`${hookText}\n\n${title}\n• ${ruleText}\n• ${correction}\n• ${avoidNote}`),
    defaultHashtags: Array.from(new Set(['#VastuShastra', '#VastuTips', '#DailyLifeRules', params.identity.hashtagBase])).filter(Boolean).join(' '),
    hookInfo: {
      phraseId: pickedHook?.phrase?.id ?? null,
      phraseKey: pickedHook?.phrase?.phrase_key || entry.entry_key,
      hookText,
      freshCount: Math.max(0, (pickedHook?.totalCandidates ?? 0) - (pickedHook?.blockedCooldownCount ?? 0)),
      totalPool: pickedHook?.totalCandidates ?? 0,
      sourceLabel: `${params.identity.brandWordmark} Hooks`,
    },
  };
}

export async function buildDoshUpayCarouselDeckData(
  db: AppDb,
  params: {
    brandGroupId?: number | null;
    date: string;
    locationName: string;
    language: 'hi' | 'en' | 'common';
    format: SocialFormat;
    mediaType: 'image' | 'carousel';
    signOrNumber?: string;
    handleLabel: string;
    claimHook?: boolean;
  }
) {
  const isHi = params.language !== 'en';
  const langKey: 'hi' | 'en' = isHi ? 'hi' : 'en';
  const entry = await selectDoshEntry(db, params.brandGroupId, params.signOrNumber);
  const pickedHook = await selectUniquePhrase(db, {
    language: langKey,
    category: 'opening_hook',
    seedHex: makeSeedHex(`du_car|${params.brandGroupId ?? 0}|${params.date}|${entry.entry_key}|${langKey}`),
    referenceDateStr: params.date,
    alreadyChosenHashes: new Set<string>(),
    brandGroupId: params.brandGroupId ?? null,
    preferredTags: buildDoshPreferredTags(entry),
  });

  const name = isHi ? entry.name_hi : entry.name_en;
  const shortName = name.split('·')[0].trim();
  const localizedPlanetOrNum = localizePlanetOrNum(entry.planet_or_number, isHi);
  const summary = isHi ? entry.summary_hi : entry.summary_en;
  const symptom = isHi ? entry.symptom_hi : entry.symptom_en;
  const rem1 = isHi ? entry.remedy_1_hi : entry.remedy_1_en;
  const rem2 = isHi ? entry.remedy_2_hi : entry.remedy_2_en;
  const mantra = isHi ? entry.mantra_hi : entry.mantra_en;
  const bestDay = isHi ? entry.best_day_hi : entry.best_day_en;
  const caution = isHi ? entry.caution_hi : entry.caution_en;
  const rawHook = pickedHook?.phrase?.text || summary;
  const hookText = interpolatePlaceholders(rawHook, {
    DOSH_NAME: shortName,
    PLANET_OR_NUM: localizedPlanetOrNum,
    REMEDY_TAG: bestDay,
  });
  const topicLabel = entry.discipline === 'astrology'
    ? (isHi ? 'ज्योतिष दोष एवं उपाय' : 'Astrology Dosh & Upay')
    : (isHi ? 'अंक दोष एवं उपाय' : 'Numerology Balance');
  const focusLabel =
    entry.severity_label === 'focused'
      ? isHi ? 'विशेष ध्यान' : 'Focused'
      : entry.severity_label === 'mild'
        ? isHi ? 'सौम्य' : 'Mild'
        : isHi ? 'मध्यम' : 'Moderate';

  const rawSlides = [
    {
      badge: topicLabel,
      heading: shortName,
      body: summary,
      keyPoint: `${isHi ? 'शुभ वार:' : 'Best Day:'} ${bestDay}`,
    },
    {
      badge: isHi ? 'प्रमुख संकेत' : 'Key Signs',
      heading: isHi ? 'पहचानें संतुलन का संकेत' : 'Recognize the Pattern',
      body: symptom,
      keyPoint: localizedPlanetOrNum,
    },
    {
      badge: isHi ? 'शास्त्रीय संदर्भ' : 'Core Context',
      heading: isHi ? 'संतुलन का सही दृष्टिकोण' : 'Grounded Classical View',
      body: isHi
        ? `${entry.discipline === 'astrology' ? 'प्रमुख प्रभाव' : 'अंक ऊर्जा'}: ${localizedPlanetOrNum} · तीव्रता: ${focusLabel}। भय के बजाय धैर्य, नियमित दिनचर्या और ${bestDay} के अभ्यास से संतुलन साधें।`
        : `${entry.discipline === 'astrology' ? 'Primary influence' : 'Number vibration'}: ${localizedPlanetOrNum} · Focus level: ${focusLabel}. Replace fear with steady routine and mindful ${bestDay} practice.`,
      keyPoint: isHi ? 'संतुलन · धैर्य · अनुशासन' : 'Balance · Patience · Discipline',
    },
    {
      badge: isHi ? 'उपाय चेकलिस्ट' : 'Remedy Checklist',
      heading: isHi ? '2 प्रामाणिक सात्त्विक उपाय' : '2 Grounded Sattvic Remedies',
      body: `1. ${rem1}\n\n2. ${rem2}`,
      keyPoint: isHi ? 'बिना महँगे रत्न के सरल अभ्यास' : 'Simple, accessible daily practice',
    },
    {
      badge: isHi ? 'मंत्र एवं समय' : 'Mantra & Timing',
      heading: mantra,
      body: isHi
        ? `प्रत्येक ${bestDay} को शांत मन से इसका नियमित स्मरण और सात्त्विक दिनचर्या अपनाएँ।`
        : `Practice steadily on ${bestDay} with calm breath, gentle speech, and honest routine.`,
      keyPoint: `${isHi ? 'नियमित दिन:' : 'Best Day:'} ${bestDay}`,
    },
    {
      badge: isHi ? 'सावधानी एवं सेव' : 'Save & Note',
      heading: isHi ? 'याद रखने योग्य बात' : 'Mindful Guidance',
      body: caution,
      keyPoint: isHi ? 'पारंपरिक मार्गदर्शन · सेव व शेयर करें' : 'Traditional guidance · Save & Share',
    },
  ];
  const chosen = params.mediaType === 'image' ? [rawSlides[0]] : rawSlides;

  const slides = chosen.map((s, idx) => ({
    index: idx + 1,
    total: chosen.length,
    badge: s.badge,
    kicker: topicLabel,
    heading: s.heading,
    body: s.body,
    keyPoint: s.keyPoint,
  }));

  const specs: SocialSlideSpec[] = chosen.map((s, idx) => {
    const isCover = chosen.length > 1 && idx === 0;
    const isLast = chosen.length > 1 && idx === chosen.length - 1;
    return {
      kind: isCover ? 'cover' : isLast ? 'closing_cta' : 'text_feature',
      format: params.format,
      slideIndex: idx + 1,
      totalSlides: chosen.length,
      isHindi: isHi,
      topicLabel,
      dateLabel: params.date,
      locationLabel: params.locationName,
      kicker: s.badge,
      heading: s.heading,
      subheading: isCover ? localizedPlanetOrNum : undefined,
      body: params.mediaType === 'image' ? `${summary}\n• ${rem1}` : s.body,
      remedyLabel: isHi ? 'मुख्य बिंदु' : 'Key Note',
      remedyText: s.keyPoint,
      handleLabel: params.handleLabel,
    };
  });

  if (params.claimHook) {
    await recordClaimedHook(db, pickedHook?.phrase?.id, hookText, params.date, params.brandGroupId);
    await db.run(
      `UPDATE dosh_upay_entries SET last_used_at = datetime('now'), use_count = use_count + 1 WHERE id = ?`,
      entry.id
    );
  }

  return {
    title: name,
    hookText,
    caption: appendFullDisclaimer(`${name}\n\n${summary}\n• ${rem1}\n• ${rem2}\n${mantra}\n\n${caution}`),
    hashtags: `#DoshUpay #${entry.discipline === 'astrology' ? 'VedicAstrology' : 'Numerology'} #VedicRemedies`,
    slides,
    specs,
  };
}

export async function buildVastuCarouselDeckData(
  db: AppDb,
  params: {
    brandGroupId?: number | null;
    date: string;
    locationName: string;
    language: 'hi' | 'en' | 'common';
    format: SocialFormat;
    mediaType: 'image' | 'carousel';
    signOrNumber?: string;
    handleLabel: string;
    claimHook?: boolean;
  }
) {
  const isHi = params.language !== 'en';
  const langKey: 'hi' | 'en' = isHi ? 'hi' : 'en';
  const entry = await selectVastuEntry(db, params.brandGroupId, params.signOrNumber);
  const pickedHook = await selectUniquePhrase(db, {
    language: langKey,
    category: 'opening_hook',
    seedHex: makeSeedHex(`vs_car|${params.brandGroupId ?? 0}|${params.date}|${entry.entry_key}|${langKey}`),
    referenceDateStr: params.date,
    alreadyChosenHashes: new Set<string>(),
    brandGroupId: params.brandGroupId ?? null,
    preferredTags: buildVastuPreferredTags(entry),
  });

  const title = isHi ? entry.title_hi : entry.title_en;
  const shortTitle = title.split('·')[0].trim();
  const localizedZone = localizeVastuZone(entry.zone, isHi);
  const localizedElement = localizeVastuElement(entry.element, isHi);
  const rule = isHi ? entry.rule_hi : entry.rule_en;
  const why = isHi ? entry.why_hi : entry.why_en;
  const correction = isHi ? entry.correction_hi : entry.correction_en;
  const bestDir = isHi ? entry.best_direction_hi : entry.best_direction_en;
  const avoidNote = isHi ? entry.avoid_note_hi : entry.avoid_note_en;
  const rawHook = pickedHook?.phrase?.text || rule;
  const hookText = interpolatePlaceholders(rawHook, {
    DIRECTION: localizedZone,
    ROOM: shortTitle,
    ELEMENT: localizedElement,
  });
  const topicLabel = isHi ? `वास्तु नियम · ${localizedZone}` : `Vastu Rule · ${localizedZone}`;

  const rawSlides = [
    {
      badge: topicLabel,
      heading: shortTitle,
      body: isHi
        ? `${bestDir} · ${localizedElement}। आगे स्वाइप करें और जानें क्या करें, क्या न करें और बिना तोड़-फोड़ का सरल सुधार।`
        : `${bestDir} · ${localizedElement}. Swipe through for the Do's, Don'ts, and a renter-safe zero-demolition fix.`,
      keyPoint: `${isHi ? 'तत्व:' : 'Element:'} ${localizedElement} · ${localizedZone}`,
    },
    {
      badge: isHi ? 'दिशा एवं तत्व' : 'Zone & Element',
      heading: isHi ? 'इसके पीछे का तर्क' : 'Why This Zone Matters',
      body: why,
      keyPoint: bestDir,
    },
    {
      badge: isHi ? 'क्या करें ✅' : 'Do This ✅',
      heading: isHi ? 'सरल सकारात्मक नियम' : 'Simple Positive Rule',
      body: rule,
      keyPoint: `${isHi ? 'शुभ दिशा:' : 'Ideal Zone:'} ${bestDir}`,
    },
    {
      badge: isHi ? 'क्या न करें ❌' : 'Avoid This ❌',
      heading: isHi ? 'आम वास्तु गलती से बचें' : 'Common Mistake to Avoid',
      body: avoidNote,
      keyPoint: isHi ? 'नमी, कबाड़ और भारीपन से बचाव' : 'Prevent clutter, dampness & heaviness',
    },
    {
      badge: isHi ? 'किराया-अनुकूल उपाय' : 'Zero-Demolition Fix',
      heading: isHi ? 'बिना तोड़-फोड़ सुधार' : 'Renter-Safe Correction',
      body: correction,
      keyPoint: isHi ? 'रंग, प्रकाश और व्यवस्था से तुरंत संतुलन' : 'Balance with light, color & neat layout',
    },
    {
      badge: isHi ? 'सेव व शेयर करें' : 'Save Checklist',
      heading: isHi ? 'दैनिक वास्तु आदत' : '2-Minute Daily Reset',
      body: isHi
        ? `${shortTitle} की सप्ताह में एक बार 5-मिनट जाँच करें और घर को हल्का व ताज़ा रखें।`
        : `Give ${shortTitle} a calm 5-minute weekly check to keep your home light and welcoming.`,
      keyPoint: isHi ? 'दैनिक वास्तु नियम · सेव करें' : 'Practical Vastu · Save for later',
    },
  ];
  const chosen = params.mediaType === 'image' ? [rawSlides[0]] : rawSlides;

  const slides = chosen.map((s, idx) => ({
    index: idx + 1,
    total: chosen.length,
    badge: s.badge,
    kicker: topicLabel,
    heading: s.heading,
    body: s.body,
    keyPoint: s.keyPoint,
  }));

  const specs: SocialSlideSpec[] = chosen.map((s, idx) => ({
    kind: chosen.length > 1 && idx === 0 ? 'cover' : chosen.length > 1 && idx === chosen.length - 1 ? 'closing_cta' : 'text_feature',
    format: params.format,
    slideIndex: idx + 1,
    totalSlides: chosen.length,
    isHindi: isHi,
    topicLabel,
    dateLabel: params.date,
    locationLabel: params.locationName,
    kicker: s.badge,
    heading: s.heading,
    subheading: chosen.length > 1 && idx === 0 ? bestDir : undefined,
    body: params.mediaType === 'image' ? `${rule}\n${correction}` : s.body,
    remedyLabel: isHi ? 'सुझाव' : 'Tip',
    remedyText: s.keyPoint,
    handleLabel: params.handleLabel,
  }));

  if (params.claimHook) {
    await recordClaimedHook(db, pickedHook?.phrase?.id, hookText, params.date, params.brandGroupId);
    await db.run(
      `UPDATE vastu_rules_entries SET last_used_at = datetime('now'), use_count = use_count + 1 WHERE id = ?`,
      entry.id
    );
  }

  return {
    title,
    hookText,
    caption: appendFullDisclaimer(`${title}\n\n${rule}\n${correction}\n• ${avoidNote}`),
    hashtags: '#VastuShastra #VastuTips #DailyLifeRules',
    slides,
    specs,
  };
}
