import {
  KEPT_LORD_KEY_SET,
  KeptLordKey,
  TemplateRotationConfig,
  getEligibleTemplatesForRotation,
  pickRotatedTemplate,
} from './templateRotation';
import {
  BrandExpansionSlug,
  getBrandExpansionTemplateIdsBySlug,
  isBrandExpansionTemplateId,
} from './brandDesignExpansion';
import { TEMPLATE_LIST, VideoTemplateConfig, VideoTemplateId } from './videoDesignSystem';

export interface BrandIdentity {
  brandName: string;
  brandWordmark: string;
  handleLabel: string;
  websiteLabel: string;
  ctaTagline: string;
  ctaSubscribeLabel: string;
  ctaSubscribeSub: string;
  hashtagBase: string;
}

export interface RawBrandIdentityInput {
  name?: string | null;
  brandWordmark?: string | null;
  handleLabel?: string | null;
  websiteLabel?: string | null;
  ctaTagline?: string | null;
  ctaSubscribeLabel?: string | null;
  ctaSubscribeSub?: string | null;
  hashtagBase?: string | null;
}

export type BrandDesignPreset = 'all372' | 'expansion300' | 'all72' | 'light36' | 'dark36' | 'lord';

export interface BrandReadinessInput {
  brandName: string;
  activeDesignCount: number;
  activeHookCountHi: number;
  activeHookCountEn: number;
  languageScope: 'hi' | 'en' | 'common';
  includeVideos?: boolean;
  includeCarousels?: boolean;
  includeImages?: boolean;
}

export interface BrandReadinessResult {
  ready: boolean;
  errors: string[];
  warnings: string[];
}

function slugifyBrandToken(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();
  return cleaned || 'dashamarg';
}

function toPascalBrandTag(raw: string): string {
  const words = raw
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '#Dashamarg';
  const joined = words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return `#${joined.slice(0, 32)}`;
}

/**
 * Resolves a complete, safe BrandIdentity for a Brand ID without ever leaking another brand's name, handle, or URL.
 */
export function resolveBrandIdentity(input?: RawBrandIdentityInput | null): BrandIdentity {
  const rawName = (input?.name || '').trim();
  const brandName = rawName || 'DashaMarg';
  const isDefaultDashamarg = !rawName || /^dasha\s*marg$/i.test(rawName);
  const slug = isDefaultDashamarg ? 'dashamarg' : slugifyBrandToken(rawName);

  const brandWordmark = (input?.brandWordmark || '').trim() || brandName;

  const rawHandle = (input?.handleLabel || '').trim();
  const handleLabel = rawHandle
    ? rawHandle.startsWith('@')
      ? rawHandle
      : `@${rawHandle.replace(/^@+/, '')}`
    : `@${slug}`;

  const rawWebsite = (input?.websiteLabel || '').trim();
  const websiteLabel = rawWebsite || `${slug}.com`;

  const ctaTagline = (input?.ctaTagline || '').trim();
  const ctaSubscribeLabel = (input?.ctaSubscribeLabel || '').trim() || 'FOLLOW';
  const ctaSubscribeSub = (input?.ctaSubscribeSub || '').trim();

  const rawHashtag = (input?.hashtagBase || '').trim();
  const hashtagBase = rawHashtag
    ? rawHashtag.startsWith('#')
      ? rawHashtag
      : `#${rawHashtag.replace(/^#+/, '')}`
    : isDefaultDashamarg
      ? '#Dashamarg'
      : toPascalBrandTag(brandWordmark);

  return {
    brandName,
    brandWordmark,
    handleLabel,
    websiteLabel,
    ctaTagline,
    ctaSubscribeLabel,
    ctaSubscribeSub,
    hashtagBase,
  };
}

export function buildFollowCtaLabel(identity: BrandIdentity, isHindi: boolean): string {
  const label = (identity.handleLabel || '@dashamarg').trim();
  return isHindi ? `फॉलो करें ${label}` : `FOLLOW ${label}`;
}

export function buildBrandHashtags(baseTags: string[], identity: BrandIdentity): string {
  const isDefaultDashamarg = /^dasha\s*marg$/i.test(identity.brandWordmark);
  const cleaned = baseTags
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => isDefaultDashamarg || !/^#dashamarg$/i.test(t));
  const merged = Array.from(new Set([identity.hashtagBase, ...cleaned]));
  return merged.join(' ');
}

