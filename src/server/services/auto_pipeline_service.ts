import crypto from 'crypto';
import type { AppDb } from '../db/app_db';
import type { DailyPanchangResult } from '../engines/panchang_engine';
import {
  AnimationPresetId,
  BroadcastReelMeta,
  DEFAULT_VIDEO_DESIGN_PREFERENCES,
  resolveAnimationPreset,
  resolveDefaultTemplateForFormat,
  resolveVideoTemplate,
  VideoDesignPreferences,
  VideoTemplateId,
} from '../../shared/videoDesignSystem';
import { pickRotatedTemplate, TemplateRotationConfig } from '../../shared/templateRotation';
import { BrandIdentity, buildBrandHashtags, resolveBrandIdentity } from '../../shared/brandIsolation';
import { appendFullDisclaimer } from '../../shared/legalDisclaimer';
import { getBrandIdentityForGroup } from './brand_studio_service';
import { RASHIS } from '../engines/ephemeris_engine';
import { generateDailyNumerologyAll } from '../engines/numerology_engine';
import { generateAllTwelveRashifal, generateDailyRashifalForSign } from '../engines/transit_engine';
import { buildDoshUpayVideoSlides, buildVastuVideoSlides } from './dosh_vastu_content_service';
import { buildPalmistryVideoSlides } from './palmistry_content_service';
import { FrameStyleId } from '../engines/frame_templates';
import { pickUniqueThreeRashiHook, selectUniquePhrase } from '../engines/uniqueness_engine';
import { abortRenderJobProcess, renderVideoJob, VideoFormat, VideoSlideSpec } from '../engines/video_engine';
import { estimateSpeechDurationSec, VoiceProviderId } from '../engines/voice_engine';
import {
  listPublicSocialAccounts,
  publishVideoToPlatform,
  SocialPlatform,
  validatePublishCompliance,
} from '../engines/social_publisher';
import { DEFAULT_SCORING_WEIGHTS, ScoringWeightsConfig } from '../rules/astrology_rules';
import {
  generateFullDailySuite,
  getAppSetting,
  getLocationById,
  getOrComputeDailyAstronomy,
} from './factory_service';
import { logStructured } from '../core/logger';
import { classifyPublishError } from './publish_audit_service';
import { workerPool } from './worker_pool_service';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatBroadcastDateLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[Math.max(0, Math.min(11, m - 1))]} ${y}`;
}

function formatAmPmTime(hhmmss: string): string {
  const [hhRaw, mmRaw] = hhmmss.slice(0, 5).split(':');
  const hh = Number(hhRaw);
  const mm = Number(mmRaw);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return hhmmss.slice(0, 5);
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${suffix}`;
}

function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function joinSentences(first: string, second: string, language: 'hi' | 'en'): string {
  const a = first.trim();
  const b = second.trim();
  if (!a) return b;
  if (!b) return a;
  if (/[।.!?]$/.test(a)) return `${a} ${b}`;
  return `${a}${language === 'hi' ? '।' : '.'} ${b}`;
}

function resolveBroadcastCtaTagline(raw: string | undefined, language: 'hi' | 'en'): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed === DEFAULT_VIDEO_DESIGN_PREFERENCES.ctaTagline) {
    return language === 'hi'
      ? DEFAULT_VIDEO_DESIGN_PREFERENCES.ctaTagline
      : 'Make your day positive... with authentic guidance!';
  }
  if (language === 'en' && containsDevanagari(trimmed)) {
    return 'Make your day positive... with authentic guidance!';
  }
  return trimmed;
}

function resolveBroadcastSubscribeSub(
  raw: string | undefined,
  contentType: 'panchang' | 'rashifal' | 'numerology' | 'dosh_upay' | 'vastu' | 'palmistry',
  language: 'hi' | 'en'
): string {
  const trimmed = (raw || '').trim();
  const isDefault = !trimmed || trimmed === DEFAULT_VIDEO_DESIGN_PREFERENCES.ctaSubscribeSub;
  if (!isDefault) return trimmed;
  if (language === 'hi') {
    if (contentType === 'panchang') return 'दैनिक पंचांग के लिए';
    if (contentType === 'numerology') return 'दैनिक अंक ज्योतिष के लिए';
    if (contentType === 'dosh_upay') return 'दैनिक दोष एवं उपाय के लिए';
    if (contentType === 'vastu') return 'दैनिक वास्तु नियम के लिए';
    if (contentType === 'palmistry') return 'दैनिक हस्तरेखा रहस्य के लिए';
    return 'दैनिक राशिफल के लिए';
  }
  if (contentType === 'panchang') return 'for Daily Panchang';
  if (contentType === 'numerology') return 'for Daily Numerology';
  if (contentType === 'dosh_upay') return 'for Daily Dosh & Upay';
  if (contentType === 'vastu') return 'for Daily Vastu Rules';
  if (contentType === 'palmistry') return 'for Daily Hand Secrets';
  return 'for Daily Horoscope';
}

function buildPanchangSidebarRows(
  panchang: DailyPanchangResult,
  language: 'hi' | 'en'
): BroadcastReelMeta['panchangRows'] {
  const sunriseAmPm = formatAmPmTime(panchang.sunriseLocal);
  const sunsetAmPm = formatAmPmTime(panchang.sunsetLocal);
  const rahuAmPm = `${formatAmPmTime(panchang.rahuKaal.startLocal)} – ${formatAmPmTime(panchang.rahuKaal.endLocal)}`;
  const gulikaAmPm = `${formatAmPmTime(panchang.gulikaKaal.startLocal)} – ${formatAmPmTime(panchang.gulikaKaal.endLocal)}`;
  const abhijitAmPm = panchang.abhijitMuhurat.available
    ? `${formatAmPmTime(panchang.abhijitMuhurat.startLocal)} – ${formatAmPmTime(panchang.abhijitMuhurat.endLocal)}`
    : language === 'hi'
      ? 'बुधवार वर्जित'
      : 'Wed Caution';

  return [
    {
      icon: 'moon',
      label: language === 'hi' ? 'तिथि' : 'Tithi',
      value: language === 'hi' ? `${panchang.tithi.pakshaHindi} ${panchang.tithi.hindi}` : `${panchang.tithi.paksha} ${panchang.tithi.name}`,
    },
    {
      icon: 'star',
      label: language === 'hi' ? 'नक्षत्र' : 'Nakshatra',
      value: language === 'hi' ? panchang.nakshatra.hindi : panchang.nakshatra.name,
    },
    {
      icon: 'lotus',
      label: language === 'hi' ? 'योग' : 'Yoga',
      value: language === 'hi' ? (panchang.yoga.hindi || panchang.yoga.name) : panchang.yoga.name,
    },
    {
      icon: 'namaste',
      label: language === 'hi' ? 'करण' : 'Karana',
      value: language === 'hi' ? (panchang.karana.hindi || panchang.karana.name) : panchang.karana.name,
    },
    {
      icon: 'sunrise',
      label: language === 'hi' ? 'सूर्योदय' : 'Sunrise',
      value: sunriseAmPm,
    },
    {
      icon: 'sunset',
      label: language === 'hi' ? 'सूर्यास्त' : 'Sunset',
      value: sunsetAmPm,
    },
    {
      icon: 'rahu',
      label: language === 'hi' ? 'राहु काल' : 'Rahu Kaal',
      value: rahuAmPm,
    },
    {
      icon: 'gulika',
      label: language === 'hi' ? 'गुलिक काल' : 'Gulika',
      value: gulikaAmPm,
    },
    {
      icon: 'kalash',
      label: language === 'hi' ? 'अभिजीत' : 'Abhijit',
      value: abhijitAmPm,
    },
  ];
}

export const THREE_RASHI_PRESET_GROUPS: ReadonlyArray<[string, string, string]> = [
  ['mesh', 'vrishabh', 'mithun'],
  ['kark', 'singh', 'kanya'],
  ['tula', 'vrishchik', 'dhanu'],
  ['makar', 'kumbh', 'meen'],
];

const RULER_HINDI_MAP: Record<string, string> = {
  Mars: 'मंगल',
  Venus: 'शुक्र',
  Mercury: 'बुध',
  Moon: 'चंद्रमा',
  Sun: 'सूर्य',
  Jupiter: 'बृहस्पति',
  Saturn: 'शनि',
  Rahu: 'राहु',
  Ketu: 'केतु',
};

function getRulerLabel(ruler: string, language: 'hi' | 'en'): string {
  if (language === 'hi') {
    return `स्वामी: ${RULER_HINDI_MAP[ruler] || ruler}`;
  }
  return `Ruler: ${ruler}`;
}

export function resolveTripleRashiSlugs(inputSlugs?: string[], batchIndex = 0): [string, string, string] {
  const validSlugs = new Set<string>(RASHIS.map((r) => r.slug));
  const cleaned: string[] = [];
  for (const s of inputSlugs || []) {
    const norm = s.trim().toLowerCase();
    if (validSlugs.has(norm) && !cleaned.includes(norm)) {
      cleaned.push(norm);
    }
    if (cleaned.length === 3) break;
  }
  const fallbackPreset = THREE_RASHI_PRESET_GROUPS[Math.abs(batchIndex) % THREE_RASHI_PRESET_GROUPS.length];
  for (const s of fallbackPreset) {
    if (cleaned.length >= 3) break;
    if (!cleaned.includes(s)) cleaned.push(s);
  }
  for (const r of RASHIS) {
    if (cleaned.length >= 3) break;
    if (!cleaned.includes(r.slug)) cleaned.push(r.slug);
  }
  return [cleaned[0], cleaned[1], cleaned[2]];
}