export function selectStarterDesignTemplateIds(
  preset: BrandDesignPreset,
  lordKey?: KeptLordKey | 'all' | null,
  expansionSlug?: BrandExpansionSlug | null
): VideoTemplateId[] {
  const kept = TEMPLATE_LIST.filter(
    (t) => KEPT_LORD_KEY_SET.has(t.deityKey) && !isBrandExpansionTemplateId(t.id)
  );
  if (preset === 'expansion300') {
    if (!expansionSlug) return [];
    return getBrandExpansionTemplateIdsBySlug(expansionSlug) as VideoTemplateId[];
  }
  if (preset === 'all372') {
    const baseIds = kept.map((t) => t.id);
    if (!expansionSlug) return baseIds;
    const expansionIds = getBrandExpansionTemplateIdsBySlug(expansionSlug) as VideoTemplateId[];
    return Array.from(new Set([...baseIds, ...expansionIds]));
  }
  if (preset === 'light36') {
    return kept.filter((t) => t.colors.isLightTheme).map((t) => t.id);
  }
  if (preset === 'dark36') {
    return kept.filter((t) => !t.colors.isLightTheme).map((t) => t.id);
  }
  if (preset === 'lord') {
    if (lordKey && lordKey !== 'all' && KEPT_LORD_KEY_SET.has(lordKey)) {
      return kept.filter((t) => t.deityKey === lordKey).map((t) => t.id);
    }
    return kept.map((t) => t.id);
  }
  return kept.map((t) => t.id);
}

/**
 * Strictly scopes available templates to a Brand's own active design list.
 * Never falls back to global/other-brand templates when strictIsolation is true.
 */
export function scopeBrandTemplatePool(
  brandAllowedTemplateIds: string[],
  rotationConfig?: Partial<TemplateRotationConfig> | null,
  strictIsolation = true
): VideoTemplateConfig[] {
  if (strictIsolation && brandAllowedTemplateIds.length === 0) {
    return [];
  }
  return getEligibleTemplatesForRotation(rotationConfig, brandAllowedTemplateIds, strictIsolation);
}

/**
 * Evaluates whether a Brand has isolated Designs & Hooks ready for autonomous generation.
 */
export function validateBrandReadiness(input: BrandReadinessInput): BrandReadinessResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const formatsActive = input.includeVideos !== false || input.includeCarousels !== false || input.includeImages !== false;

  if (!formatsActive) {
    errors.push(`"${input.brandName}" has all output formats (Videos, Carousels, Images) turned off.`);
  }

  if (input.activeDesignCount <= 0) {
    errors.push(
      `"${input.brandName}" has 0 active designs. Open Brand Studio -> Designs to add or import designs for this brand.`
    );
  }

  const needsHi = input.languageScope === 'hi' || input.languageScope === 'common';
  const needsEn = input.languageScope === 'en' || input.languageScope === 'common';

  if (needsHi && input.activeHookCountHi <= 0) {
    errors.push(
      `"${input.brandName}" has 0 active Hindi hooks. Open Brand Studio -> Hooks to add or import Hindi hooks.`
    );
  }
  if (needsEn && input.activeHookCountEn <= 0) {
    errors.push(
      `"${input.brandName}" has 0 active English hooks. Open Brand Studio -> Hooks to add or import English hooks.`
    );
  }

  if (input.activeDesignCount > 0 && input.activeDesignCount < 4) {
    warnings.push(
      `Only ${input.activeDesignCount} active design(s) in "${input.brandName}" — add more for richer daily rotation variety.`
    );
  }

  return {
    ready: errors.length === 0,
    errors,
    warnings,
  };
}

export type BrandTestMediaType = 'video' | 'carousel' | 'image';
export type BrandContentTopic = 'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry';

export interface BrandTestPlanInput {
  brandName: string;
  languageScope: 'hi' | 'en' | 'common';
  contentTypes: BrandContentTopic[];
  signMode: 'top3' | 'all12' | 'triple4' | 'none';
  videoFormat: 'vertical' | 'landscape' | 'square';
  allowedTemplateIds: string[];
  activeHookCountHi: number;
  activeHookCountEn: number;
  rotationConfig?: Partial<TemplateRotationConfig> | null;
  usedIdsToday?: Set<string>;
  previousDayLastId?: string | null;
  requested: {
    mediaType?: BrandTestMediaType;
    contentType?: BrandContentTopic;
    language?: 'hi' | 'en';
    templateId?: string;
    rashiMode?: 'single' | 'triple';
    signOrNumber?: string;
    tripleSigns?: string[];
    batchIndex?: number;
    carouselFormat?: '4:5' | '1:1' | '16:9';
    videoFormat?: 'vertical' | 'landscape' | 'square';
  };
  seedKey: string;
}

export interface BrandTestPlanResult {
  mediaType: BrandTestMediaType;
  contentType: BrandContentTopic;
  language: 'hi' | 'en';
  template: VideoTemplateConfig;
  rashiMode: 'single' | 'triple';
  signOrNumber: string;
  tripleSigns?: string[];
  batchIndex: number;
  videoFormat: 'vertical' | 'landscape' | 'square';
  carouselFormat: '4:5' | '1:1' | '16:9';
}

export function resolveBrandTestPlan(input: BrandTestPlanInput): BrandTestPlanResult {
  const mediaType: BrandTestMediaType = input.requested.mediaType || 'video';
  const availableTopics: BrandContentTopic[] =
    input.contentTypes.length > 0 ? input.contentTypes : ['rashifal'];

  let contentType: BrandContentTopic = availableTopics[0];
  if (input.requested.contentType) {
    if (!availableTopics.includes(input.requested.contentType)) {
      throw new Error(
        `Brand "${input.brandName}" is scoped to [${availableTopics.join(', ')}] and cannot generate "${input.requested.contentType}".`
      );
    }
    contentType = input.requested.contentType;
  }

  let language: 'hi' | 'en' = input.languageScope === 'en' ? 'en' : 'hi';
  if (input.requested.language) {
    if (input.languageScope !== 'common' && input.requested.language !== input.languageScope) {
      throw new Error(
        `Brand "${input.brandName}" only permits "${input.languageScope}" language content.`
      );
    }
    language = input.requested.language;
  }

  if (input.allowedTemplateIds.length === 0) {
    throw new Error(
      `Brand "${input.brandName}" has 0 active designs. Activate or import designs before running Test Lab.`
    );
  }

  const hooksForLang = language === 'hi' ? input.activeHookCountHi : input.activeHookCountEn;
  if (hooksForLang <= 0) {
    throw new Error(
      `Brand "${input.brandName}" has 0 active ${language === 'hi' ? 'Hindi' : 'English'} hooks. Add or import hooks first.`
    );
  }

  let template: VideoTemplateConfig;
  if (input.requested.templateId && input.requested.templateId !== 'auto') {
    if (!input.allowedTemplateIds.includes(input.requested.templateId)) {
      throw new Error(
        `Design "${input.requested.templateId}" is not in "${input.brandName}"'s active isolated design library.`
      );
    }
    const found = TEMPLATE_LIST.find((t) => t.id === input.requested.templateId);
    if (!found) {
      throw new Error(`Design "${input.requested.templateId}" was not found.`);
    }
    template = found;
  } else {
    template = pickRotatedTemplate({
      config: input.rotationConfig || {
        enabled: true,
        pool: 'all',
        lordKey: 'all',
        avoidSameDayRepeats: true,
        avoidPreviousDayStreak: true,
      },
      seedKey: input.seedKey,
      usedIdsToday: input.usedIdsToday,
      previousDayLastId: input.previousDayLastId,
      allowedTemplateIds: input.allowedTemplateIds,
      strictAllowedOnly: true,
    }).template;
  }

  const rashiMode: 'single' | 'triple' =
    contentType === 'rashifal' && mediaType === 'video'
      ? input.requested.rashiMode || (input.signMode === 'triple4' || input.signMode === 'all12' ? 'triple' : 'single')
      : 'single';

  const defaultSignOrNumber =
    contentType === 'panchang'
      ? 'daily'
      : contentType === 'numerology'
        ? mediaType === 'carousel'
          ? 'all9'
          : 'mulank-1'
        : contentType === 'dosh_upay'
          ? 'dosh-mangal'
          : contentType === 'vastu'
            ? 'vastu-ne'
            : contentType === 'palmistry'
              ? 'palm-auto'
              : contentType === 'knowledge'
                ? 'auto'
                : mediaType === 'carousel'
                  ? 'all12'
                  : 'mesh';

  const signOrNumber = (input.requested.signOrNumber || '').trim() || defaultSignOrNumber;
  const batchIndex =
    typeof input.requested.batchIndex === 'number' && Number.isFinite(input.requested.batchIndex)
      ? Math.max(0, Math.min(3, Math.floor(input.requested.batchIndex)))
      : 0;

  return {
    mediaType,
    contentType,
    language,
    template,
    rashiMode,
    signOrNumber,
    tripleSigns: input.requested.tripleSigns,
    batchIndex,
    videoFormat: input.requested.videoFormat || input.videoFormat || 'vertical',
    carouselFormat: input.requested.carouselFormat || '4:5',
  };
}