export async function buildRichSlidesForContent(
  db: AppDb,
  params: {
    date: string;
    locationId?: string;
    contentType: 'panchang' | 'rashifal' | 'numerology' | 'dosh_upay' | 'vastu' | 'palmistry';
    signOrNumber: string;
    language: 'hi' | 'en';
    slideDurationSec?: number;
    rashiMode?: 'single' | 'triple';
    tripleSigns?: string[];
    batchIndex?: number;
    claimHook?: boolean;
    hookPhraseId?: number | null;
    excludeHookPhraseIds?: Set<number>;
    brandCategoryId?: number | null;
    brandGroupId?: number | null;
    brandIdentity?: BrandIdentity | null;
  }
): Promise<{
  title: string;
  slides: VideoSlideSpec[];
  subtitlesSrt?: string;
  defaultCaption: string;
  defaultHashtags: string;
  hookInfo?: {
    phraseId: number | null;
    phraseKey: string;
    hookText: string;
    freshCount: number;
    totalPool: number;
  };
}> {
  const loc = await getLocationById(db, params.locationId);
  const identity =
    params.brandIdentity ||
    (params.brandGroupId ? await getBrandIdentityForGroup(db, params.brandGroupId) : resolveBrandIdentity(null));

  if (params.contentType === 'dosh_upay') {
    const built = await buildDoshUpayVideoSlides(db, {
      brandGroupId: params.brandGroupId,
      identity,
      date: params.date,
      locationName: loc.name,
      language: params.language,
      signOrNumber: params.signOrNumber,
      claimHook: params.claimHook,
    });
    return {
      title: built.title,
      slides: built.slides,
      defaultCaption: appendFullDisclaimer(built.defaultCaption),
      defaultHashtags: built.defaultHashtags,
      hookInfo: {
        phraseId: built.hookInfo.phraseId,
        phraseKey: built.hookInfo.phraseKey,
        hookText: built.hookInfo.hookText,
        freshCount: built.hookInfo.freshCount,
        totalPool: built.hookInfo.totalPool,
      },
    };
  }

  if (params.contentType === 'vastu') {
    const built = await buildVastuVideoSlides(db, {
      brandGroupId: params.brandGroupId,
      identity,
      date: params.date,
      locationName: loc.name,
      language: params.language,
      signOrNumber: params.signOrNumber,
      claimHook: params.claimHook,
    });
    return {
      title: built.title,
      slides: built.slides,
      defaultCaption: appendFullDisclaimer(built.defaultCaption),
      defaultHashtags: built.defaultHashtags,
      hookInfo: {
        phraseId: built.hookInfo.phraseId,
        phraseKey: built.hookInfo.phraseKey,
        hookText: built.hookInfo.hookText,
        freshCount: built.hookInfo.freshCount,
        totalPool: built.hookInfo.totalPool,
      },
    };
  }

  if (params.contentType === 'palmistry') {
    const built = await buildPalmistryVideoSlides(db, {
      brandGroupId: params.brandGroupId,
      identity,
      date: params.date,
      locationName: loc.name,
      language: params.language,
      signOrNumber: params.signOrNumber,
      claimHook: params.claimHook,
    });
    return {
      title: built.title,
      slides: built.slides as unknown as VideoSlideSpec[],
      defaultCaption: appendFullDisclaimer(built.defaultCaption),
      defaultHashtags: built.defaultHashtags,
      hookInfo: {
        phraseId: built.hookInfo.phraseId ?? 0,
        phraseKey: built.hookInfo.phraseKey,
        hookText: built.hookInfo.hookText,
        freshCount: built.hookInfo.freshCount,
        totalPool: built.hookInfo.totalPool,
      },
    };
  }

  const panchang = await getOrComputeDailyAstronomy(db, params.date, loc.id);
  const designPrefs = {
    ...DEFAULT_VIDEO_DESIGN_PREFERENCES,
    ...(await getAppSetting<Partial<VideoDesignPreferences>>(db, 'videoDesign', {})),
  };
  const resolvedCtaTagline = identity.ctaTagline
    ? resolveBroadcastCtaTagline(identity.ctaTagline, params.language)
    : resolveBroadcastCtaTagline(designPrefs.ctaTagline, params.language);
  const resolvedCtaSubscribeText = params.brandGroupId
    ? identity.ctaSubscribeLabel || 'FOLLOW'
    : designPrefs.ctaSubscribeLabel || 'SUBSCRIBE';
  const resolvedCtaSubscribeSub = (ct: 'panchang' | 'rashifal' | 'numerology' | 'dosh_upay' | 'vastu' | 'palmistry') =>
    identity.ctaSubscribeSub
      ? identity.ctaSubscribeSub
      : resolveBroadcastSubscribeSub(designPrefs.ctaSubscribeSub, ct, params.language);
  const panchangRows = buildPanchangSidebarRows(panchang, params.language);
  const dateLabel = formatBroadcastDateLabel(params.date);
  const weekdayLabel = params.language === 'hi' ? panchang.vara.hindi : panchang.vara.name;
  const dur = Math.max(2, Math.min(12, params.slideDurationSec ?? 4));
  const slides: VideoSlideSpec[] = [];
  let title = `${identity.brandWordmark} ${params.contentType} (${params.date})`;
  let subtitlesSrt: string | undefined;
  let defaultCaption = '';
  let defaultHashtags = buildBrandHashtags(['#VedicAstrology', '#Panchang', '#Rashifal'], identity);
  let hookInfo:
    | {
        phraseId: number | null;
        phraseKey: string;
        hookText: string;
        freshCount: number;
        totalPool: number;
      }
    | undefined;

  if (params.contentType === 'panchang') {
    title =
      params.language === 'hi'
        ? `${params.date} दैनिक वैदिक पंचांग — ${loc.name}`
        : `${params.date} Daily Vedic Panchang — ${loc.name}`;
    const contentRow = await db.get<{ script: string; captions_json?: string; generation_manifest?: string }>(
      `SELECT script, captions_json, generation_manifest FROM daily_content
       WHERE date = ? AND location_id = ? AND content_type = 'panchang' AND zodiac_or_number = 'daily' AND language = ?`,
      [params.date, loc.id, params.language]
    );

    if (contentRow?.generation_manifest) {
      try {
        const mf = JSON.parse(contentRow.generation_manifest) as { subtitlesSrt?: string };
        if (mf.subtitlesSrt) subtitlesSrt = mf.subtitlesSrt;
      } catch {
        // ignore parse error
      }
    }

    const sunrise = panchang.sunriseLocal.slice(0, 5);
    const sunset = panchang.sunsetLocal.slice(0, 5);
    const rahuStr = `${panchang.rahuKaal.startLocal.slice(0, 5)}–${panchang.rahuKaal.endLocal.slice(0, 5)}`;
    const abhijitStr = panchang.abhijitMuhurat.available
      ? `${panchang.abhijitMuhurat.startLocal.slice(0, 5)}–${panchang.abhijitMuhurat.endLocal.slice(0, 5)}`
      : params.language === 'hi'
        ? 'बुधवार (वर्जित)'
        : 'Wed Caution';

    const panchangHookPick = await selectUniquePhrase(db, {
      language: params.language,
      category: 'hook',
      seedHex: crypto.createHash('sha256').update(`${params.date}_${loc.id}_panchang_${params.language}_${params.batchIndex ?? 0}_${params.brandGroupId ?? 'global'}`).digest('hex'),
      referenceDateStr: params.date,
      alreadyChosenHashes: new Set<string>(),
      brandCategoryId: params.brandCategoryId ?? null,
      brandGroupId: params.brandGroupId ?? null,
    });
    if (panchangHookPick.phrase) {
      hookInfo = {
        phraseId: panchangHookPick.phrase.id,
        phraseKey: panchangHookPick.phrase.phrase_key,
        hookText: panchangHookPick.phrase.text,
        freshCount: panchangHookPick.totalCandidates - panchangHookPick.blockedCooldownCount,
        totalPool: panchangHookPick.totalCandidates,
      };
    }

    // Stage 1: Opening Frame
    slides.push({
      stage: 'opening',
      kicker: `${params.date} · ${loc.name}`,
      badgeText: params.language === 'hi' ? 'दैनिक पंचांग' : 'Daily Panchang',
      signOrNumber: 'panchang',
      heroNumber: `${panchang.moonPhasePercent}%`,
      heroNumberLabel: params.language === 'hi' ? 'चंद्र कला' : 'Moon Illumination',
      headline: params.language === 'hi' ? `${panchang.vara.hindi} · ${panchang.tithi.hindi}` : `${panchang.vara.name} · ${panchang.tithi.name}`,
      bodyText:
        params.language === 'hi'
          ? `${panchang.tithi.pakshaHindi} ${panchang.tithi.hindi} तिथि एवं ${panchang.nakshatra.hindi} नक्षत्र (चरण ${panchang.nakshatra.pada})। चंद्र राशि ${panchang.chandraRashi.hindi}।`
          : `${panchang.tithi.paksha} ${panchang.tithi.name} Tithi with ${panchang.nakshatra.name} Nakshatra (Pada ${panchang.nakshatra.pada}). Moon transits ${panchang.chandraRashi.sanskrit}.`,
      narrationText:
        params.language === 'hi'
          ? `${panchangHookPick.phrase ? `${panchangHookPick.phrase.text} ` : ''}आज ${params.date}, ${loc.name} का वैदिक पंचांग — ${panchang.vara.hindi}, ${panchang.tithi.pakshaHindi} ${panchang.tithi.hindi} तिथि और ${panchang.nakshatra.hindi} नक्षत्र है।`
          : `${panchangHookPick.phrase ? `${panchangHookPick.phrase.text} ` : ''}Today's Vedic Panchang for ${params.date} in ${loc.name}: ${panchang.vara.name}, ${panchang.tithi.paksha} ${panchang.tithi.name} Tithi.`,
      highlightRing: {
        label: params.language === 'hi' ? 'चंद्र कला' : 'Moon Illumination',
        value: `${panchang.moonPhasePercent}%`,
        percent: Math.max(8, panchang.moonPhasePercent),
      },
      metrics: [
        { label: params.language === 'hi' ? 'सूर्योदय' : 'Sunrise', value: sunrise },
        { label: params.language === 'hi' ? 'सूर्यास्त' : 'Sunset', value: sunset },
        { label: params.language === 'hi' ? 'राहुकाल' : 'Rahu Kaal', value: rahuStr },
      ],
      durationSec: dur,
    });

    // Stage 2: Main Content
    slides.push({
      stage: 'main',
      kicker: params.language === 'hi' ? 'पंचांग अंग एवं ग्रह स्थिति' : 'Panchang Elements & Transit',
      badgeText: params.language === 'hi' ? 'मुख्य पंचांग' : 'Core Panchang',
      signOrNumber: 'panchang',
      heroNumber: String(panchang.nakshatra.pada),
      heroNumberLabel: params.language === 'hi' ? 'नक्षत्र चरण' : 'Nakshatra Pada',
      headline:
        params.language === 'hi'
          ? `${panchang.nakshatra.hindi} नक्षत्र · ${panchang.yoga.hindi || panchang.yoga.name} योग`
          : `${panchang.nakshatra.name} · ${panchang.yoga.name} Yoga`,
      bodyText:
        params.language === 'hi'
          ? `करण: ${panchang.karana.hindi || panchang.karana.name}। सूर्य राशि: ${panchang.suryaRashi.hindi} तथा चंद्र राशि: ${panchang.chandraRashi.hindi}। लाहिरी अयनांश ${panchang.ayanamsa.toFixed(2)}°।`
          : `Karana: ${panchang.karana.name}. Sun transits ${panchang.suryaRashi.sanskrit} and Moon transits ${panchang.chandraRashi.sanskrit}. Lahiri Ayanamsa ${panchang.ayanamsa.toFixed(2)}°.`,
      narrationText:
        params.language === 'hi'
          ? `आज का योग ${panchang.yoga.hindi || panchang.yoga.name} और करण ${panchang.karana.hindi || panchang.karana.name} है। सूर्य ${panchang.suryaRashi.hindi} तथा चंद्र ${panchang.chandraRashi.hindi} में स्थित हैं।`
          : `Today's Yoga is ${panchang.yoga.name} and Karana is ${panchang.karana.name}.`,
      metrics: [
        { label: params.language === 'hi' ? 'सूर्य राशि' : 'Sun Sign', value: params.language === 'hi' ? panchang.suryaRashi.hindi : panchang.suryaRashi.sanskrit },
        { label: params.language === 'hi' ? 'चंद्र राशि' : 'Moon Sign', value: params.language === 'hi' ? panchang.chandraRashi.hindi : panchang.chandraRashi.sanskrit },
        { label: 'Ayanamsa', value: `${panchang.ayanamsa.toFixed(2)}°` },
      ],
      durationSec: dur,
    });

    // Stage 3: Info Cards
    slides.push({
      stage: 'info',
      kicker: params.language === 'hi' ? 'शुभ-अशुभ मुहूर्त तालिका' : 'Auspicious & Caution Windows',
      badgeText: params.language === 'hi' ? 'मुहूर्त विवरण' : 'Muhurat Cards',
      signOrNumber: 'panchang',
      headline: params.language === 'hi' ? 'दैनिक शुभ समय एवं राहुकाल' : 'Daily Muhurat & Rahu Kaal',
      bodyText:
        params.language === 'hi'
          ? `अभिजीत मुहूर्त (${abhijitStr}) शुभ कार्यों के लिए श्रेष्ठ है। राहुकाल (${rahuStr}) में नए वित्तीय निर्णय टालें।`
          : `Abhijit Muhurat (${abhijitStr}) favors auspicious starts. Pause major financial launches during Rahu Kaal (${rahuStr}).`,
      narrationText:
        params.language === 'hi'
          ? `सूर्योदय ${sunrise} और सूर्यास्त ${sunset} बजे होगा। शुभ अभिजीत मुहूर्त ${abhijitStr} तथा राहुकाल ${rahuStr} रहेगा।`
          : `Sunrise is at ${sunrise} and Sunset at ${sunset}. Abhijit Muhurat runs ${abhijitStr}.`,
      metrics: [
        { label: params.language === 'hi' ? 'अभिजीत' : 'Abhijit', value: abhijitStr },
        { label: params.language === 'hi' ? 'राहुकाल' : 'Rahu Kaal', value: rahuStr },
        { label: params.language === 'hi' ? 'सूर्योदय' : 'Sunrise', value: sunrise },
        { label: params.language === 'hi' ? 'सूर्यास्त' : 'Sunset', value: sunset },
      ],
      durationSec: dur,
    });

    // Stage 4: Closing Frame
    slides.push({
      stage: 'closing',
      kicker: `${params.date} · ${identity.websiteLabel}`,
      badgeText: params.language === 'hi' ? 'शुभ संकल्प' : 'Daily Blessing',
      signOrNumber: 'panchang',
      heroNumber: abhijitStr.includes('–') ? abhijitStr.split('–')[0] : sunrise,
      heroNumberLabel: params.language === 'hi' ? 'शुभ मुहूर्त' : 'Muhurat',
      headline: params.language === 'hi' ? 'आपका दिन मंगलमय एवं सफल रहे' : 'May Your Day Be Auspicious',
      bodyText:
        params.language === 'hi'
          ? `आज के ${panchang.tithi.hindi} एवं ${panchang.nakshatra.hindi} के संयोग में धैर्य और शुभ कर्म से उन्नति प्राप्त करें।`
          : `Align your actions with today's ${panchang.tithi.name} Tithi and ${panchang.nakshatra.name} Nakshatra energy.`,
      narrationText:
        params.language === 'hi'
          ? `दैनिक पंचांग एवं मुहूर्त मार्गदर्शन के लिए ${identity.brandWordmark} चैनल को फॉलो करें। आपका दिन शुभ हो।`
          : `Follow ${identity.brandWordmark} for authentic daily Vedic Panchang updates.`,
      closingMessage:
        params.language === 'hi'
          ? `दैनिक वैदिक पंचांग एवं राशिफल के लिए ${identity.websiteLabel} से जुड़ें।`
          : `Follow ${identity.websiteLabel} for daily Vedic Panchang & Muhurat insights.`,
      metrics: [
        { label: params.language === 'hi' ? 'तिथि' : 'Tithi', value: params.language === 'hi' ? panchang.tithi.hindi : panchang.tithi.name },
        { label: params.language === 'hi' ? 'नक्षत्र' : 'Nakshatra', value: params.language === 'hi' ? panchang.nakshatra.hindi : panchang.nakshatra.name },
      ],
      durationSec: dur,
    });

    const panchangBroadcastMeta: BroadcastReelMeta = {
      contentType: 'panchang',
      dateLabel,
      weekdayLabel,
      titleTop: params.language === 'hi' ? 'दैनिक' : 'Daily',
      titleMain: params.language === 'hi' ? 'पंचांग' : 'Panchang',
      titleAmp: params.language === 'hi' ? 'एवं मुहूर्त' : '& Muhurat',
      titleTagline: params.language === 'hi' ? 'जानें अपना दिन · संवारें जीवन' : 'Know Your Day · Align Your Life',
      panchangHeader: params.language === 'hi' ? 'आज का पंचांग' : "Today's Panchang",
      panchangRows,
      emblemKey: 'panchang',
      emblemCaption: params.language === 'hi' ? 'दैनिक पंचांग' : 'Daily Panchang',
      featureTitle: params.language === 'hi' ? 'आज का विशेष मुहूर्त एवं फल' : 'Daily Muhurat & Guidance',
      guidanceText:
        params.language === 'hi'
          ? `आज ${panchang.vara.hindi}, ${panchang.tithi.pakshaHindi} ${panchang.tithi.hindi} एवं ${panchang.nakshatra.hindi} नक्षत्र है। शुभ अभिजीत मुहूर्त (${abhijitStr}) कार्यों की प्रगति के लिए उत्तम है। राहुकाल (${rahuStr}) में बड़े निर्णयों पर नियंत्रण रखें।`
          : `Today features ${panchang.tithi.paksha} ${panchang.tithi.name} Tithi with ${panchang.nakshatra.name} Nakshatra. Abhijit Muhurat (${abhijitStr}) supports steady career growth. Exercise clarity during Rahu Kaal (${rahuStr}).`,
      remedyLabel: params.language === 'hi' ? 'उपाय' : 'Remedy',
      remedyText:
        params.language === 'hi'
          ? `आज प्रातः सूर्य अर्घ्य दें और शुभ मुहूर्त (${abhijitStr}) में नया कार्य प्रारंभ करें।`
          : `Offer morning gratitude and start important initiatives inside ${abhijitStr}.`,
      luckyPrimaryLabel: params.language === 'hi' ? 'सूर्य राशि' : 'Sun Sign',
      luckyPrimaryValue: params.language === 'hi' ? panchang.suryaRashi.hindi : panchang.suryaRashi.sanskrit,
      luckySecondaryLabel: params.language === 'hi' ? 'चंद्र राशि' : 'Moon Sign',
      luckySecondaryValue: params.language === 'hi' ? panchang.chandraRashi.hindi : panchang.chandraRashi.sanskrit,
      ctaTagline: resolvedCtaTagline,
      ctaSubscribeText: resolvedCtaSubscribeText,
      ctaSubscribeSub: resolvedCtaSubscribeSub('panchang'),
      showSubscribeCta: designPrefs.showSubscribeCta !== false,
      brandWordmark: identity.brandWordmark,
      brandWebsite: identity.websiteLabel,
      brandHandle: identity.handleLabel,
    };

    for (const s of slides) {
      s.broadcastMeta = panchangBroadcastMeta;
    }

    defaultCaption =
      params.language === 'hi'
        ? `${panchangHookPick.phrase ? `${panchangHookPick.phrase.text}\n\n` : ''}${params.date} दैनिक पंचांग (${loc.name}) — ${panchang.tithi.pakshaHindi} ${panchang.tithi.hindi}, ${panchang.nakshatra.hindi} नक्षत्र | सूर्योदय ${sunrise}, राहुकाल ${rahuStr}`
        : `${panchangHookPick.phrase ? `${panchangHookPick.phrase.text}\n\n` : ''}${params.date} Vedic Panchang (${loc.name}) — ${panchang.tithi.name} Tithi, ${panchang.nakshatra.name} Nakshatra | Sunrise ${sunrise}, Rahu Kaal ${rahuStr}`;
    defaultHashtags = buildBrandHashtags(['#Panchang', '#VedicPanchang', '#AajKaPanchang', '#RahuKaal'], identity);
  } else if (params.contentType === 'numerology') {
    const num = Math.max(1, Math.min(9, Number(params.signOrNumber.replace('mulank-', '')) || 1));
    const allNum = generateDailyNumerologyAll(params.date);
    const item = allNum.numbers[num - 1];
    title =
      params.language === 'hi'
        ? `${params.date} मूलांक ${num} अंक ज्योतिष (${item.rulingPlanetHindi})`
        : `${params.date} Mulank ${num} Numerology (${item.rulingPlanet})`;

    const numHookPick = await selectUniquePhrase(db, {
      language: params.language,
      category: 'hook',
      seedHex: crypto.createHash('sha256').update(`${params.date}_${loc.id}_mulank-${num}_${params.language}_${params.brandGroupId ?? 'global'}`).digest('hex'),
      referenceDateStr: params.date,
      alreadyChosenHashes: new Set<string>(),
      brandCategoryId: params.brandCategoryId ?? null,
      brandGroupId: params.brandGroupId ?? null,
    });
    if (numHookPick.phrase) {
      hookInfo = {
        phraseId: numHookPick.phrase.id,
        phraseKey: numHookPick.phrase.phrase_key,
        hookText: numHookPick.phrase.text,
        freshCount: numHookPick.totalCandidates - numHookPick.blockedCooldownCount,
        totalPool: numHookPick.totalCandidates,
      };
    }

    // Stage 1: Opening Frame
    slides.push({
      stage: 'opening',
      kicker: `${params.date} · Universal Day ${allNum.universalDayNumber}`,
      badgeText: params.language === 'hi' ? `मूलांक ${num}` : `Mulank ${num}`,
      signOrNumber: `mulank-${num}`,
      heroNumber: String(num),
      heroNumberLabel: params.language === 'hi' ? 'मूलांक' : 'Mulank',
      headline: params.language === 'hi' ? `मूलांक ${num} · ${item.rulingPlanetHindi} स्वामी` : `Mulank ${num} · ${item.rulingPlanet}`,
      bodyText: params.language === 'hi' ? item.dailyFocusHi : item.dailyFocusEn,
      narrationText:
        params.language === 'hi'
          ? `${numHookPick.phrase ? `${numHookPick.phrase.text} ` : `नमस्कार। `}आज ${params.date}, मूलांक ${num} का दैनिक अंक ज्योतिष। आपके स्वामी ग्रह ${item.rulingPlanetHindi} हैं और आज सामंजस्य ${item.harmonyScore} प्रतिशत है।`
          : `${numHookPick.phrase ? `${numHookPick.phrase.text} ` : ''}Welcome to ${identity.brandWordmark} Daily Numerology for Mulank ${num}. Ruling planet is ${item.rulingPlanet} with ${item.harmonyScore} percent harmony.`,
      highlightRing: {
        label: params.language === 'hi' ? 'सामंजस्य' : 'Harmony',
        value: `${item.harmonyScore}%`,
        percent: item.harmonyScore,
      },
      metrics: [
        { label: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #', value: String(item.luckyNumber) },
        { label: params.language === 'hi' ? 'शुभ रंग' : 'Color', value: params.language === 'hi' ? item.luckyColorHi : item.luckyColorEn },
        { label: params.language === 'hi' ? 'सार्वभौमिक अंक' : 'Day #', value: String(allNum.universalDayNumber) },
      ],
      durationSec: dur,
    });

    // Stage 2: Main Content
    slides.push({
      stage: 'main',
      kicker: params.language === 'hi' ? 'दैनिक अंक विश्लेषण' : 'Daily Numerology Focus',
      badgeText: params.language === 'hi' ? 'मुख्य मार्गदर्शन' : 'Core Guidance',
      signOrNumber: `mulank-${num}`,
      heroNumber: `${item.harmonyScore}%`,
      heroNumberLabel: params.language === 'hi' ? 'सामंजस्य' : 'Harmony',
      headline: params.language === 'hi' ? 'करियर एवं कार्यक्षेत्र दिशा' : 'Career & Daily Direction',
      bodyText: params.language === 'hi' ? item.careerGuidanceHi : item.careerGuidanceEn,
      narrationText:
        params.language === 'hi'
          ? joinSentences(item.dailyFocusHi, item.careerGuidanceHi, 'hi')
          : joinSentences(item.dailyFocusEn, item.careerGuidanceEn, 'en'),
      metrics: [
        { label: params.language === 'hi' ? 'स्वामी ग्रह' : 'Ruler', value: params.language === 'hi' ? item.rulingPlanetHindi : item.rulingPlanet },
        { label: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #', value: String(item.luckyNumber) },
      ],
      durationSec: dur,
    });

    // Stage 3: Info Cards
    slides.push({
      stage: 'info',
      kicker: params.language === 'hi' ? 'आर्थिक एवं व्यक्तिगत संतुलन' : 'Finance & Relationships',
      badgeText: params.language === 'hi' ? 'अंक विवरण' : 'Key Metrics',
      signOrNumber: `mulank-${num}`,
      headline: params.language === 'hi' ? 'वित्त, संबंध एवं ऊर्जा' : 'Wealth, Bonds & Vitality',
      bodyText:
        params.language === 'hi'
          ? `${item.financeGuidanceHi} ${item.relationshipGuidanceHi}`
          : `${item.financeGuidanceEn} ${item.relationshipGuidanceEn}`,
      narrationText:
        params.language === 'hi'
          ? `${item.financeGuidanceHi} ${item.relationshipGuidanceHi}`
          : `${item.financeGuidanceEn} ${item.relationshipGuidanceEn}`,
      metrics: [
        { label: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #', value: String(item.luckyNumber) },
        { label: params.language === 'hi' ? 'शुभ रंग' : 'Color', value: params.language === 'hi' ? item.luckyColorHi : item.luckyColorEn },
        { label: params.language === 'hi' ? 'सामंजस्य' : 'Harmony', value: `${item.harmonyScore}/100` },
      ],
      durationSec: dur,
    });

    // Stage 4: Closing Frame
    slides.push({
      stage: 'closing',
      kicker: params.language === 'hi' ? 'उपाय एवं सावधानी' : 'Remedy & Mindful Caution',
      badgeText: params.language === 'hi' ? 'शुभ संदेश' : 'Closing Note',
      signOrNumber: `mulank-${num}`,
      heroNumber: String(item.luckyNumber),
      heroNumberLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
      headline: params.language === 'hi' ? 'सुझाया गया कार्य एवं सावधानी' : 'Suggested Activity & Caution',
      bodyText:
        params.language === 'hi'
          ? `${item.suggestedActivityHi} सावधानी: ${item.cautionHi}`
          : `${item.suggestedActivityEn} Caution: ${item.cautionEn}`,
      narrationText:
        params.language === 'hi'
          ? `${item.suggestedActivityHi} सावधानी: ${item.cautionHi} ${identity.brandWordmark} चैनल को फॉलो करें।`
          : `${item.suggestedActivityEn} Caution: ${item.cautionEn} Follow ${identity.brandWordmark}.`,
      closingMessage:
        params.language === 'hi'
          ? `शुभ रंग ${item.luckyColorHi} धारण करें · ${identity.websiteLabel}`
          : `Wear ${item.luckyColorEn} accents today · ${identity.websiteLabel}`,
      metrics: [
        { label: params.language === 'hi' ? 'शुभ रंग' : 'Lucky Color', value: params.language === 'hi' ? item.luckyColorHi : item.luckyColorEn },
        { label: params.language === 'hi' ? 'सामंजस्य' : 'Harmony', value: `${item.harmonyScore}%` },
      ],
      durationSec: dur,
    });

    const numerologyBroadcastMeta: BroadcastReelMeta = {
      contentType: 'numerology',
      dateLabel,
      weekdayLabel,
      titleTop: params.language === 'hi' ? 'दैनिक' : 'Daily',
      titleMain: params.language === 'hi' ? 'पंचांग' : 'Panchang',
      titleAmp: params.language === 'hi' ? 'एवं अंक ज्योतिष' : '& Numerology',
      titleTagline: params.language === 'hi' ? 'जानें अपना दिन · संवारें जीवन' : 'Know Your Day · Align Your Life',
      panchangHeader: params.language === 'hi' ? 'आज का पंचांग' : "Today's Panchang",
      panchangRows,
      emblemKey: `mulank-${num}`,
      emblemCaption: params.language === 'hi' ? `मूलांक ${num} · ${item.rulingPlanetHindi}` : `Mulank ${num} · ${item.rulingPlanet}`,
      featureTitle: params.language === 'hi' ? 'आज का अंक ज्योतिष' : 'Daily Numerology',
      guidanceText:
        params.language === 'hi'
          ? joinSentences(item.dailyFocusHi, item.careerGuidanceHi, 'hi')
          : joinSentences(item.dailyFocusEn, item.careerGuidanceEn, 'en'),
      remedyLabel: params.language === 'hi' ? 'उपाय' : 'Remedy',
      remedyText: params.language === 'hi' ? item.suggestedActivityHi : item.suggestedActivityEn,
      luckyPrimaryLabel: params.language === 'hi' ? 'शुभ रंग' : 'Lucky Color',
      luckyPrimaryValue: params.language === 'hi' ? item.luckyColorHi : item.luckyColorEn,
      luckySecondaryLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
      luckySecondaryValue: String(item.luckyNumber),
      ctaTagline: resolvedCtaTagline,
      ctaSubscribeText: resolvedCtaSubscribeText,
      ctaSubscribeSub: resolvedCtaSubscribeSub('numerology'),
      showSubscribeCta: designPrefs.showSubscribeCta !== false,
      brandWordmark: identity.brandWordmark,
      brandWebsite: identity.websiteLabel,
      brandHandle: identity.handleLabel,
    };

    for (const s of slides) {
      s.broadcastMeta = numerologyBroadcastMeta;
    }

    defaultCaption = `${numHookPick.phrase ? `${numHookPick.phrase.text}\n\n` : ''}${title} — ${params.language === 'hi' ? item.dailyFocusHi : item.dailyFocusEn}`;
    defaultHashtags = buildBrandHashtags(['#Numerology', `#Mulank${num}`], identity);
  } else if (params.contentType === 'rashifal' && params.rashiMode === 'triple') {
    const slugs = resolveTripleRashiSlugs(params.tripleSigns, params.batchIndex ?? 0);
    const weights = await getAppSetting<ScoringWeightsConfig>(db, 'scoringWeights', DEFAULT_SCORING_WEIGHTS);
    const rashiList = slugs.map((slug) => {
      const signMeta = RASHIS.find((r) => r.slug === slug) || RASHIS[0];
      return generateDailyRashifalForSign(signMeta.index, panchang, weights);
    });
    const rankedByScore = [...rashiList].sort((a, b) => b.scores.overall.score - a.scores.overall.score);
    const topSign = rankedByScore[0];
    const signsLabel =
      params.language === 'hi'
        ? rashiList.map((r) => r.hindiName).join(', ')
        : rashiList.map((r) => r.name).join(', ');
    const seedHex = crypto
      .createHash('sha256')
      .update(`${params.date}_${loc.id}_${slugs.join('_')}_${params.language}`)
      .digest('hex');

    const hookPick = await pickUniqueThreeRashiHook(db, {
      date: params.date,
      language: params.language,
      signsLabel,
      topSignLabel: params.language === 'hi' ? topSign.hindiName : topSign.name,
      varaLabel: params.language === 'hi' ? panchang.vara.hindi : panchang.vara.name,
      nakshatraLabel: params.language === 'hi' ? panchang.nakshatra.hindi : panchang.nakshatra.name,
      tithiLabel: params.language === 'hi' ? panchang.tithi.hindi : panchang.tithi.name,
      chandraRashiLabel: params.language === 'hi' ? panchang.chandraRashi.hindi : panchang.chandraRashi.sanskrit,
      batchIndex: params.batchIndex ?? 0,
      seedHex,
      claim: params.claimHook,
      preferredPhraseId: params.hookPhraseId,
      excludePhraseIds: params.excludeHookPhraseIds,
      brandCategoryId: params.brandCategoryId ?? null,
      brandGroupId: params.brandGroupId ?? null,
    });
    hookInfo = {
      phraseId: hookPick.phraseId,
      phraseKey: hookPick.phraseKey,
      hookText: hookPick.hookText,
      freshCount: hookPick.freshCount,
      totalPool: hookPick.totalPool,
    };

    const panchangSummaryPill =
      params.language === 'hi'
        ? `${panchang.vara.hindi} • ${panchang.tithi.pakshaHindi} ${panchang.tithi.hindi} • ${panchang.nakshatra.hindi} नक्षत्र`
        : `${panchang.vara.name} • ${panchang.tithi.paksha} ${panchang.tithi.name} • ${panchang.nakshatra.name}`;

    const multiSigns = rashiList.map((r) => ({
      slug: r.slug,
      label: params.language === 'hi' ? `${r.hindiName} राशि` : r.name,
      rulerLabel: getRulerLabel(r.rulingPlanet, params.language),
      score: r.scores.overall.score,
      luckyColor: params.language === 'hi' ? r.luckyAttributes.luckyColorHi : r.luckyAttributes.luckyColorEn,
      luckyNumber:
        params.language === 'hi'
          ? `अंक ${r.luckyAttributes.luckyNumber}`
          : `#${r.luckyAttributes.luckyNumber}`,
      horaWindow: r.luckyAttributes.luckyTimeWindowLocal,
    }));

    title =
      params.language === 'hi'
        ? `${rashiList.map((r) => r.hindiName).join(' • ')} दैनिक राशिफल ${params.date}`
        : `${rashiList.map((r) => r.name).join(' • ')} Daily Horoscope ${params.date}`;

    const commonMetaBase = {
      contentType: 'rashifal' as const,
      dateLabel,
      weekdayLabel,
      titleTop: params.language === 'hi' ? 'दैनिक' : 'Daily',
      titleMain: params.language === 'hi' ? '3 राशियाँ' : '3 Signs',
      titleAmp: params.language === 'hi' ? 'विशेष राशिफल' : 'Horoscope',
      titleTagline: params.language === 'hi' ? 'जानें अपना दिन · संवारें जीवन' : 'Know Your Day · Align Your Life',
      panchangHeader: params.language === 'hi' ? 'आज का पंचांग' : "Today's Panchang",
      panchangRows,
      panchangSummaryPill,
      multiSigns,
      ctaTagline: resolvedCtaTagline,
      ctaSubscribeText: resolvedCtaSubscribeText,
      ctaSubscribeSub: resolvedCtaSubscribeSub('rashifal'),
      showSubscribeCta: designPrefs.showSubscribeCta !== false,
      brandWordmark: identity.brandWordmark,
      brandWebsite: identity.websiteLabel,
      brandHandle: identity.handleLabel,
    };

    // Slide 1: High-retention Short Hook + 3 Symmetrical 3D Rashi Cards
    const slide1Narration =
      params.language === 'hi'
        ? `${hookPick.hookText} आइए जानते हैं ${rashiList[0].hindiName}, ${rashiList[1].hindiName} और ${rashiList[2].hindiName} राशि का पूरा दैनिक फल, उपाय और शुभ अंक।`
        : `${hookPick.hookText} Let us explore today's complete horoscope, remedies, and lucky guidance for ${rashiList[0].name}, ${rashiList[1].name}, and ${rashiList[2].name}.`;
    const slide1Dur = Number((Math.max(2.2, estimateSpeechDurationSec(slide1Narration, 1.0)) + 0.25).toFixed(2));

    slides.push({
      stage: 'opening',
      kicker: `${params.date} · ${loc.name}`,
      badgeText: params.language === 'hi' ? 'आज की 3 राशियाँ' : "Today's 3 Signs",
      signOrNumber: slugs.join(','),
      heroNumber: `${topSign.scores.overall.score}%`,
      heroNumberLabel: params.language === 'hi' ? topSign.hindiName : topSign.name,
      headline: hookPick.hookText,
      bodyText:
        params.language === 'hi'
          ? `${rashiList.map((r) => `${r.hindiName} (${r.scores.overall.score}%)`).join(' • ')}`
          : `${rashiList.map((r) => `${r.name} (${r.scores.overall.score}%)`).join(' • ')}`,
      narrationText: slide1Narration,
      durationSec: slide1Dur,
      broadcastMeta: {
        ...commonMetaBase,
        slideVariant: 'hook_3rashi',
        hookBadge: params.language === 'hi' ? 'आज की 3 राशियाँ' : "TODAY'S 3 ZODIAC SIGNS",
        hookHeadline: hookPick.hookText,
        emblemKey: rashiList[0].slug,
        emblemCaption: signsLabel,
        featureTitle: params.language === 'hi' ? '3 राशि विशेष' : '3-Sign Spotlight',
        guidanceText: hookPick.hookText,
        remedyLabel: params.language === 'hi' ? 'उपाय' : 'Remedy',
        remedyText: '',
        luckyPrimaryLabel: params.language === 'hi' ? 'शुभ रंग' : 'Lucky Color',
        luckyPrimaryValue: '',
        luckySecondaryLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
        luckySecondaryValue: '',
      },
    });

    // Slides 2–4: Deep Single-Language Spotlight for each of the 3 Rashis
    const ordinalHi = ['पहली राशि', 'दूसरी राशि', 'तीसरी राशि'];
    const ordinalEn = ['First sign', 'Second sign', 'Third sign'];

    for (let idx = 0; idx < rashiList.length; idx++) {
      const r = rashiList[idx];
      const contentRow = await db.get<{ script: string }>(
        `SELECT script FROM daily_content
         WHERE date = ? AND location_id = ? AND content_type = 'rashifal' AND zodiac_or_number = ? AND language = ?`,
        [params.date, loc.id, r.slug, params.language]
      );

      const scriptParts = (contentRow?.script?.split('\n\n') || [])
        .map((p) => p.trim())
        .filter(Boolean);
      const practicalParts = scriptParts.filter(
        (p) => !/^(मुख्य ग्रह गोचर:|Key Transits:|विशेष वैदिक उपाय|Suggested Remedy|शुभ अंक:|Lucky Number:)/i.test(p)
      );
      const fallbackGuidance =
        params.language === 'hi'
          ? `आज चंद्रमा ${panchang.chandraRashi.hindi} में गोचर कर रहे हैं। ${r.hindiName} राशि वालों के लिए कार्यक्षेत्र और पारिवारिक संतुलन शुभ परिणाम देगा। वाणी और खर्च में संयम रखें।`
          : `Moon transits ${panchang.chandraRashi.sanskrit} today. Consistent focus brings strong momentum for ${r.name} across career and personal ties. Keep spending disciplined.`;
      const pickedGuidance =
        practicalParts[1] && practicalParts[1].length >= 24
          ? practicalParts[1]
          : practicalParts[0] && practicalParts[0].length >= 30
            ? practicalParts[0]
            : fallbackGuidance;
      const rawGuidance = pickedGuidance.trim();
      const cardGuidance = rawGuidance.length > 210 ? `${rawGuidance.slice(0, 207).trim()}...` : rawGuidance;

      const slideNarration =
        params.language === 'hi'
          ? `${ordinalHi[idx]}, ${r.hindiName} राशि। आज आपका कुल स्कोर ${r.scores.overall.score} प्रतिशत है, जिसमें करियर ${r.scores.career.score} और धन योग ${r.scores.finance.score} प्रतिशत पर है। ${rawGuidance} आज का विशेष उपाय: ${r.remedy.remedyHi}। आपका शुभ अंक ${r.luckyAttributes.luckyNumber}, शुभ रंग ${r.luckyAttributes.luckyColorHi} और शुभ समय ${r.luckyAttributes.luckyTimeWindowLocal} है।`
          : `${ordinalEn[idx]}, ${r.name}. Today your overall score is ${r.scores.overall.score} percent, with career at ${r.scores.career.score} and finance at ${r.scores.finance.score}. ${rawGuidance} Today's remedy: ${r.remedy.remedyEn}. Your lucky number is ${r.luckyAttributes.luckyNumber}, lucky color ${r.luckyAttributes.luckyColorEn}, and auspicious window ${r.luckyAttributes.luckyTimeWindowLocal}.`;

      const estDur = Number((Math.max(3.0, estimateSpeechDurationSec(slideNarration, 1.0)) + 0.30).toFixed(2));
      const pillars = [
        { label: params.language === 'hi' ? 'करियर एवं कार्य' : 'Career & Work', score: r.scores.career.score },
        { label: params.language === 'hi' ? 'धन एवं लाभ' : 'Finance & Wealth', score: r.scores.finance.score },
        { label: params.language === 'hi' ? 'प्रेम एवं परिवार' : 'Love & Harmony', score: r.scores.love.score },
        { label: params.language === 'hi' ? 'स्वास्थ्य एवं ऊर्जा' : 'Health & Vitality', score: r.scores.health.score },
      ];

      slides.push({
        stage: 'main',
        kicker: `${params.date} · ${loc.name}`,
        badgeText: params.language === 'hi' ? `राशि ${idx + 1}/3` : `Sign ${idx + 1}/3`,
        signOrNumber: r.slug,
        heroNumber: `${r.scores.overall.score}%`,
        heroNumberLabel: params.language === 'hi' ? 'कुल स्कोर' : 'Overall',
        headline: params.language === 'hi' ? `${r.hindiName} राशिफल (${idx + 1}/3)` : `${r.name} Horoscope (${idx + 1}/3)`,
        bodyText: cardGuidance,
        narrationText: slideNarration,
        bars: pillars,
        metrics: [
          { label: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #', value: String(r.luckyAttributes.luckyNumber) },
          { label: params.language === 'hi' ? 'शुभ रंग' : 'Color', value: params.language === 'hi' ? r.luckyAttributes.luckyColorHi : r.luckyAttributes.luckyColorEn },
          { label: params.language === 'hi' ? 'होरा' : 'Hora', value: r.luckyAttributes.luckyTimeWindowLocal },
        ],
        durationSec: estDur,
        broadcastMeta: {
          ...commonMetaBase,
          slideVariant: 'rashi_spot',
          rashiSpot: {
            stepLabel: params.language === 'hi' ? `राशि ${idx + 1}/3` : `Sign ${idx + 1}/3`,
            signTitle: params.language === 'hi' ? `${r.hindiName} राशि` : r.name,
            overallScore: r.scores.overall.score,
            overallLabel: params.language === 'hi' ? 'कुल भाग्य स्कोर' : 'Overall Score',
            pillars,
            miniPanchang: `${panchangSummaryPill} • ${params.language === 'hi' ? 'शुभ होरा' : 'Hora'}: ${r.luckyAttributes.luckyTimeWindowLocal}`,
          },
          emblemKey: r.slug,
          emblemCaption: params.language === 'hi' ? `${r.hindiName} राशि (${idx + 1}/3)` : `${r.name} (${idx + 1}/3)`,
          featureTitle: params.language === 'hi' ? `${r.hindiName} — आज का राशिफल` : `${r.name} — Daily Guidance`,
          guidanceText: cardGuidance,
          remedyLabel: params.language === 'hi' ? 'उपाय' : 'Remedy',
          remedyText: params.language === 'hi' ? r.remedy.remedyHi : r.remedy.remedyEn,
          luckyPrimaryLabel: params.language === 'hi' ? 'शुभ रंग' : 'Lucky Color',
          luckyPrimaryValue: params.language === 'hi' ? r.luckyAttributes.luckyColorHi : r.luckyAttributes.luckyColorEn,
          luckySecondaryLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
          luckySecondaryValue: String(r.luckyAttributes.luckyNumber),
        },
      });
    }

    // Slide 5: Actionable 3-Rashi Summary + Platform-Neutral Follow CTA
    const closingHeadline =
      params.language === 'hi'
        ? `शुभ सारांश\n${rashiList.map((r) => `${r.hindiName} — अंक ${r.luckyAttributes.luckyNumber}`).join('\n')}`
        : `Daily Summary\n${rashiList.map((r) => `${r.name} — Lucky #${r.luckyAttributes.luckyNumber}`).join('\n')}`;
    const slide5Narration =
      params.language === 'hi'
        ? `आज का सारांश: ${rashiList.map((r) => `${r.hindiName} का शुभ अंक ${r.luckyAttributes.luckyNumber} और रंग ${r.luckyAttributes.luckyColorHi}`).join(', ')} है। बाकी राशियों और दैनिक पंचांग के लिए ${identity.brandWordmark} को फॉलो करें।`
        : `Quick recap: ${rashiList.map((r) => `${r.name} lucky number ${r.luckyAttributes.luckyNumber} and color ${r.luckyAttributes.luckyColorEn}`).join(', ')}. Follow ${identity.brandWordmark} for all twelve signs and daily Panchang.`;
    const slide5Dur = Number((Math.max(2.2, estimateSpeechDurationSec(slide5Narration, 1.0)) + 0.25).toFixed(2));

    slides.push({
      stage: 'closing',
      kicker: `${params.date} · ${identity.websiteLabel}`,
      badgeText: params.language === 'hi' ? 'शुभ समापन' : 'Summary & CTA',
      signOrNumber: slugs.join(','),
      heroNumber: String(topSign.luckyAttributes.luckyNumber),
      heroNumberLabel: params.language === 'hi' ? 'शीर्ष राशि' : 'Top Sign',
      headline: closingHeadline,
      bodyText:
        params.language === 'hi'
          ? 'बाकी राशियों और दैनिक वैदिक पंचांग के लिए अभी फॉलो करें।'
          : 'Follow for remaining zodiac signs & daily Vedic Panchang alerts.',
      narrationText: slide5Narration,
      durationSec: slide5Dur,
      broadcastMeta: {
        ...commonMetaBase,
        slideVariant: 'closing_3rashi',
        hookBadge: params.language === 'hi' ? 'शुभ समापन • सारांश' : 'RECAP & DAILY BLESSING',
        hookHeadline: closingHeadline,
        emblemKey: rashiList[2].slug,
        emblemCaption: signsLabel,
        featureTitle: params.language === 'hi' ? 'आज का सार' : 'Daily Recap',
        guidanceText: closingHeadline,
        remedyLabel: params.language === 'hi' ? 'उपाय' : 'Remedy',
        remedyText: '',
        luckyPrimaryLabel: params.language === 'hi' ? 'शुभ रंग' : 'Lucky Color',
        luckyPrimaryValue: '',
        luckySecondaryLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
        luckySecondaryValue: '',
      },
    });

    defaultCaption =
      params.language === 'hi'
        ? `${hookPick.hookText}\n\n${rashiList.map((r) => `✨ ${r.hindiName}: ${r.scores.overall.score}/100 · अंक ${r.luckyAttributes.luckyNumber} · रंग ${r.luckyAttributes.luckyColorHi}`).join('\n')}`
        : `${hookPick.hookText}\n\n${rashiList.map((r) => `✨ ${r.name}: ${r.scores.overall.score}/100 · #${r.luckyAttributes.luckyNumber} · ${r.luckyAttributes.luckyColorEn}`).join('\n')}`;
    defaultHashtags = buildBrandHashtags(['#AajKaRashifal', ...rashiList.map((r) => `#${r.name}Rashifal`), '#VedicAstrology'], identity);
  } else {
    const signMeta = RASHIS.find((r) => r.slug === params.signOrNumber) || RASHIS[0];
    const weights = await getAppSetting<ScoringWeightsConfig>(db, 'scoringWeights', DEFAULT_SCORING_WEIGHTS);
    const rashi = generateDailyRashifalForSign(signMeta.index, panchang, weights);
    title =
      params.language === 'hi'
        ? `${rashi.hindiName} राशिफल ${params.date} (${rashi.name})`
        : `${rashi.name} Daily Horoscope ${params.date}`;

    const contentRow = await db.get<{ script: string; captions_json?: string; generation_manifest?: string }>(
      `SELECT script, captions_json, generation_manifest FROM daily_content
       WHERE date = ? AND location_id = ? AND content_type = 'rashifal' AND zodiac_or_number = ? AND language = ?`,
      [params.date, loc.id, rashi.slug, params.language]
    );

    const parts = contentRow?.script.split('\n\n') || [];
    if (contentRow?.generation_manifest) {
      try {
        const mf = JSON.parse(contentRow.generation_manifest) as { subtitlesSrt?: string };
        if (mf.subtitlesSrt) subtitlesSrt = mf.subtitlesSrt;
      } catch {
        // fallback
      }
    }

    const singleRashiSeedHex = crypto
      .createHash('sha256')
      .update(`${params.date}_${loc.id}_${rashi.slug}_${params.language}_${params.brandGroupId ?? 'global'}`)
      .digest('hex');
    const singleRashiHookPick = await selectUniquePhrase(db, {
      language: params.language,
      category: 'hook',
      seedHex: singleRashiSeedHex,
      referenceDateStr: params.date,
      alreadyChosenHashes: new Set<string>(),
      brandCategoryId: params.brandCategoryId ?? null,
      brandGroupId: params.brandGroupId ?? null,
    });
    let resolvedSingleHookText = singleRashiHookPick.phrase?.text || '';
    if (singleRashiHookPick.phrase) {
      hookInfo = {
        phraseId: singleRashiHookPick.phrase.id,
        phraseKey: singleRashiHookPick.phrase.phrase_key,
        hookText: singleRashiHookPick.phrase.text,
        freshCount: singleRashiHookPick.totalCandidates - singleRashiHookPick.blockedCooldownCount,
        totalPool: singleRashiHookPick.totalCandidates,
      };
    } else if (params.brandGroupId) {
      const rashiTripleHook = await pickUniqueThreeRashiHook(db, {
        date: params.date,
        language: params.language,
        signsLabel: params.language === 'hi' ? `${rashi.hindiName} राशि` : rashi.name,
        topSignLabel: params.language === 'hi' ? rashi.hindiName : rashi.name,
        varaLabel: params.language === 'hi' ? panchang.vara.hindi : panchang.vara.name,
        nakshatraLabel: params.language === 'hi' ? panchang.nakshatra.hindi : panchang.nakshatra.name,
        tithiLabel: params.language === 'hi' ? panchang.tithi.hindi : panchang.tithi.name,
        chandraRashiLabel: params.language === 'hi' ? panchang.chandraRashi.hindi : panchang.chandraRashi.sanskrit,
        seedHex: singleRashiSeedHex,
        claim: false,
        brandGroupId: params.brandGroupId,
      });
      if (rashiTripleHook.phraseId && rashiTripleHook.hookText) {
        resolvedSingleHookText = rashiTripleHook.hookText;
        hookInfo = {
          phraseId: rashiTripleHook.phraseId,
          phraseKey: rashiTripleHook.phraseKey,
          hookText: rashiTripleHook.hookText,
          freshCount: rashiTripleHook.freshCount,
          totalPool: rashiTripleHook.totalPool,
        };
      }
    }

    // Stage 1: Opening Frame (Header + Prominent Lucky Number + Opening Guidance)
    slides.push({
      stage: 'opening',
      kicker: `${params.date} · ${loc.name} · ${panchang.tithi.hindi || panchang.tithi.name}`,
      badgeText: params.language === 'hi' ? 'आज का राशिफल' : 'Daily Rashifal',
      signOrNumber: rashi.slug,
      heroNumber: String(rashi.luckyAttributes.luckyNumber),
      heroNumberLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
      headline: params.language === 'hi' ? `${rashi.hindiName} राशिफल` : `${rashi.name} (${rashi.englishName})`,
      bodyText:
        parts[1] ||
        (params.language === 'hi'
          ? `${rashi.hindiName} राशि के लिए आज चंद्रमा ${panchang.chandraRashi.hindi} में गोचर कर रहे हैं। अनुशासन और स्पष्ट संवाद से उत्तम लाभ मिलेगा।`
          : `Today Moon transits ${panchang.chandraRashi.sanskrit}. Disciplined execution brings steady gains for ${rashi.name}.`),
      narrationText:
        params.language === 'hi'
          ? `${resolvedSingleHookText ? `${resolvedSingleHookText} ` : `नमस्कार। `}आज ${params.date}, ${rashi.hindiName} राशि का दैनिक राशिफल। आज आपका कुल भाग्य स्कोर ${rashi.scores.overall.score} प्रतिशत है। ${parts[1] || ''}`
          : `${resolvedSingleHookText ? `${resolvedSingleHookText} ` : ''}${rashi.name} Daily Rashifal for ${params.date}. Overall score is ${rashi.scores.overall.score} out of 100. ${parts[1] || ''}`,
      highlightRing: {
        label: params.language === 'hi' ? 'कुल स्कोर' : 'Overall',
        value: `${rashi.scores.overall.score}%`,
        percent: rashi.scores.overall.score,
      },
      metrics: [
        { label: params.language === 'hi' ? 'करियर' : 'Career', value: `${rashi.scores.career.score}/100` },
        { label: params.language === 'hi' ? 'वित्त' : 'Finance', value: `${rashi.scores.finance.score}/100` },
        { label: params.language === 'hi' ? 'प्रेम' : 'Love', value: `${rashi.scores.love.score}/100` },
      ],
      durationSec: dur,
    });

    // Stage 2: Main Content (Daily Hindi Guidance + Transit Overview)
    slides.push({
      stage: 'main',
      kicker: params.language === 'hi' ? 'दैनिक ज्योतिषीय विश्लेषण' : 'Daily Transit Overview',
      badgeText: params.language === 'hi' ? `${rashi.hindiName} मार्गदर्शन` : `${rashi.name} Guidance`,
      signOrNumber: rashi.slug,
      heroNumber: `${rashi.scores.overall.score}%`,
      heroNumberLabel: params.language === 'hi' ? 'कुल स्कोर' : 'Overall',
      headline:
        params.language === 'hi'
          ? `${rashi.hindiName} · ${panchang.nakshatra.hindi} नक्षत्र प्रभाव`
          : `${rashi.name} · ${panchang.nakshatra.name} Transit`,
      bodyText:
        parts[2] ||
        parts[1] ||
        (params.language === 'hi'
          ? `आज ${panchang.vara.hindi} के दिन कार्यक्षेत्र में स्थिरता एवं धैर्य से अच्छे परिणाम मिलेंगे। शुभ रंग ${rashi.luckyAttributes.luckyColorHi} आपके लिए अनुकूल है।`
          : `Consistent focus brings balanced progress today under ${panchang.nakshatra.name} Nakshatra. Lucky color ${rashi.luckyAttributes.luckyColorEn} supports clarity.`),
      narrationText:
        params.language === 'hi'
          ? `${parts[2] || `आज कार्यक्षेत्र में स्थिरता और धैर्य से उत्तम फल प्राप्त होंगे।`}`
          : `${parts[2] || `Steady focus supports steady gains across key priorities today.`}`,
      metrics: [
        { label: params.language === 'hi' ? 'स्वास्थ्य' : 'Health', value: `${rashi.scores.health.score}/100` },
        { label: params.language === 'hi' ? 'शुभ रंग' : 'Color', value: params.language === 'hi' ? rashi.luckyAttributes.luckyColorHi : rashi.luckyAttributes.luckyColorEn },
        { label: params.language === 'hi' ? 'राशि स्वामी' : 'Ruler', value: params.language === 'hi' ? (RULER_HINDI_MAP[rashi.rulingPlanet] || rashi.rulingPlanet) : rashi.rulingPlanet },
      ],
      durationSec: dur,
    });

    // Stage 3: Info Cards (4-Pillar Life Matrix)
    slides.push({
      stage: 'info',
      kicker: params.language === 'hi' ? 'जीवन के चार प्रमुख स्तंभ' : '4-Pillar Life Matrix',
      badgeText: params.language === 'hi' ? `${rashi.hindiName} विश्लेषण` : `${rashi.name} Matrix`,
      signOrNumber: rashi.slug,
      headline: params.language === 'hi' ? 'करियर, धन, प्रेम एवं स्वास्थ्य' : 'Career, Finance, Love & Health',
      bodyText:
        parts.slice(3, 5).join(' ') ||
        (params.language === 'hi'
          ? `आज करियर व आर्थिक क्षेत्र में संतुलित निर्णय लाभदायक रहेंगे। स्वास्थ्य और विश्राम पर ध्यान दें।`
          : `Balanced choices support career growth and financial clarity today. Maintain steady wellness habits.`),
      narrationText:
        params.language === 'hi'
          ? `करियर स्कोर ${rashi.scores.career.score}, वित्त ${rashi.scores.finance.score}, प्रेम ${rashi.scores.love.score} और स्वास्थ्य ${rashi.scores.health.score} है।`
          : `Career scores ${rashi.scores.career.score}, Finance ${rashi.scores.finance.score}, Love ${rashi.scores.love.score}, and Health ${rashi.scores.health.score}.`,
      bars: [
        { label: params.language === 'hi' ? 'करियर एवं कार्यक्षेत्र' : 'Career & Work', score: rashi.scores.career.score },
        { label: params.language === 'hi' ? 'धन एवं निवेश' : 'Finance & Wealth', score: rashi.scores.finance.score },
        { label: params.language === 'hi' ? 'प्रेम एवं परिवार' : 'Love & Relationships', score: rashi.scores.love.score },
        { label: params.language === 'hi' ? 'स्वास्थ्य एवं ऊर्जा' : 'Health & Vitality', score: rashi.scores.health.score },
      ],
      durationSec: dur,
    });

    // Stage 4: Closing Frame (Lucky Number, Remedy, Mantra, Branded Footer)
    slides.push({
      stage: 'closing',
      kicker: params.language === 'hi' ? 'शुभ संकेत एवं वैदिक उपाय' : 'Lucky Attributes & Remedy',
      badgeText: params.language === 'hi' ? 'विशेष उपाय' : 'Daily Remedy',
      signOrNumber: rashi.slug,
      heroNumber: String(rashi.luckyAttributes.luckyNumber),
      heroNumberLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
      headline:
        params.language === 'hi'
          ? `शुभ अंक ${rashi.luckyAttributes.luckyNumber} · ${rashi.luckyAttributes.luckyColorHi}`
          : `Lucky #${rashi.luckyAttributes.luckyNumber} · ${rashi.luckyAttributes.luckyColorEn}`,
      bodyText:
        params.language === 'hi'
          ? `${rashi.remedy.remedyHi} — मंत्र: ${rashi.remedy.mantraHi}`
          : `${rashi.remedy.remedyEn} — Mantra: ${rashi.luckyAttributes.mantraEn}`,
      narrationText:
        params.language === 'hi'
          ? `आज आपका शुभ अंक ${rashi.luckyAttributes.luckyNumber}, शुभ रंग ${rashi.luckyAttributes.luckyColorHi} और शुभ समय ${rashi.luckyAttributes.luckyTimeWindowLocal} है। उपाय: ${rashi.remedy.remedyHi}। दैनिक राशिफल के लिए ${identity.brandWordmark} चैनल को फॉलो करें।`
          : `Lucky number is ${rashi.luckyAttributes.luckyNumber}, lucky color ${rashi.luckyAttributes.luckyColorEn}, and lucky window ${rashi.luckyAttributes.luckyTimeWindowLocal}. Follow ${identity.brandWordmark}.`,
      closingMessage:
        params.language === 'hi'
          ? `शुभ होरा (${rashi.luckyAttributes.luckyTimeWindowLocal}) में महत्वपूर्ण कार्य करें · ${identity.websiteLabel}`
          : `Plan key actions in your auspicious window (${rashi.luckyAttributes.luckyTimeWindowLocal}) · ${identity.websiteLabel}`,
      metrics: [
        { label: params.language === 'hi' ? 'शुभ होरा' : 'Hora Window', value: rashi.luckyAttributes.luckyTimeWindowLocal },
        { label: params.language === 'hi' ? 'शुभ रंग' : 'Lucky Color', value: params.language === 'hi' ? rashi.luckyAttributes.luckyColorHi : rashi.luckyAttributes.luckyColorEn },
        { label: params.language === 'hi' ? 'राशि स्वामी' : 'Ruler', value: params.language === 'hi' ? (RULER_HINDI_MAP[rashi.rulingPlanet] || rashi.rulingPlanet) : rashi.rulingPlanet },
      ],
      durationSec: dur,
    });

    const rashifalForecastBody =
      parts[1] ||
      (params.language === 'hi'
        ? `आज का दिन ${rashi.hindiName} राशि के लिए शुभ और अनुकूल रहेगा। करियर एवं व्यवसाय में प्रगति व लाभ के योग हैं। परिवार में सुख-शांति बनी रहेगी, लेकिन अनावश्यक खर्चों पर नियंत्रण रखें।`
        : `Today brings steady progress and auspicious clarity for ${rashi.name}. Career and business decisions favor growth. Maintain harmony at home and watch unnecessary expenses.`);

    const rashifalBroadcastMeta: BroadcastReelMeta = {
      contentType: 'rashifal',
      dateLabel,
      weekdayLabel,
      titleTop: params.language === 'hi' ? 'दैनिक' : 'Daily',
      titleMain: params.language === 'hi' ? 'पंचांग' : 'Panchang',
      titleAmp: params.language === 'hi' ? 'एवं राशिफल' : '& Rashifal',
      titleTagline: params.language === 'hi' ? 'जानें अपना दिन · संवारें जीवन' : 'Know Your Day · Align Your Life',
      panchangHeader: params.language === 'hi' ? 'आज का पंचांग' : "Today's Panchang",
      panchangRows,
      emblemKey: rashi.slug,
      emblemCaption: params.language === 'hi' ? `${rashi.hindiName} राशि` : `${rashi.name}`,
      featureTitle: params.language === 'hi' ? 'आज का राशिफल' : 'Daily Rashifal',
      guidanceText: rashifalForecastBody,
      remedyLabel: params.language === 'hi' ? 'उपाय' : 'Remedy',
      remedyText: params.language === 'hi' ? rashi.remedy.remedyHi : rashi.remedy.remedyEn,
      luckyPrimaryLabel: params.language === 'hi' ? 'शुभ रंग' : 'Lucky Color',
      luckyPrimaryValue: params.language === 'hi' ? rashi.luckyAttributes.luckyColorHi : rashi.luckyAttributes.luckyColorEn,
      luckySecondaryLabel: params.language === 'hi' ? 'शुभ अंक' : 'Lucky #',
      luckySecondaryValue: String(rashi.luckyAttributes.luckyNumber),
      ctaTagline: resolvedCtaTagline,
      ctaSubscribeText: resolvedCtaSubscribeText,
      ctaSubscribeSub: resolvedCtaSubscribeSub('rashifal'),
      showSubscribeCta: designPrefs.showSubscribeCta !== false,
      brandWordmark: identity.brandWordmark,
      brandWebsite: identity.websiteLabel,
      brandHandle: identity.handleLabel,
    };

    for (const s of slides) {
      s.broadcastMeta = rashifalBroadcastMeta;
    }

    defaultCaption =
      params.language === 'hi'
        ? `${resolvedSingleHookText ? `${resolvedSingleHookText}\n\n` : ''}${rashi.hindiName} राशिफल ${params.date} | कुल स्कोर ${rashi.scores.overall.score}/100 · शुभ अंक ${rashi.luckyAttributes.luckyNumber} · शुभ समय ${rashi.luckyAttributes.luckyTimeWindowLocal}`
        : `${resolvedSingleHookText ? `${resolvedSingleHookText}\n\n` : ''}${rashi.name} Daily Horoscope ${params.date} | Overall ${rashi.scores.overall.score}/100 · Lucky #${rashi.luckyAttributes.luckyNumber}`;
    defaultHashtags = buildBrandHashtags([`#${rashi.name}Rashifal`, '#AajKaRashifal', '#VedicAstrology'], identity);
  }

  return { title, slides, subtitlesSrt, defaultCaption: appendFullDisclaimer(defaultCaption || title), defaultHashtags, hookInfo };
}

export async function scheduleVideoToSocialQueue(
  db: AppDb,
  params: {
    jobId: string;
    platforms?: SocialPlatform[];
    startDelayMinutes?: number;
  }
): Promise<{ scheduledCount: number; skippedReasons: string[] }> {
  const job = await db.get<{
    job_id: string;
    format: string;
    input_manifest: string;
    output_path: string;
  }>(`SELECT * FROM render_jobs WHERE job_id = ? AND status = 'COMPLETED'`, [params.jobId]);
  if (!job || !job.output_path) {
    return { scheduledCount: 0, skippedReasons: ['Completed MP4 output not found for job.'] };
  }

  const manifest = JSON.parse(job.input_manifest || '{}') as {
    date?: string;
    locationId?: string;
    contentType?: 'panchang' | 'rashifal' | 'numerology' | 'dosh_upay' | 'vastu' | 'palmistry';
    signOrNumber?: string;
    language?: 'hi' | 'en';
  };
  const dateStr = manifest.date || new Date().toISOString().slice(0, 10);
  const contentType = manifest.contentType || 'rashifal';
  const signOrNumber = manifest.signOrNumber || 'mesh';
  const language = manifest.language || 'hi';

  const contentRow = await db.get<{ title: string; captions_json: string }>(
    `SELECT title, captions_json FROM daily_content
     WHERE date = ? AND location_id = ? AND content_type = ? AND zodiac_or_number = ? AND language = ?`,
    [dateStr, manifest.locationId || 'ludhiana-in', contentType, signOrNumber, language]
  );

  let captionsObj: Record<string, { caption?: string; hashtags?: string[] }> = {};
  try {
    captionsObj = JSON.parse(contentRow?.captions_json || '{}');
  } catch {
    captionsObj = {};
  }

  const accounts = await listPublicSocialAccounts(db);
  const targetPlatforms =
    params.platforms && params.platforms.length > 0
      ? params.platforms
      : accounts.filter((a) => a.isEnabled && a.configured).map((a) => a.platform);

  let scheduledCount = 0;
  const skippedReasons: string[] = [];

  for (const platform of targetPlatforms) {
    const acc = accounts.find((a) => a.platform === platform);
    if (!acc || !acc.configured) {
      skippedReasons.push(`${platform}: credentials not configured.`);
      continue;
    }

    const alreadyQueued = await db.get<{ id: number }>(
      `SELECT id FROM social_publish_queue
       WHERE job_id = ? AND platform = ? AND status IN ('SCHEDULED', 'UPLOADING', 'PUBLISHED') LIMIT 1`,
      [job.job_id, platform]
    );
    if (alreadyQueued) {
      skippedReasons.push(`${platform}: already queued or published for ${job.job_id}.`);
      continue;
    }

    // Stagger post after the latest queued or published post for this platform
    const latestSlot = await db.get<{ last_ts: string | null }>(
      `SELECT COALESCE(MAX(scheduled_for_utc), MAX(published_at)) as last_ts
       FROM social_publish_queue
       WHERE platform = ? AND status IN ('SCHEDULED', 'UPLOADING', 'PUBLISHED')`,
      [platform]
    );

    const minSpacingMs = acc.minIntervalMinutes * 60 * 1000;
    const baseMs = Date.now() + (params.startDelayMinutes ?? 1) * 60 * 1000;
    const lastMs = latestSlot?.last_ts ? new Date(latestSlot.last_ts).getTime() : 0;
    const nextMs = Math.max(baseMs, lastMs + minSpacingMs);

    const capKey = platform === 'twitter' ? 'x' : platform;
    const pCap = captionsObj[capKey];
    const fallbackTitle = contentRow?.title || `${signOrNumber} ${contentType} (${dateStr})`;
    const caption = appendFullDisclaimer(
      pCap?.caption || `${fallbackTitle} — Daily Vedic Insights by Dashamarg.com`,
      platform === 'twitter' ? { maxLength: 270 } : undefined
    );
    const hashtags = (pCap?.hashtags || ['#Dashamarg', '#VedicAstrology', '#Panchang', '#Rashifal']).join(' ');

    await db.run(
      `INSERT INTO social_publish_queue (
         job_id, platform, content_type, zodiac_or_number, title, caption, hashtags, media_path, format, scheduled_for_utc, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED')`,
      [
        job.job_id,
        platform,
        contentType,
        signOrNumber,
        fallbackTitle,
        caption,
        hashtags,
        job.output_path,
        job.format,
        new Date(nextMs).toISOString(),
      ]
    );
    scheduledCount++;
  }

  return { scheduledCount, skippedReasons };
}

interface QueuedBatchTask {
  db: AppDb;
  jobId: string;
  date: string;
  locationId: string;
  language: 'hi' | 'en';
  format: VideoFormat;
  item: {
    contentType: 'panchang' | 'rashifal' | 'numerology' | 'dosh_upay' | 'vastu' | 'palmistry';
    signOrNumber: string;
    rashiMode?: 'single' | 'triple';
    tripleSigns?: string[];
    batchIndex?: number;
  };
  itemTemplateId: VideoTemplateId;
  itemThemeName: string;
  itemFrameStyle: FrameStyleId;
  animationPresetId: AnimationPresetId;
  voiceProvider: VoiceProviderId;
  voiceSpeed: number;
  voicePitch: number;
  voiceTone: 'warm_host' | 'calm_spiritual' | 'natural' | 'energetic_hook' | 'authoritative';
  autoQueueSocial: boolean;
  autoQueueMultiAccount: boolean;
  dryRun?: boolean;
  claimedHooks: Set<number>;
  brandGroupId?: number | null;
  categoryId?: number | null;
  seedVariant?: string;
  targetAccountIds?: number[];
  manualTrigger?: boolean;
}

const pendingBatchTasks: QueuedBatchTask[] = [];
const queuedJobIds = new Set<string>();
let activeRenderDispatches = 0;
let lastDispatchedBrandKey = '';

function pickNextFairTask(): QueuedBatchTask | null {
  if (pendingBatchTasks.length === 0) return null;
  // Round-robin fairness across brands so a large Rashifal batch never starves another brand
  const distinctKeys: string[] = [];
  for (const t of pendingBatchTasks) {
    const k = t.brandGroupId ? `g:${t.brandGroupId}` : 'global';
    if (!distinctKeys.includes(k)) distinctKeys.push(k);
  }
  let targetKey = distinctKeys[0];
  if (distinctKeys.length > 1 && lastDispatchedBrandKey) {
    const idx = distinctKeys.indexOf(lastDispatchedBrandKey);
    targetKey = distinctKeys[(idx + 1) % distinctKeys.length];
  }
  const pickIdx = pendingBatchTasks.findIndex((t) => (t.brandGroupId ? `g:${t.brandGroupId}` : 'global') === targetKey);
  if (pickIdx === -1) return pendingBatchTasks.shift() || null;
  lastDispatchedBrandKey = targetKey;
  return pendingBatchTasks.splice(pickIdx, 1)[0];
}

function getRenderConcurrencyLimit(): number {
  const snap = workerPool.getSnapshots().find((s) => s.lane === 'render');
  return Math.max(1, snap?.concurrency || 2);
}

function pumpBatchQueue(): void {
  const limit = getRenderConcurrencyLimit();
  while (activeRenderDispatches < limit && pendingBatchTasks.length > 0) {
    const task = pickNextFairTask();
    if (!task) break;
    activeRenderDispatches++;

    workerPool
      .runInLane('render', async () => {
        try {
          const statusRow = await task.db.get<{ status: string }>(
            `SELECT status FROM render_jobs WHERE job_id = ?`,
            [task.jobId]
          );
          if (!statusRow || statusRow.status === 'CANCELLED') {
            return;
          }

          // Live check: for scheduled autopilot jobs, cancel if this brand's Auto-Generate switch is paused.
          // Manually triggered Run Pack jobs render immediately even when scheduled Auto-Generate is OFF.
          if (task.brandGroupId && !task.manualTrigger) {
            const bg = await task.db.get<{ auto_generate_enabled: number }>(
              `SELECT auto_generate_enabled FROM brand_groups WHERE id = ?`,
              [task.brandGroupId]
            );
            if (bg && !bg.auto_generate_enabled) {
              await task.db.run(
                `UPDATE render_jobs
                 SET status = 'CANCELLED', error_message = 'Skipped because brand Auto-Generate is paused.', completed_at = datetime('now')
                 WHERE job_id = ? AND status IN ('PENDING', 'QUEUED')`,
                [task.jobId]
              );
              return;
            }
          }

          const brandIdentity = task.brandGroupId
            ? await getBrandIdentityForGroup(task.db, task.brandGroupId)
            : resolveBrandIdentity(null);

          const built = await buildRichSlidesForContent(task.db, {
            date: task.date,
            locationId: task.locationId,
            contentType: task.item.contentType,
            signOrNumber: task.item.signOrNumber,
            language: task.language,
            slideDurationSec: 4,
            rashiMode: task.item.rashiMode,
            tripleSigns: task.item.tripleSigns,
            batchIndex: task.item.batchIndex,
            claimHook: task.item.rashiMode === 'triple',
            excludeHookPhraseIds: task.claimedHooks,
            brandCategoryId: task.categoryId ?? null,
            brandGroupId: task.brandGroupId ?? null,
            brandIdentity,
          });
          if (built.hookInfo?.phraseId) {
            task.claimedHooks.add(built.hookInfo.phraseId);
          }

          // Re-check right before starting FFmpeg in case user clicked Stop during slide build
          const beforeRender = await task.db.get<{ status: string }>(
            `SELECT status FROM render_jobs WHERE job_id = ?`,
            [task.jobId]
          );
          if (!beforeRender || beforeRender.status === 'CANCELLED') {
            return;
          }

          await renderVideoJob(task.db, {
            jobId: task.jobId,
            title: built.title,
            format: task.format,
            themeName: task.itemThemeName,
            templateId: task.itemTemplateId,
            animationPresetId: task.animationPresetId,
            frameStyle: task.itemFrameStyle,
            slides: built.slides,
            language: task.language,
            includeAudio: true,
            includeBgm: true,
            voiceProvider: task.voiceProvider,
            voiceSpeed: task.voiceSpeed,
            voicePitch: task.voicePitch,
            voiceTone: task.voiceTone,
            subtitlesSrt: built.subtitlesSrt,
            burnSubtitles: false,
            enableMotionEffects: true,
            enableParticles: true,
            enableDynamicFrame: false,
            watermarkEnabled: false,
            footerLeft: brandIdentity.websiteLabel,
            outputFileName: `${task.item.signOrNumber}_${task.format}_${task.jobId}.mp4`,
          });

          if (task.autoQueueMultiAccount) {
            const jobRow = await task.db.get<{ output_path: string | null; status: string }>(
              `SELECT output_path, status FROM render_jobs WHERE job_id = ?`,
              [task.jobId]
            );
            if (jobRow?.status === 'COMPLETED' && jobRow.output_path) {
              const { queueVideoToMatchingAccounts } = await import('./autopilot_service');
              const captionText = built.slides
                .map((s) => s.headline || '')
                .filter(Boolean)
                .slice(0, 2)
                .join(' — ');
              await queueVideoToMatchingAccounts(task.db, {
                jobId: task.jobId,
                contentType: task.item.contentType,
                signOrNumber: task.item.signOrNumber,
                language: task.language,
                format: task.format,
                title: built.title,
                caption: built.defaultCaption || captionText || built.title,
                hashtags: built.defaultHashtags,
                mediaPath: jobRow.output_path,
                dateIst: task.date,
                dryRun: task.dryRun,
                accountIds: task.targetAccountIds,
                brandGroupId: task.brandGroupId,
                categoryId: task.categoryId ?? null,
                seedVariant: task.seedVariant,
              });
            }
          } else if (task.autoQueueSocial) {
            await scheduleVideoToSocialQueue(task.db, { jobId: task.jobId, startDelayMinutes: 2 });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const checkRow = await task.db.get<{ status: string }>(
            `SELECT status FROM render_jobs WHERE job_id = ?`,
            [task.jobId]
          );
          if (checkRow?.status !== 'CANCELLED') {
            logStructured('error', 'daily_batch_render_failed', {
              jobId: task.jobId,
              error: msg,
            });
            await task.db
              .run(
                `UPDATE render_jobs
                 SET status = 'FAILED',
                     error_message = COALESCE(error_message, ?),
                     completed_at = COALESCE(completed_at, datetime('now'))
                 WHERE job_id = ? AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`,
                [msg.slice(0, 1000), task.jobId]
              )
              .catch(() => undefined);
          }
        } finally {
          queuedJobIds.delete(task.jobId);
        }
      })
      .finally(() => {
        activeRenderDispatches = Math.max(0, activeRenderDispatches - 1);
        pumpBatchQueue();
      });
  }
}

export function getBatchQueueDiagnostics(): {
  pendingCount: number;
  activeDispatches: number;
  trackedJobIds: number;
} {
  return {
    pendingCount: pendingBatchTasks.length,
    activeDispatches: activeRenderDispatches,
    trackedJobIds: queuedJobIds.size,
  };
}

function parseManifestSafely<T extends Record<string, unknown>>(raw: unknown): T {
  if (!raw) return {} as T;
  if (typeof raw === 'string') {
    return JSON.parse(raw || '{}') as T;
  }
  if (typeof raw === 'object') {
    return raw as T;
  }
  return {} as T;
}

export async function cancelBrandBatchJobs(
  db: AppDb,
  brandGroupId: number
): Promise<{ cancelledCount: number; killedActiveCount: number }> {
  const jobIds: string[] = [];
  for (const t of pendingBatchTasks) {
    if (t.brandGroupId === brandGroupId) jobIds.push(t.jobId);
  }
  const dbRows = await db.all<{ job_id: string; input_manifest: string }>(
    `SELECT job_id, input_manifest FROM render_jobs
     WHERE job_type = 'daily_auto_video' AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`
  );
  for (const r of dbRows) {
    try {
      const m = parseManifestSafely<{ brandGroupId?: number | null }>(r.input_manifest);
      if (m.brandGroupId === brandGroupId && !jobIds.includes(r.job_id)) {
        jobIds.push(r.job_id);
      }
    } catch {
      // ignore malformed manifest
    }
  }
  if (jobIds.length === 0) return { cancelledCount: 0, killedActiveCount: 0 };
  return cancelVideoBatchJobs(db, jobIds);
}

/**
 * Re-queues any unstarted daily_auto_video jobs stored in the database after a server restart or idle gap.
 */
export async function recoverQueuedRenderJobs(db: AppDb): Promise<number> {
  const rows = await db.all<{
    job_id: string;
    format: VideoFormat;
    input_manifest: string;
    brand_group_id: number | null;
  }>(
    `SELECT job_id, format, input_manifest, brand_group_id FROM render_jobs
     WHERE job_type = 'daily_auto_video' AND status IN ('QUEUED', 'PENDING')
     ORDER BY id ASC LIMIT 250`
  );

  let recovered = 0;
  for (const row of rows) {
    if (queuedJobIds.has(row.job_id)) continue;
    try {
      const m = parseManifestSafely<{
        date?: string;
        locationId?: string;
        contentType?: 'panchang' | 'rashifal' | 'numerology' | 'dosh_upay' | 'vastu' | 'palmistry';
        signOrNumber?: string;
        rashiMode?: 'single' | 'triple';
        tripleSigns?: string[] | null;
        batchIndex?: number | null;
        language?: 'hi' | 'en';
        voiceProvider?: VoiceProviderId;
        voiceSpeed?: number;
        voicePitch?: number;
        voiceTone?: 'warm_host' | 'calm_spiritual' | 'natural' | 'energetic_hook' | 'authoritative';
        templateId?: VideoTemplateId;
        animationPresetId?: AnimationPresetId;
        frameStyle?: FrameStyleId | null;
        autoQueueSocial?: boolean;
        autoQueueMultiAccount?: boolean;
        dryRun?: boolean;
        brandGroupId?: number | null;
        categoryId?: number | null;
        seedVariant?: string;
        targetAccountIds?: number[];
        manualTrigger?: boolean;
      }>(row.input_manifest);

      if (!m.date || !m.contentType || !m.signOrNumber) {
        await db.run(
          `UPDATE render_jobs
           SET status = 'FAILED', error_message = 'Incomplete render manifest — cannot recover job.', completed_at = datetime('now')
           WHERE job_id = ? AND status IN ('QUEUED', 'PENDING')`,
          [row.job_id]
        );
        continue;
      }

      const tpl = resolveVideoTemplate(m.templateId);
      pendingBatchTasks.push({
        db,
        jobId: row.job_id,
        date: m.date,
        locationId: m.locationId || 'ludhiana-in',
        language: m.language || 'hi',
        format: row.format || 'vertical',
        item: {
          contentType: m.contentType,
          signOrNumber: m.signOrNumber,
          rashiMode: m.rashiMode,
          tripleSigns: m.tripleSigns || undefined,
          batchIndex: m.batchIndex ?? undefined,
        },
        itemTemplateId: tpl.id,
        itemThemeName: tpl.name,
        itemFrameStyle: m.frameStyle || tpl.defaultFrameStyle,
        animationPresetId: m.animationPresetId || 'cinematic',
        voiceProvider: m.voiceProvider || 'edge_neural_swara',
        voiceSpeed: m.voiceSpeed ?? 1.15,
        voicePitch: m.voicePitch ?? 0,
        voiceTone: m.voiceTone || 'energetic_hook',
        autoQueueSocial: Boolean(m.autoQueueSocial),
        autoQueueMultiAccount: Boolean(m.autoQueueMultiAccount),
        dryRun: m.dryRun,
        claimedHooks: new Set<number>(),
        brandGroupId: m.brandGroupId ?? row.brand_group_id ?? null,
        categoryId: m.categoryId ?? null,
        seedVariant: m.seedVariant,
        targetAccountIds: m.targetAccountIds,
        manualTrigger: typeof m.manualTrigger === 'boolean' ? m.manualTrigger : true,
      });
      queuedJobIds.add(row.job_id);
      recovered++;
    } catch (err) {
      await db
        .run(
          `UPDATE render_jobs
           SET status = 'FAILED', error_message = ?, completed_at = datetime('now')
           WHERE job_id = ? AND status IN ('QUEUED', 'PENDING')`,
          [err instanceof Error ? err.message : 'Invalid render manifest JSON.', row.job_id]
        )
        .catch(() => undefined);
    }
  }
  if (recovered > 0) {
    logStructured('info', 'queued_render_jobs_recovered', { count: recovered });
    pumpBatchQueue();
  }
  return recovered;
}

export async function cancelVideoBatchJobs(
  db: AppDb,
  jobIds?: string[]
): Promise<{ cancelledCount: number; killedActiveCount: number }> {
  const targetSet = jobIds && jobIds.length > 0 ? new Set(jobIds) : null;
  let killedActiveCount = 0;

  if (targetSet) {
    for (let i = pendingBatchTasks.length - 1; i >= 0; i--) {
      if (targetSet.has(pendingBatchTasks[i].jobId)) {
        pendingBatchTasks.splice(i, 1);
      }
    }
    let cancelledCount = 0;
    for (const id of targetSet) {
      queuedJobIds.delete(id);
      const info = await db.run(
        `UPDATE render_jobs
         SET status = 'CANCELLED', error_message = 'Stopped by user.', completed_at = datetime('now')
         WHERE job_id = ? AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`,
        [id]
      );
      cancelledCount += info.changes;
      if (abortRenderJobProcess(id)) killedActiveCount++;
    }
    return { cancelledCount, killedActiveCount };
  }

  // Cancel all active/queued daily_auto_video jobs
  const activeRows = await db.all<{ job_id: string }>(
    `SELECT job_id FROM render_jobs
     WHERE job_type = 'daily_auto_video' AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`
  );
  pendingBatchTasks.length = 0;
  queuedJobIds.clear();
  const info = await db.run(
    `UPDATE render_jobs
     SET status = 'CANCELLED', error_message = 'Stopped by user.', completed_at = datetime('now')
     WHERE job_type = 'daily_auto_video' AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`
  );
  for (const row of activeRows) {
    if (abortRenderJobProcess(row.job_id)) killedActiveCount++;
  }
  return { cancelledCount: info.changes, killedActiveCount };
}

export async function enqueueSingleVideoRender(
  db: AppDb,
  params: {
    date: string;
    locationId?: string;
    language: 'hi' | 'en';
    format?: VideoFormat;
    contentType: 'panchang' | 'rashifal' | 'dosh_upay' | 'vastu' | 'palmistry';
    signOrNumber: string;
    rashiMode?: 'single' | 'triple';
    tripleSigns?: string[];
    batchIndex?: number;
    templateId: VideoTemplateId;
    animationPresetId?: AnimationPresetId;
    voiceProvider?: VoiceProviderId;
    voiceSpeed?: number;
    dryRun?: boolean;
  }
): Promise<{ jobId: string; status: string }> {
  const loc = await getLocationById(db, params.locationId);
  const format: VideoFormat = params.format || 'vertical';
  const savedDesign = {
    ...DEFAULT_VIDEO_DESIGN_PREFERENCES,
    ...(await getAppSetting<Partial<VideoDesignPreferences>>(db, 'videoDesign', {})),
  };
  const resolvedTemplate = resolveVideoTemplate(params.templateId);
  const resolvedAnim = resolveAnimationPreset(
    params.animationPresetId || savedDesign.currentAnimationId || savedDesign.defaultAnimationId
  );
  const voiceCfg = await getAppSetting<{
    provider?: VoiceProviderId;
    speed?: number;
    pitch?: number;
    tone?: 'warm_host' | 'calm_spiritual' | 'natural' | 'energetic_hook' | 'authoritative';
  }>(db, 'voice', {});
  const voiceProvider: VoiceProviderId = params.voiceProvider || voiceCfg.provider || 'edge_neural_swara';
  const voiceSpeed = params.voiceSpeed ?? voiceCfg.speed ?? 1.15;
  const voicePitch = voiceCfg.pitch ?? 0;
  const voiceTone = voiceCfg.tone ?? 'energetic_hook';

  await generateFullDailySuite(db, {
    date: params.date,
    locationId: loc.id,
    languages: [params.language],
  });

  const jobId = `auto_${params.date}_${params.signOrNumber}_${crypto.randomBytes(3).toString('hex')}`;
  const manifest = {
    batchId: `single_${params.date}_${crypto.randomBytes(2).toString('hex')}`,
    date: params.date,
    locationId: loc.id,
    contentType: params.contentType,
    signOrNumber: params.signOrNumber,
    rashiMode: params.rashiMode || 'single',
    tripleSigns: params.tripleSigns || null,
    batchIndex: params.batchIndex ?? null,
    language: params.language,
    includeAudio: true,
    includeBgm: true,
    voiceProvider,
    voiceSpeed,
    voicePitch,
    voiceTone,
    templateId: resolvedTemplate.id,
    animationPresetId: resolvedAnim.id,
    frameStyle: resolvedTemplate.defaultFrameStyle || null,
    autoQueueSocial: false,
  };

  await db.run(
    `INSERT INTO render_jobs (job_id, job_type, status, progress, format, theme, input_manifest)
     VALUES (?, 'daily_auto_video', 'QUEUED', 0, ?, ?, ?)`,
    [jobId, format, resolvedTemplate.name, JSON.stringify(manifest)]
  );

  pendingBatchTasks.push({
    db,
    jobId,
    date: params.date,
    locationId: loc.id,
    language: params.language,
    format,
    item: {
      contentType: params.contentType,
      signOrNumber: params.signOrNumber,
      rashiMode: params.rashiMode,
      tripleSigns: params.tripleSigns,
      batchIndex: params.batchIndex,
    },
    itemTemplateId: resolvedTemplate.id,
    itemThemeName: resolvedTemplate.name,
    itemFrameStyle: resolvedTemplate.defaultFrameStyle,
    animationPresetId: resolvedAnim.id,
    voiceProvider,
    voiceSpeed,
    voicePitch,
    voiceTone,
    autoQueueSocial: false,
    autoQueueMultiAccount: false,
    dryRun: params.dryRun ?? true,
    claimedHooks: new Set<number>(),
  });
  pumpBatchQueue();

  return { jobId, status: 'QUEUED' };
}

export async function startDailyVideoBatch(
  db: AppDb,
  params: {
    date: string;
    locationId?: string;
    language?: 'hi' | 'en';
    format?: VideoFormat;
    themeName?: string;
    templateId?: VideoTemplateId;
    animationPresetId?: AnimationPresetId;
    frameStyle?: FrameStyleId;
    voiceProvider?: VoiceProviderId;
    voiceSpeed?: number;
    includePanchang?: boolean;
    includeNumerology?: boolean;
    includeDoshUpay?: boolean;
    includeVastu?: boolean;
    includePalmistry?: boolean;
    signMode?: 'top3' | 'all12' | 'triple4' | 'none';
    signSlugs?: string[];
    autoQueueSocial?: boolean;
    autoQueueMultiAccount?: boolean;
    dryRun?: boolean;
    templateRotation?: TemplateRotationConfig;
    usedTemplateIds?: Set<string>;
    previousDayLastId?: string | null;
    overrideTemplatesBySign?: Record<string, VideoTemplateId>;
    brandGroupId?: number | null;
    categoryId?: number | null;
    allowedTemplateIds?: string[] | null;
    seedVariant?: string;
    targetAccountIds?: number[];
    manualTrigger?: boolean;
  }
): Promise<{ batchId: string; jobIds: string[]; status: string; assignedTemplates: Record<string, VideoTemplateId> }> {
  const loc = await getLocationById(db, params.locationId);
  const language = params.language || 'hi';
  const format: VideoFormat = params.format || 'vertical';
  const savedDesign = {
    ...DEFAULT_VIDEO_DESIGN_PREFERENCES,
    ...(await getAppSetting<Partial<VideoDesignPreferences>>(db, 'videoDesign', {})),
  };
  const resolvedTemplate = resolveVideoTemplate(
    params.templateId || params.themeName || resolveDefaultTemplateForFormat(savedDesign, format)
  );
  const resolvedAnim = resolveAnimationPreset(
    params.animationPresetId || savedDesign.currentAnimationId || savedDesign.defaultAnimationId
  );
  const themeName = resolvedTemplate.name;
  const frameStyle = params.frameStyle ?? resolvedTemplate.defaultFrameStyle;
  const voiceCfg = await getAppSetting<{
    provider?: VoiceProviderId;
    speed?: number;
    pitch?: number;
    tone?: 'warm_host' | 'calm_spiritual' | 'natural' | 'energetic_hook' | 'authoritative';
  }>(db, 'voice', {});
  const voiceSpeed = params.voiceSpeed ?? voiceCfg.speed ?? 1.15;
  const voicePitch = voiceCfg.pitch ?? 0;
  const voiceTone = voiceCfg.tone ?? ('energetic_hook' as const);
  const voiceProvider: VoiceProviderId = params.voiceProvider || voiceCfg.provider || 'edge_neural_swara';

  // Ensure today's astronomy, unique scripts & captions exist first
  await generateFullDailySuite(db, {
    date: params.date,
    locationId: loc.id,
    languages: [language],
  });

  const items: Array<{
    contentType: 'panchang' | 'rashifal' | 'numerology' | 'dosh_upay' | 'vastu' | 'palmistry';
    signOrNumber: string;
    rashiMode?: 'single' | 'triple';
    tripleSigns?: string[];
    batchIndex?: number;
  }> = [];
  if (params.includePanchang !== false) {
    items.push({ contentType: 'panchang', signOrNumber: 'daily' });
  }
  if (params.includeNumerology) {
    const dayNum = Number(params.date.replace(/-/g, '')) || 1;
    const offset = Math.max(0, Number(params.brandGroupId || 0));
    const mulank = ((dayNum + offset) % 9) + 1;
    items.push({ contentType: 'numerology', signOrNumber: `mulank-${mulank}` });
  }
  if (params.includeDoshUpay) {
    items.push({ contentType: 'dosh_upay', signOrNumber: 'dosh-auto' });
  }
  if (params.includeVastu) {
    items.push({ contentType: 'vastu', signOrNumber: 'vastu-auto' });
  }
  if (params.includePalmistry) {
    items.push({ contentType: 'palmistry', signOrNumber: 'palm-auto' });
  }

  if (params.signMode === 'triple4') {
    THREE_RASHI_PRESET_GROUPS.forEach((group, idx) => {
      items.push({
        contentType: 'rashifal',
        signOrNumber: `3rashi_${idx + 1}`,
        rashiMode: 'triple',
        tripleSigns: [...group],
        batchIndex: idx,
      });
    });
  } else {
    const chosenSigns =
      params.signSlugs && params.signSlugs.length > 0
        ? params.signSlugs
        : params.signMode === 'none'
          ? []
          : params.signMode === 'top3'
            ? ['mesh', 'vrishabh', 'singh']
            : RASHIS.map((r) => r.slug);

    for (const slug of chosenSigns) {
      items.push({ contentType: 'rashifal', signOrNumber: slug, rashiMode: 'single' });
    }
  }

  const batchId = `batch_${params.brandGroupId ? `g${params.brandGroupId}_` : ''}${params.date}_${crypto.randomBytes(3).toString('hex')}`;
  const isStrictBrand = Boolean(params.brandGroupId);
  if (isStrictBrand && (!params.allowedTemplateIds || params.allowedTemplateIds.length === 0)) {
    throw new Error('This brand has 0 active designs in its Studio pool. Add designs in Brand Studio -> Designs first.');
  }
  const variantTag = params.seedVariant || (params.brandGroupId ? `group_${params.brandGroupId}` : 'global');
  const usedIds = params.usedTemplateIds || new Set<string>();
  const assignedTemplates: Record<string, VideoTemplateId> = {};
  const queuedSpecs: Array<{
    jobId: string;
    item: (typeof items)[number];
    itemTemplateId: VideoTemplateId;
    itemThemeName: string;
    itemFrameStyle: FrameStyleId;
  }> = [];

  for (const item of items) {
    const overrideKey = `${item.contentType}:${item.signOrNumber}`;
    const overrideId = params.overrideTemplatesBySign?.[overrideKey] || params.overrideTemplatesBySign?.[item.signOrNumber];
    let itemTpl =
      params.allowedTemplateIds && params.allowedTemplateIds.length > 0
        ? resolveVideoTemplate(params.allowedTemplateIds[0])
        : resolvedTemplate;
    if (overrideId) {
      itemTpl = resolveVideoTemplate(overrideId);
      usedIds.add(itemTpl.id);
    } else if (params.templateRotation?.enabled || isStrictBrand) {
      itemTpl = pickRotatedTemplate({
        config: params.templateRotation || {
          enabled: true,
          pool: 'all',
          lordKey: 'all',
          avoidSameDayRepeats: true,
          avoidPreviousDayStreak: true,
        },
        seedKey: `${variantTag}|video|${params.date}|${language}|${item.contentType}|${item.signOrNumber}`,
        usedIdsToday: usedIds,
        previousDayLastId: params.previousDayLastId,
        fallbackTemplateId: itemTpl.id,
        allowedTemplateIds: params.allowedTemplateIds,
        strictAllowedOnly: isStrictBrand,
      }).template;
    } else {
      usedIds.add(itemTpl.id);
    }

    const itemFrameStyle = params.frameStyle ?? itemTpl.defaultFrameStyle;
    const jobId = `auto_${params.brandGroupId ? `g${params.brandGroupId}_` : ''}${params.date}_${item.signOrNumber}_${crypto.randomBytes(3).toString('hex')}`;
    assignedTemplates[jobId] = itemTpl.id;
    const manifest = {
      batchId,
      date: params.date,
      locationId: loc.id,
      contentType: item.contentType,
      signOrNumber: item.signOrNumber,
      rashiMode: item.rashiMode || 'single',
      tripleSigns: item.tripleSigns || null,
      batchIndex: item.batchIndex ?? null,
      language,
      includeAudio: true,
      includeBgm: true,
      voiceProvider,
      voiceSpeed,
      voicePitch,
      voiceTone,
      templateId: itemTpl.id,
      animationPresetId: resolvedAnim.id,
      frameStyle: itemFrameStyle || null,
      autoQueueSocial: Boolean(params.autoQueueSocial),
      autoQueueMultiAccount: Boolean(params.autoQueueMultiAccount),
      dryRun: params.dryRun,
      brandGroupId: params.brandGroupId ?? null,
      categoryId: params.categoryId ?? null,
      seedVariant: variantTag,
      targetAccountIds: params.targetAccountIds,
      manualTrigger: Boolean(params.manualTrigger),
    };
    const genSource = params.manualTrigger ? 'manual_pack' : 'autopilot';
    const genReason = `${params.manualTrigger ? 'Manual brand pack' : 'Daily autopilot'} video (${item.contentType} · ${item.signOrNumber} · ${language.toUpperCase()})`;
    await db.run(
      `INSERT INTO render_jobs (job_id, job_type, status, progress, format, theme, input_manifest, brand_group_id, generation_source, generation_reason)
       VALUES (?, 'daily_auto_video', 'QUEUED', 0, ?, ?, ?, ?, ?, ?)`,
      [
        jobId,
        format,
        itemTpl.name,
        JSON.stringify(manifest),
        params.brandGroupId ?? null,
        genSource,
        genReason,
      ]
    );
    queuedSpecs.push({
      jobId,
      item,
      itemTemplateId: itemTpl.id,
      itemThemeName: itemTpl.name,
      itemFrameStyle,
    });
  }

  // Enqueue onto the parallel round-robin worker pool so multiple brands render fairly & simultaneously
  const claimedHooks = new Set<number>();
  for (const spec of queuedSpecs) {
    pendingBatchTasks.push({
      db,
      jobId: spec.jobId,
      date: params.date,
      locationId: loc.id,
      language,
      format,
      item: spec.item,
      itemTemplateId: spec.itemTemplateId,
      itemThemeName: spec.itemThemeName,
      itemFrameStyle: spec.itemFrameStyle,
      animationPresetId: resolvedAnim.id,
      voiceProvider,
      voiceSpeed,
      voicePitch,
      voiceTone,
      autoQueueSocial: Boolean(params.autoQueueSocial),
      autoQueueMultiAccount: Boolean(params.autoQueueMultiAccount),
      dryRun: params.dryRun,
      claimedHooks,
      brandGroupId: params.brandGroupId ?? null,
      categoryId: params.categoryId ?? null,
      seedVariant: variantTag,
      targetAccountIds: params.targetAccountIds,
      manualTrigger: Boolean(params.manualTrigger),
    });
    queuedJobIds.add(spec.jobId);
  }
  pumpBatchQueue();

  return { batchId, jobIds: queuedSpecs.map((q) => q.jobId), status: 'QUEUED', assignedTemplates };
}

export async function processDueSocialQueue(db: AppDb, limit = 5): Promise<{
  processed: number;
  published: number;
  rescheduled: number;
  failed: number;
}> {
  const nowIso = new Date().toISOString();
  const leaseUntilIso = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const workerId = `legacy_${process.pid}_${crypto.randomBytes(2).toString('hex')}`;

  // Legacy queue MUST only handle single-account (account_id IS NULL), approved, live (non-dry-run) jobs
  // so multi-account jobs never bypass Autopilot approval, brand pause, dry-run, or cap controls.
  const dueRows = await db.all<{
    id: number;
    account_id?: number | null;
    job_id: string;
    platform: SocialPlatform;
    title: string;
    caption: string;
    hashtags: string;
    media_path: string;
    format: string;
    attempts: number;
  }>(
    `SELECT * FROM social_publish_queue
     WHERE status = 'SCHEDULED'
       AND account_id IS NULL
       AND approval_status = 'approved'
       AND (dry_run = 0 OR dry_run IS NULL)
       AND scheduled_for_utc <= ?
       AND (next_retry_at IS NULL OR next_retry_at <= ?)
       AND (locked_until IS NULL OR locked_until < ?)
     ORDER BY scheduled_for_utc ASC LIMIT ?`,
    [nowIso, nowIso, nowIso, limit]
  );

  let processed = 0;
  let published = 0;
  let rescheduled = 0;
  let failed = 0;

  for (const row of dueRows) {
    const leased = await db.run(
      `UPDATE social_publish_queue
       SET locked_by = ?, locked_until = ?
       WHERE id = ? AND status = 'SCHEDULED' AND (locked_until IS NULL OR locked_until < ?)`,
      [workerId, leaseUntilIso, row.id, nowIso]
    );
    if (leased.changes === 0) continue;
    processed++;

    try {
      const check = await validatePublishCompliance(db, {
        platform: row.platform,
        accountId: null,
        jobId: row.job_id,
        mediaPath: row.media_path,
        format: row.format,
      });

      if (!check.allowed) {
        if (check.retryAfterMinutes && check.retryAfterMinutes > 0) {
          const nextTs = new Date(Date.now() + check.retryAfterMinutes * 60 * 1000).toISOString();
          await db.run(
            `UPDATE social_publish_queue
             SET next_retry_at = ?, error_message = ?, locked_by = NULL, locked_until = NULL
             WHERE id = ?`,
            [nextTs, check.reason || 'Paced by anti-spam interval', row.id]
          );
          rescheduled++;
        } else {
          await db.run(
            `UPDATE social_publish_queue
             SET status = 'SKIPPED_CAP', error_message = ?, locked_by = NULL, locked_until = NULL
             WHERE id = ?`,
            [check.reason || 'Skipped by compliance rule', row.id]
          );
        }
        continue;
      }

      const markedUploading = await db.run(
        `UPDATE social_publish_queue
         SET status = 'UPLOADING', attempts = attempts + 1
         WHERE id = ? AND status = 'SCHEDULED' AND locked_by = ?`,
        [row.id, workerId]
      );
      if (markedUploading.changes === 0) {
        await db.run(
          `UPDATE social_publish_queue SET locked_by = NULL, locked_until = NULL WHERE id = ? AND locked_by = ?`,
          [row.id, workerId]
        );
        continue;
      }

      const res = await publishVideoToPlatform(db, {
        platform: row.platform,
        accountId: null,
        jobId: row.job_id,
        title: row.title,
        caption: row.caption,
        hashtags: row.hashtags,
        mediaPath: row.media_path,
        format: row.format,
      });
      await db.run(
        `UPDATE social_publish_queue
         SET status = 'PUBLISHED', remote_post_id = ?, remote_url = ?, error_message = NULL,
             error_class = 'NONE', published_at = ?, locked_by = NULL, locked_until = NULL
         WHERE id = ?`,
        [res.remotePostId, res.remoteUrl, new Date().toISOString(), row.id]
      );
      published++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const httpStatus = (err as { httpStatus?: number }).httpStatus ?? null;
      const isAmbiguousUpload =
        (httpStatus !== null && httpStatus >= 500 && httpStatus !== 501) ||
        /timeout|timed? out|econnreset|socket hang up|fetch failed|502|503|504/i.test(msg);

      if (isAmbiguousUpload) {
        await db.run(
          `UPDATE social_publish_queue
           SET status = 'FAILED', error_class = 'DUPLICATE_RISK', error_message = ?,
               locked_by = NULL, locked_until = NULL
           WHERE id = ?`,
          [`Ambiguous upload error — verify on ${row.platform} before retrying: ${msg}`.slice(0, 1000), row.id]
        );
        failed++;
        continue;
      }

      const classified = classifyPublishError(msg, httpStatus);
      const nextAttempts = row.attempts + 1;
      if (classified.retryable && nextAttempts < 3) {
        const backoffMin = classified.errorClass === 'RATE_LIMIT' ? 30 * nextAttempts : 15 * nextAttempts;
        const retryAt = new Date(Date.now() + backoffMin * 60 * 1000).toISOString();
        await db.run(
          `UPDATE social_publish_queue
           SET status = 'SCHEDULED', next_retry_at = ?, error_class = ?, error_message = ?,
               locked_by = NULL, locked_until = NULL
           WHERE id = ?`,
          [retryAt, classified.errorClass, msg.slice(0, 1000), row.id]
        );
        rescheduled++;
      } else {
        await db.run(
          `UPDATE social_publish_queue
           SET status = 'FAILED', error_class = ?, error_message = ?,
               locked_by = NULL, locked_until = NULL
           WHERE id = ?`,
          [classified.errorClass, msg.slice(0, 1000), row.id]
        );
        failed++;
      }
    }
  }

  return { processed, published, rescheduled, failed };
}