export interface UnwrappedVideoJobStatus {
  status: string;
  progress: number;
  error: string | null;
}

/**
 * Normalizes both `{ job: { status, progress, error_message } }` and flat `{ status, progress }`
 * payloads returned by `/api/v1/videos/jobs/:jobId`.
 */
export function unwrapVideoJobStatus(payload: unknown): UnwrappedVideoJobStatus {
  if (!payload || typeof payload !== 'object') {
    return { status: 'QUEUED', progress: 0, error: null };
  }
  const obj = payload as Record<string, unknown>;
  const inner =
    obj.job && typeof obj.job === 'object' ? (obj.job as Record<string, unknown>) : obj;

  const rawStatus = typeof inner.status === 'string' ? inner.status.trim().toUpperCase() : '';
  const status = rawStatus || 'QUEUED';
  const rawProgress = Number(inner.progress);
  const progress = Number.isFinite(rawProgress)
    ? Math.max(0, Math.min(100, Math.round(rawProgress)))
    : 0;
  const error =
    typeof inner.error_message === 'string' && inner.error_message.trim()
      ? inner.error_message.trim()
      : typeof inner.error === 'string' && inner.error.trim()
        ? inner.error.trim()
        : null;

  return { status, progress, error };
}

/**
 * Returns true when an HTTP/fetch failure looks like a transient proxy or server warmup error (502/503/504).
 */
export function isTransientGatewayErrorMessage(message: string): boolean {
  const m = (message || '').toLowerCase();
  return (
    /\b502\b/.test(m) ||
    /\b503\b/.test(m) ||
    /\b504\b/.test(m) ||
    m.includes('bad gateway') ||
    m.includes('service unavailable') ||
    m.includes('failed to fetch') ||
    m.includes('networkerror') ||
    m.includes('network request failed')
  );
}

export interface BrandTestRotationHistoryEntry {
  templateId: string;
  autoRotate?: boolean;
  rotationCycle?: number;
}

/**
 * Computes the next non-repeating cycle state for Brand Test Lab auto-rotation
 * from newest-first brand test history entries. Manual single-design picks never
 * disrupt the auto-rotation cycle, and resetting after exhausting all eligible
 * designs still excludes the immediately previous design to prevent streaks.
 */
export function computeTestRotationCycleState(params: {
  historyNewestFirst: BrandTestRotationHistoryEntry[];
  eligibleTemplateIds: string[];
}): { usedIds: Set<string>; previousLastId: string | null; cycle: number } {
  const eligibleSet = new Set(params.eligibleTemplateIds);
  const poolSize = eligibleSet.size;
  if (poolSize === 0) {
    return { usedIds: new Set<string>(), previousLastId: null, cycle: 1 };
  }

  const valid = params.historyNewestFirst.filter((e) => e.templateId && eligibleSet.has(e.templateId));
  if (valid.length === 0) {
    return { usedIds: new Set<string>(), previousLastId: null, cycle: 1 };
  }

  const autoEntries = valid.filter((e) => e.autoRotate !== false);
  const previousLastId = autoEntries[0]?.templateId ?? valid[0].templateId;

  if (autoEntries.length === 0) {
    return { usedIds: new Set<string>(), previousLastId, cycle: 1 };
  }

  const latestCycle =
    typeof autoEntries[0].rotationCycle === 'number' && Number.isFinite(autoEntries[0].rotationCycle)
      ? Math.max(1, Math.floor(autoEntries[0].rotationCycle))
      : null;

  const usedIds = new Set<string>();
  if (latestCycle !== null) {
    for (const entry of autoEntries) {
      if (entry.rotationCycle === latestCycle) {
        usedIds.add(entry.templateId);
      }
    }
  } else {
    for (const entry of autoEntries) {
      if (usedIds.size >= poolSize) break;
      usedIds.add(entry.templateId);
    }
  }

  const cycleBase = latestCycle ?? 1;
  if (usedIds.size >= poolSize) {
    return { usedIds: new Set<string>(), previousLastId, cycle: cycleBase + 1 };
  }

  return { usedIds, previousLastId, cycle: cycleBase };
}

export interface RenderJobMeta {
  language: 'hi' | 'en' | null;
  summaryLabel: string | null;
  manualTrigger: boolean;
}

const RENDER_SIGN_LABELS: Record<string, string> = {
  mesh: 'Mesh',
  vrishabh: 'Vrishabh',
  mithun: 'Mithun',
  kark: 'Kark',
  singh: 'Singh',
  kanya: 'Kanya',
  tula: 'Tula',
  vrishchik: 'Vrishchik',
  dhanu: 'Dhanu',
  makar: 'Makar',
  kumbh: 'Kumbh',
  meen: 'Meen',
};

const TRIPLE_SIGN_LABELS: Record<string, string> = {
  '3rashi_1': 'Mesh · Vrishabh · Mithun',
  '3rashi_2': 'Kark · Singh · Kanya',
  '3rashi_3': 'Tula · Vrishchik · Dhanu',
  '3rashi_4': 'Makar · Kumbh · Meen',
};

const CONTENT_TYPE_LABELS: Record<string, string> = {
  panchang: 'Panchang',
  rashifal: 'Rashifal',
  numerology: 'Numerology',
  dosh_upay: 'Dosh & Upay',
  vastu: 'Vastu',
  palmistry: 'Palmistry',
};

export function parseRenderJobMeta(inputManifest: string | null | undefined): RenderJobMeta {
  if (!inputManifest) {
    return { language: null, summaryLabel: null, manualTrigger: false };
  }
  try {
    const parsed = JSON.parse(inputManifest) as {
      language?: unknown;
      contentType?: unknown;
      signOrNumber?: unknown;
      tripleSigns?: unknown;
      manualTrigger?: unknown;
    };
    const lang = parsed.language === 'hi' || parsed.language === 'en' ? parsed.language : null;
    const manualTrigger = Boolean(parsed.manualTrigger);

    let summaryLabel: string | null = null;
    if (Array.isArray(parsed.tripleSigns) && parsed.tripleSigns.length > 0) {
      summaryLabel = parsed.tripleSigns
        .map((s) => RENDER_SIGN_LABELS[String(s)] || String(s))
        .join(' · ');
    } else if (typeof parsed.signOrNumber === 'string' && parsed.signOrNumber.trim()) {
      const key = parsed.signOrNumber.trim();
      if (TRIPLE_SIGN_LABELS[key]) {
        summaryLabel = TRIPLE_SIGN_LABELS[key];
      } else if (RENDER_SIGN_LABELS[key]) {
        summaryLabel = RENDER_SIGN_LABELS[key];
      } else if (key.startsWith('mulank-')) {
        summaryLabel = `Mulank ${key.replace('mulank-', '')}`;
      } else if (typeof parsed.contentType === 'string' && CONTENT_TYPE_LABELS[parsed.contentType]) {
        summaryLabel = CONTENT_TYPE_LABELS[parsed.contentType];
      } else {
        summaryLabel = key;
      }
    } else if (typeof parsed.contentType === 'string' && CONTENT_TYPE_LABELS[parsed.contentType]) {
      summaryLabel = CONTENT_TYPE_LABELS[parsed.contentType];
    }

    return { language: lang, summaryLabel, manualTrigger };
  } catch {
    return { language: null, summaryLabel: null, manualTrigger: false };
  }
}


