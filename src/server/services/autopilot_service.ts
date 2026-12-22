import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import type { AppDb } from '../db/app_db';
import { isUniqueConstraintError } from '../db/app_db';
import { config } from '../config';
import {
  decryptCredentialPayload,
  encryptCredentialPayload,
  maskSecretValue,
  signPublicAssetToken,
  signPublicMediaToken,
} from '../core/crypto_vault';
import { resolveConfinedPath } from '../core/security';
import { buildOAuth1Header, formatCompliantPostCopy, PLATFORM_POLICIES, SocialPlatform } from '../engines/social_publisher';
import { generateCarouselOrImageDeck, generateDailyCarouselBatch } from '../engines/carousel_engine';
import {
  DEFAULT_TEMPLATE_ROTATION,
  KeptLordKey,
  normalizeTemplateRotationConfig,
  TemplateRotationConfig,
} from '../../shared/templateRotation';
import {
  BrandDesignPreset,
  resolveBrandIdentity,
  validateBrandReadiness,
} from '../../shared/brandIsolation';
import { appendFullDisclaimer, FULL_DESCRIPTION_DISCLAIMER_TEXT } from '../../shared/legalDisclaimer';
import type {
  BrandAccountCard,
  BrandContentDestination,
  BrandContentItem,
  BrandDashboardPayload,
  BrandGeneratingJob,
  BrandSummaryItem,
  ConnectionDiagnosticsResult,
  DiagnosticCheckItem,
} from '../../shared/brandWorkspaceTypes';
import {
  computeEffectiveDailyCap,
  computeTokenExpiryStatus,
  parseMetaRateLimitHeaders,
} from './publish_audit_service';
import {
  createDryRunTransport,
  EngineAccountProfile,
  executePublishPipeline,
  PublishAbortedBeforeSendError,
  PublishTransport,
} from './publishing_engine';
import { recoverStaleQueueLeases, workerPool } from './worker_pool_service';
import {
  getAllowedTemplateIdsForBrand,
  getBrandIdentityForGroup,
  getBrandReadinessSummary,
  importBrandDesignPack,
  importStarterHooksForBrand,
  StarterHookPack,
} from './brand_studio_service';

export type AccountLanguageScope = 'hi' | 'en' | 'common';
export type AccountContentType = 'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry';
export type AccountMediaFormat = 'video' | 'carousel' | 'image';

export interface SocialAccountProfileView {
  id: number;
  profileKey: string;
  platform: SocialPlatform;
  accountLabel: string;
  handle: string;
  languageScope: AccountLanguageScope;
  contentTypes: AccountContentType[];
  allowedFormats: AccountMediaFormat[];
  configured: boolean;
  maskedHint: string;
  dailyCap: number;
  minIntervalMinutes: number;
  windowStartIst: string;
  windowEndIst: string;
  jitterMinutes: number;
  defaultFormat: 'vertical' | 'landscape' | 'square';
  isEnabled: boolean;
  isPausedByHealth: boolean;
  consecutiveFailures: number;
  tosComplianceAck: boolean;
  tokenExpiresAt: string | null;
  lastVerifiedAt: string | null;
  lastError: string | null;
  postsLast24h: number;
  queuedCount: number;
  healthStatus: 'healthy' | 'warning' | 'paused' | 'unconfigured';
  // Phase 1 anti-ban & identity fields
  gcpProjectId: string;
  warmupEnabled: boolean;
  warmupStartedAt: string | null;
  warmupStage: 'off' | 'day_1_7' | 'day_8_14' | 'mature';
  accountAgeDays: number;
  effectiveDailyCap: number;
  accountNiche: string;
  watermarkLabel: string;
  restDays: string[];
  hashtagPack: string[];
  ctaVariant: string;
  policyPaused: boolean;
  rateLimitUsagePct: number;
  rateLimitResetAt: string | null;
  tokenDaysLeft: number | null;
  tokenAlertLevel: 'ok' | 'warn_14d' | 'warn_7d' | 'critical_2d' | 'expired' | 'unknown';
  lastPublishedAt: string | null;
  lastPublishedUrl: string | null;
  brandGroupId: number | null;
  lastDiagnostics: ConnectionDiagnosticsResult | null;
  createdAt?: string | null;
}

export interface BrandGroupView {
  id: number;
  groupKey: string;
  name: string;
  languageScope: AccountLanguageScope;
  contentTypes: AccountContentType[];
  signMode: 'top3' | 'all12' | 'triple4' | 'none';
  videoFormat: 'vertical' | 'landscape' | 'square';
  voiceProvider: string;
  includeVideos: boolean;
  includeCarousels: boolean;
  includeImages: boolean;
  isEnabled: boolean;
  autoGenerateEnabled: boolean;
  autoPostEnabled: boolean;
  brandWordmark: string;
  handleLabel: string;
  websiteLabel: string;
  ctaTagline: string;
  ctaSubscribeLabel: string;
  ctaSubscribeSub: string;
  hashtagBase: string;
  rotationPool: 'all' | 'light' | 'dark' | 'lord';
  rotationLordKey: KeptLordKey | 'all';
  avoidSameDayRepeats: boolean;
  avoidPrevDayStreak: boolean;
  activeDesignCount: number;
  totalDesignCount: number;
  activeHookCount: number;
  activeHookCountHi: number;
  activeHookCountEn: number;
  readinessReady: boolean;
  readinessErrors: string[];
  readinessWarnings: string[];
  queuedCount: number;
  postedTodayCount: number;
  renderingCount: number;
  notes: string;
  description: string;
  logoAssetId: number | null;
  defaultSchedule: {
    generationTimeIst?: string;
    windowStartIst?: string;
    windowEndIst?: string;
  };
  accounts: SocialAccountProfileView[];
  platformSlots: Record<SocialPlatform, number>;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AutopilotConfig {
  enabled: boolean;
  emergencyStop: boolean;
  dryRun: boolean;
  requireManualApproval: boolean;
  windowStartIst: string;
  windowEndIst: string;
  generationLeadTimeIst: string;
  autoGenerateVideos: boolean;
  autoGenerateCarousels: boolean;
  autoGenerateImages: boolean;
  enabledLanguages: AccountLanguageScope[];
  enabledContentTypes: AccountContentType[];
  signMode: 'top3' | 'all12' | 'triple4' | 'none';
  ttsMode: 'local_only' | 'hybrid' | 'cloud_allowed';
  youtubeDailyQuotaLimit: number;
  templateRotation: TemplateRotationConfig;
}

export const DEFAULT_AUTOPILOT_CONFIG: AutopilotConfig = {
  enabled: false,
  emergencyStop: false,
  dryRun: true,
  requireManualApproval: true,
  windowStartIst: config.autopilotWindowStartIst || '06:00',
  windowEndIst: config.autopilotWindowEndIst || '20:00',
  generationLeadTimeIst: '05:15',
  autoGenerateVideos: true,
  autoGenerateCarousels: true,
  autoGenerateImages: true,
  enabledLanguages: ['hi', 'en', 'common'],
  enabledContentTypes: ['panchang', 'rashifal', 'numerology', 'knowledge'],
  signMode: 'all12',
  ttsMode: config.ttsMode || 'hybrid',
  youtubeDailyQuotaLimit: 10000,
  templateRotation: { ...DEFAULT_TEMPLATE_ROTATION },
};

export async function logAutomationEvent(
  db: AppDb,
  params: {
    level: 'info' | 'warn' | 'error';
    category: string;
    message: string;
    accountId?: number | null;
    brandGroupId?: number | null;
    platform?: string | null;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  let resolvedBrandGroupId: number | null = params.brandGroupId ?? null;
  if (resolvedBrandGroupId === null && params.accountId) {
    const acc = await db.get<{ brand_group_id: number | null }>(
      `SELECT brand_group_id FROM social_account_profiles WHERE id = ?`,
      params.accountId
    ).catch(() => null);
    resolvedBrandGroupId = acc?.brand_group_id ?? null;
  }
  await db.run(
    `INSERT INTO automation_logs (level, category, account_id, brand_group_id, platform, message, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    params.level,
    params.category,
    params.accountId ?? null,
    resolvedBrandGroupId,
    params.platform ?? null,
    params.message,
    JSON.stringify(params.details || {})
  );
}

export async function getAutopilotConfig(db: AppDb): Promise<AutopilotConfig> {
  const row = await db.get<{ value: string }>(`SELECT value FROM app_settings WHERE key = 'autopilot'`);
  if (!row) {
    return {
      ...DEFAULT_AUTOPILOT_CONFIG,
      templateRotation: { ...DEFAULT_TEMPLATE_ROTATION },
    };
  }
  try {
    const parsed = JSON.parse(row.value) as Partial<AutopilotConfig>;
    return {
      ...DEFAULT_AUTOPILOT_CONFIG,
      ...parsed,
      templateRotation: normalizeTemplateRotationConfig(parsed.templateRotation),
    };
  } catch {
    return {
      ...DEFAULT_AUTOPILOT_CONFIG,
      templateRotation: { ...DEFAULT_TEMPLATE_ROTATION },
    };
  }
}

export async function saveAutopilotConfig(db: AppDb, patch: Partial<AutopilotConfig>): Promise<AutopilotConfig> {
  const current = await getAutopilotConfig(db);
  const next: AutopilotConfig = {
    ...current,
    ...patch,
    windowStartIst: patch.windowStartIst && /^\d{2}:\d{2}$/.test(patch.windowStartIst) ? patch.windowStartIst : current.windowStartIst,
    windowEndIst: patch.windowEndIst && /^\d{2}:\d{2}$/.test(patch.windowEndIst) ? patch.windowEndIst : current.windowEndIst,
    generationLeadTimeIst:
      patch.generationLeadTimeIst && /^\d{2}:\d{2}$/.test(patch.generationLeadTimeIst)
        ? patch.generationLeadTimeIst
        : current.generationLeadTimeIst,
    templateRotation: patch.templateRotation
      ? normalizeTemplateRotationConfig({ ...current.templateRotation, ...patch.templateRotation })
      : normalizeTemplateRotationConfig(current.templateRotation),
  };
  await db.run(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ('autopilot', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    JSON.stringify(next)
  );

  if (patch.emergencyStop === true && !current.emergencyStop) {
    await logAutomationEvent(db, {
      level: 'warn',
      category: 'emergency_stop',
      message: 'EMERGENCY STOP activated — all automated social publishing halted immediately.',
    });
  } else if (patch.emergencyStop === false && current.emergencyStop) {
    await logAutomationEvent(db, {
      level: 'info',
      category: 'emergency_stop',
      message: 'Emergency stop cleared. Publishing remains gated by enabled, approval, and dry-run settings.',
    });
  }
  return next;
}

// ---------------- IST WINDOW HELPERS ----------------
export function getNowIstParts(now = new Date()): { dateIst: string; timeIst: string; minutesOfDay: number } {
  const dateIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const timeIst = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const [hh, mm] = timeIst.split(':').map(Number);
  return { dateIst, timeIst, minutesOfDay: hh * 60 + mm };
}

export function hhmmToMinutes(hhmm: string, fallback: number): number {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return fallback;
  return Math.max(0, Math.min(23 * 60 + 59, Number(m[1]) * 60 + Number(m[2])));
}

export function isWithinIstWindow(date: Date, startIst = '06:00', endIst = '20:00'): boolean {
  const { minutesOfDay } = getNowIstParts(date);
  const start = hhmmToMinutes(startIst, 6 * 60);
  const end = hhmmToMinutes(endIst, 20 * 60);
  return minutesOfDay >= start && minutesOfDay <= end;
}

/**
 * Converts an IST calendar date (YYYY-MM-DD) + minute offset from IST midnight into a UTC Date.
 * India Standard Time is fixed UTC+05:30 with no daylight saving transitions.
 */
export function istDateMinutesToUtc(dateIst: string, minutesFromMidnight: number): Date {
  const [y, m, d] = dateIst.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, 0, minutesFromMidnight, 0, 0) - 330 * 60 * 1000;
  return new Date(utcMs);
}

export function computeStaggeredIstSlot(params: {
  dateIst: string;
  windowStartIst: string;
  windowEndIst: string;
  slotIndex: number;
  totalSlots: number;
  minIntervalMinutes: number;
  jitterMinutes: number;
  seedKey: string;
}): { utcIso: string; istTime: string } {
  const startMin = hhmmToMinutes(params.windowStartIst, 6 * 60);
  const endMin = hhmmToMinutes(params.windowEndIst, 20 * 60);
  const span = Math.max(60, endMin - startMin);
  const count = Math.max(1, params.totalSlots);
  const step = Math.max(params.minIntervalMinutes, Math.floor(span / count));
  const rawMin = startMin + params.slotIndex * step;
  const jitterSeed = crypto.createHash('sha256').update(params.seedKey).digest()[0];
  const jitterRange = Math.max(0, Math.min(20, params.jitterMinutes));
  const jitterOffset = jitterRange > 0 ? (jitterSeed % (jitterRange * 2 + 1)) - jitterRange : 0;
  const clampedMin = Math.max(startMin, Math.min(endMin, rawMin + jitterOffset));
  const utcDate = istDateMinutesToUtc(params.dateIst, clampedMin);
  const hh = String(Math.floor(clampedMin / 60)).padStart(2, '0');
  const mm = String(clampedMin % 60).padStart(2, '0');
  return { utcIso: utcDate.toISOString(), istTime: `${hh}:${mm}` };
}

// ---------------- MULTI-ACCOUNT PROFILES CRUD ----------------
interface RawSocialProfileRow {
  id: number;
  profile_key: string;
  platform: SocialPlatform;
  account_label: string;
  handle: string;
  language_scope: AccountLanguageScope;
  content_types_json: string;
  allowed_formats_json: string;
  encrypted_credentials: string;
  masked_hint: string;
  daily_cap: number;
  min_interval_minutes: number;
  window_start_ist: string;
  window_end_ist: string;
  jitter_minutes: number;
  default_format: 'vertical' | 'landscape' | 'square';
  is_enabled: number;
  is_paused_by_health: number;
  consecutive_failures: number;
  tos_compliance_ack: number;
  token_expires_at: string | null;
  last_verified_at: string | null;
  last_error: string | null;
  created_at?: string | null;
  gcp_project_id?: string | null;
  warmup_enabled?: number | null;
  warmup_started_at?: string | null;
  account_niche?: string | null;
  watermark_label?: string | null;
  rest_days_json?: string | null;
  hashtag_pack_json?: string | null;
  cta_variant?: string | null;
  policy_paused?: number | null;
  rate_limit_usage_pct?: number | null;
  rate_limit_reset_at?: string | null;
  brand_group_id?: number | null;
  last_published_at?: string | null;
  last_diagnostics_json?: string | Record<string, unknown> | null;
}

interface ProfileCountsMap {
  posts24h: Map<number, number>;
  queued: Map<number, number>;
  lastPub: Map<number, { published_at: string | null; remote_url: string | null }>;
}

async function loadBatchedProfileCounts(db: AppDb): Promise<ProfileCountsMap> {
  const since24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const posts24h = new Map<number, number>();
  const queued = new Map<number, number>();
  const lastPub = new Map<number, { published_at: string | null; remote_url: string | null }>();

  const pubRows = await db.all<{ account_id: number; c: number }>(
    `SELECT account_id, COUNT(*) AS c FROM social_publish_queue
     WHERE account_id IS NOT NULL AND status = 'PUBLISHED' AND dry_run = 0 AND published_at >= ?
     GROUP BY account_id`,
    since24h
  );
  for (const r of pubRows) posts24h.set(r.account_id, Number(r.c || 0));

  const qRows = await db.all<{ account_id: number; c: number }>(
    `SELECT account_id, COUNT(*) AS c FROM social_publish_queue
     WHERE account_id IS NOT NULL AND status = 'SCHEDULED'
     GROUP BY account_id`
  );
  for (const r of qRows) queued.set(r.account_id, Number(r.c || 0));

  const latestRows = await db.all<{ account_id: number; published_at: string | null; remote_url: string | null }>(
    `SELECT q.account_id, q.published_at, q.remote_url
     FROM social_publish_queue q
     INNER JOIN (
       SELECT account_id, MAX(published_at) AS max_pub
       FROM social_publish_queue
       WHERE account_id IS NOT NULL AND status = 'PUBLISHED' AND dry_run = 0
       GROUP BY account_id
     ) m ON m.account_id = q.account_id AND m.max_pub = q.published_at`
  );
  for (const r of latestRows) lastPub.set(r.account_id, { published_at: r.published_at, remote_url: r.remote_url });

  return { posts24h, queued, lastPub };
}

function safeParseStringArray(raw: string | null | undefined, fallback: string[] = []): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : fallback;
  } catch {
    return fallback;
  }
}

async function rowToProfileView(
  db: AppDb,
  row: RawSocialProfileRow,
  counts?: ProfileCountsMap
): Promise<SocialAccountProfileView> {
  let postsLast24h = 0;
  let queuedCount = 0;
  let lastPublishedAt: string | null = null;
  let lastPublishedUrl: string | null = null;

  if (counts) {
    postsLast24h = counts.posts24h.get(row.id) || 0;
    queuedCount = counts.queued.get(row.id) || 0;
    const lp = counts.lastPub.get(row.id);
    lastPublishedAt = lp?.published_at ?? null;
    lastPublishedUrl = lp?.remote_url ?? null;
  } else {
    const since24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const pRow = await db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM social_publish_queue
       WHERE account_id = ? AND status = 'PUBLISHED' AND dry_run = 0 AND published_at >= ?`,
      row.id,
      since24h
    );
    postsLast24h = Number(pRow?.c || 0);
    const qRow = await db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM social_publish_queue
       WHERE account_id = ? AND status = 'SCHEDULED'`,
      row.id
    );
    queuedCount = Number(qRow?.c || 0);
    const lp = await db.get<{ published_at: string | null; remote_url: string | null }>(
      `SELECT published_at, remote_url FROM social_publish_queue
       WHERE account_id = ? AND status = 'PUBLISHED' AND dry_run = 0
       ORDER BY published_at DESC LIMIT 1`,
      row.id
    );
    lastPublishedAt = lp?.published_at ?? null;
    lastPublishedUrl = lp?.remote_url ?? null;
  }

  const configured = Boolean(row.encrypted_credentials && row.encrypted_credentials !== '{}');
  const policyPaused = Boolean(row.policy_paused);
  const warmupEnabled = row.warmup_enabled === undefined || row.warmup_enabled === null ? true : Boolean(row.warmup_enabled);
  const warmup = computeEffectiveDailyCap({
    dailyCap: row.daily_cap,
    warmupEnabled,
    warmupStartedAt: row.warmup_started_at ?? null,
    createdAt: row.created_at ?? null,
  });
  const tokenStatus = computeTokenExpiryStatus(row.token_expires_at);
  const rateLimitUsagePct = Math.max(0, Math.min(100, Number(row.rate_limit_usage_pct || 0)));

  let healthStatus: SocialAccountProfileView['healthStatus'] = 'healthy';
  if (!configured) healthStatus = 'unconfigured';
  else if (row.is_paused_by_health || policyPaused) healthStatus = 'paused';
  else if (
    row.consecutive_failures > 0 ||
    row.last_error ||
    rateLimitUsagePct >= 75 ||
    tokenStatus.tokenAlertLevel === 'expired' ||
    tokenStatus.tokenAlertLevel === 'critical_2d' ||
    tokenStatus.tokenAlertLevel === 'warn_7d'
  ) {
    healthStatus = 'warning';
  }

  return {
    id: row.id,
    profileKey: row.profile_key,
    platform: row.platform,
    accountLabel: row.account_label,
    handle: row.handle,
    languageScope: row.language_scope,
    contentTypes: safeParseStringArray(row.content_types_json, ['panchang', 'rashifal', 'numerology', 'knowledge']) as AccountContentType[],
    allowedFormats: safeParseStringArray(row.allowed_formats_json, ['video', 'carousel', 'image']) as AccountMediaFormat[],
    configured,
    maskedHint: row.masked_hint,
    dailyCap: row.daily_cap,
    minIntervalMinutes: row.min_interval_minutes,
    windowStartIst: row.window_start_ist,
    windowEndIst: row.window_end_ist,
    jitterMinutes: row.jitter_minutes,
    defaultFormat: row.default_format,
    isEnabled: Boolean(row.is_enabled),
    isPausedByHealth: Boolean(row.is_paused_by_health),
    consecutiveFailures: row.consecutive_failures,
    tosComplianceAck: Boolean(row.tos_compliance_ack),
    tokenExpiresAt: row.token_expires_at,
    lastVerifiedAt: row.last_verified_at,
    lastError: row.last_error,
    postsLast24h,
    queuedCount,
    healthStatus,
    gcpProjectId: row.gcp_project_id || 'default',
    warmupEnabled,
    warmupStartedAt: row.warmup_started_at ?? null,
    warmupStage: warmup.warmupStage,
    accountAgeDays: warmup.accountAgeDays,
    effectiveDailyCap: warmup.effectiveDailyCap,
    accountNiche: row.account_niche || '',
    watermarkLabel: row.watermark_label || '',
    restDays: safeParseStringArray(row.rest_days_json, []),
    hashtagPack: safeParseStringArray(row.hashtag_pack_json, []),
    ctaVariant: row.cta_variant || '',
    policyPaused,
    rateLimitUsagePct,
    rateLimitResetAt: row.rate_limit_reset_at ?? null,
    tokenDaysLeft: tokenStatus.tokenDaysLeft,
    tokenAlertLevel: tokenStatus.tokenAlertLevel,
    lastPublishedAt,
    lastPublishedUrl,
    brandGroupId: row.brand_group_id ?? null,
    lastDiagnostics: (() => {
      if (!row.last_diagnostics_json) return null;
      try {
        return (typeof row.last_diagnostics_json === 'string'
          ? JSON.parse(row.last_diagnostics_json)
          : row.last_diagnostics_json) as ConnectionDiagnosticsResult;
      } catch {
        return null;
      }
    })(),
    createdAt: row.created_at ?? null,
  };
}

export async function getFreshSocialProfileById(db: AppDb, accountId: number): Promise<SocialAccountProfileView | null> {
  const row = await db.get<RawSocialProfileRow>(`SELECT * FROM social_account_profiles WHERE id = ?`, accountId);
  if (!row) return null;
  return rowToProfileView(db, row);
}

export async function listSocialProfiles(db: AppDb): Promise<SocialAccountProfileView[]> {
  const rows = await db.all<RawSocialProfileRow>(`SELECT * FROM social_account_profiles ORDER BY platform ASC, id ASC`);
  if (rows.length === 0) return [];
  // Zero N+1: 3 batched GROUP BY queries for the entire fleet
  const counts = await loadBatchedProfileCounts(db);
  return Promise.all(rows.map((r) => rowToProfileView(db, r, counts)));
}

export async function getFleetHealthMatrix(db: AppDb) {
  const profiles = await listSocialProfiles(db);
  const ytQuota = await getYouTubeDailyQuotaStatus(db);
  return {
    profiles,
    youtubeQuota: ytQuota,
    summary: {
      totalAccounts: profiles.length,
      healthy: profiles.filter((p) => p.healthStatus === 'healthy').length,
      warning: profiles.filter((p) => p.healthStatus === 'warning').length,
      paused: profiles.filter((p) => p.healthStatus === 'paused').length,
      unconfigured: profiles.filter((p) => p.healthStatus === 'unconfigured').length,
      policyLocked: profiles.filter((p) => p.policyPaused).length,
      expiringTokens: profiles.filter(
        (p) =>
          p.tokenAlertLevel === 'expired' ||
          p.tokenAlertLevel === 'critical_2d' ||
          p.tokenAlertLevel === 'warn_7d'
      ).length,
      inWarmup: profiles.filter((p) => p.warmupStage === 'day_1_7' || p.warmupStage === 'day_8_14').length,
    },
  };
}

export async function upsertSocialProfile(
  db: AppDb,
  params: {
    id?: number;
    platform: SocialPlatform;
    accountLabel: string;
    handle?: string;
    languageScope: AccountLanguageScope;
    contentTypes: AccountContentType[];
    allowedFormats: AccountMediaFormat[];
    credentials?: Record<string, string>;
    dailyCap: number;
    minIntervalMinutes: number;
    windowStartIst?: string;
    windowEndIst?: string;
    jitterMinutes?: number;
    defaultFormat?: 'vertical' | 'landscape' | 'square';
    isEnabled?: boolean;
    tosComplianceAck?: boolean;
    tokenExpiresAt?: string | null;
    gcpProjectId?: string;
    warmupEnabled?: boolean;
    accountNiche?: string;
    watermarkLabel?: string;
    restDays?: string[];
    hashtagPack?: string[];
    ctaVariant?: string;
    brandGroupId?: number | null;
  }
): Promise<SocialAccountProfileView> {
  const policy = PLATFORM_POLICIES[params.platform];
  const safeCap = Math.max(1, Math.min(policy.dailyCapMax, Math.round(params.dailyCap)));
  const safeInterval = Math.max(policy.minIntervalFloorMinutes, Math.min(720, Math.round(params.minIntervalMinutes)));
  const safeJitter = Math.max(0, Math.min(20, Math.round(params.jitterMinutes ?? 8)));
  const contentTypesJson = JSON.stringify(params.contentTypes.length ? params.contentTypes : ['panchang', 'rashifal']);
  const allowedFormatsJson = JSON.stringify(params.allowedFormats.length ? params.allowedFormats : ['image', 'carousel']);
  const safeGcpProject = (params.gcpProjectId || 'default').trim().slice(0, 64) || 'default';
  const safeWarmup = params.warmupEnabled === false ? 0 : 1;
  const safeNiche = (params.accountNiche || '').trim().slice(0, 120);
  const safeWatermark = (params.watermarkLabel || '').trim().slice(0, 48);
  const safeRestDaysJson = JSON.stringify((params.restDays || []).map((d) => d.trim().toLowerCase()).filter(Boolean));
  const safeHashtagPackJson = JSON.stringify((params.hashtagPack || []).map((t) => t.trim()).filter(Boolean).slice(0, 15));
  const safeCtaVariant = (params.ctaVariant || '').trim().slice(0, 200);

  if (params.id) {
    const existing = await db.get<{ encrypted_credentials: string; masked_hint: string }>(
      `SELECT * FROM social_account_profiles WHERE id = ?`,
      params.id
    );
    if (!existing) throw new Error('Account profile not found.');
    let enc = existing.encrypted_credentials;
    let hint = existing.masked_hint;

    if (params.credentials && Object.values(params.credentials).some((v) => v && v.trim().length > 0)) {
      const merged: Record<string, string> = {};
      if (enc && enc !== '{}') {
        try {
          Object.assign(merged, decryptCredentialPayload(enc));
        } catch {
          // ignore stale payload
        }
      }
      for (const [k, v] of Object.entries(params.credentials)) {
        if (typeof v === 'string' && v.trim().length > 0) merged[k] = v.trim();
      }
      enc = encryptCredentialPayload(merged);
      const sample = merged.refreshToken || merged.pageAccessToken || merged.accessToken || Object.values(merged)[0] || '';
      hint = maskSecretValue(sample);
    }

    await db.run(
      `UPDATE social_account_profiles SET
         platform = ?, account_label = ?, handle = ?, language_scope = ?,
         content_types_json = ?, allowed_formats_json = ?,
         encrypted_credentials = ?, masked_hint = ?,
         daily_cap = ?, min_interval_minutes = ?,
         window_start_ist = ?, window_end_ist = ?, jitter_minutes = ?,
         default_format = ?, is_enabled = ?, tos_compliance_ack = ?,
         token_expires_at = ?, gcp_project_id = ?, warmup_enabled = ?,
         account_niche = ?, watermark_label = ?, rest_days_json = ?,
         hashtag_pack_json = ?, cta_variant = ?, brand_group_id = ?, updated_at = datetime('now')
       WHERE id = ?`,
      params.platform,
      params.accountLabel.trim(),
      (params.handle || '').trim(),
      params.languageScope,
      contentTypesJson,
      allowedFormatsJson,
      enc,
      hint,
      safeCap,
      safeInterval,
      params.windowStartIst || '06:00',
      params.windowEndIst || '20:00',
      safeJitter,
      params.defaultFormat || 'vertical',
      params.isEnabled ? 1 : 0,
      params.tosComplianceAck === false ? 0 : 1,
      params.tokenExpiresAt || null,
      safeGcpProject,
      safeWarmup,
      safeNiche,
      safeWatermark,
      safeRestDaysJson,
      safeHashtagPackJson,
      safeCtaVariant,
      params.brandGroupId === undefined ? null : params.brandGroupId,
      params.id
    );
    const updated = await db.get<RawSocialProfileRow>(`SELECT * FROM social_account_profiles WHERE id = ?`, params.id);
    return rowToProfileView(db, updated!);
  }

  let enc = '{}';
  let hint = '';
  if (params.credentials && Object.values(params.credentials).some((v) => v && v.trim().length > 0)) {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(params.credentials)) {
      if (typeof v === 'string' && v.trim().length > 0) cleaned[k] = v.trim();
    }
    enc = encryptCredentialPayload(cleaned);
    const sample = cleaned.refreshToken || cleaned.pageAccessToken || cleaned.accessToken || Object.values(cleaned)[0] || '';
    hint = maskSecretValue(sample);
  }

  const profileKey = `${params.platform}_${params.languageScope}_${crypto.randomBytes(4).toString('hex')}`;
  const info = await db.run(
    `INSERT INTO social_account_profiles (
       profile_key, platform, account_label, handle, language_scope,
       content_types_json, allowed_formats_json,
       encrypted_credentials, masked_hint,
       daily_cap, min_interval_minutes, window_start_ist, window_end_ist, jitter_minutes,
       default_format, is_enabled, tos_compliance_ack, token_expires_at,
       gcp_project_id, warmup_enabled, warmup_started_at, account_niche,
       watermark_label, rest_days_json, hashtag_pack_json, cta_variant, brand_group_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?, ?, ?, ?, ?)`,
    profileKey,
    params.platform,
    params.accountLabel.trim(),
    (params.handle || '').trim(),
    params.languageScope,
    contentTypesJson,
    allowedFormatsJson,
    enc,
    hint,
    safeCap,
    safeInterval,
    params.windowStartIst || '06:00',
    params.windowEndIst || '20:00',
    safeJitter,
    params.defaultFormat || 'vertical',
    params.isEnabled ? 1 : 0,
    params.tosComplianceAck === false ? 0 : 1,
    params.tokenExpiresAt || null,
    safeGcpProject,
    safeWarmup,
    safeNiche,
    safeWatermark,
    safeRestDaysJson,
    safeHashtagPackJson,
    safeCtaVariant,
    params.brandGroupId ?? null
  );

  await logAutomationEvent(db, {
    level: 'info',
    category: 'account_profile',
    accountId: Number(info.lastInsertRowid),
    platform: params.platform,
    message: `Created account profile: ${params.accountLabel} (${params.languageScope})`,
  });

  const created = await db.get<RawSocialProfileRow>(`SELECT * FROM social_account_profiles WHERE id = ?`, info.lastInsertRowid);
  return rowToProfileView(db, created!);
}

// ---------------- BRAND SETS (MAIN IDs: 100% ISOLATED STUDIOS) ----------------
interface RawBrandGroupRow {
  id: number;
  group_key: string;
  name: string;
  language_scope: AccountLanguageScope;
  content_types_json: string;
  sign_mode: 'top3' | 'all12' | 'triple4' | 'none';
  video_format: 'vertical' | 'landscape' | 'square';
  voice_provider: string;
  include_videos: number;
  include_carousels: number;
  include_images: number;
  is_enabled: number;
  auto_generate_enabled?: number;
  auto_post_enabled?: number;
  brand_wordmark?: string;
  handle_label?: string;
  website_label?: string;
  cta_tagline?: string;
  cta_subscribe_label?: string;
  cta_subscribe_sub?: string;
  hashtag_base?: string;
  rotation_pool?: string;
  rotation_lord_key?: string;
  avoid_same_day_repeats?: number;
  avoid_prev_day_streak?: number;
  notes: string;
  description?: string | null;
  logo_asset_id?: number | null;
  default_schedule_json?: string | Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export async function listBrandGroups(db: AppDb): Promise<BrandGroupView[]> {
  const rows = await db.all<RawBrandGroupRow>(`SELECT * FROM brand_groups ORDER BY id ASC`);
  if (rows.length === 0) return [];
  const profiles = await listSocialProfiles(db);

  const designRows = await db.all<{ brand_group_id: number; total: number; active: number }>(
    `SELECT brand_group_id,
            COUNT(*) AS total,
            SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active
     FROM brand_designs
     GROUP BY brand_group_id`
  );
  const designMap = new Map(designRows.map((d) => [d.brand_group_id, { total: Number(d.total || 0), active: Number(d.active || 0) }]));

  const hookRows = await db.all<{ brand_group_id: number; total_active: number; active_hi: number; active_en: number }>(
    `SELECT brand_group_id,
            SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS total_active,
            SUM(CASE WHEN is_active = 1 AND language = 'hi' THEN 1 ELSE 0 END) AS active_hi,
            SUM(CASE WHEN is_active = 1 AND language = 'en' THEN 1 ELSE 0 END) AS active_en
     FROM phrases
     WHERE brand_group_id IS NOT NULL AND category IN ('hook', 'reel_hook_3rashi', 'opening_hook')
     GROUP BY brand_group_id`
  );
  const hookMap = new Map(
    hookRows.map((h) => [
      h.brand_group_id,
      { total: Number(h.total_active || 0), hi: Number(h.active_hi || 0), en: Number(h.active_en || 0) },
    ])
  );

  const todayIst = getNowIstParts().dateIst;
  const queuedStats = await db.all<{ bg_id: number; queued: number; posted_today: number }>(
    `SELECT COALESCE(brand_group_id, 0) AS bg_id,
            SUM(CASE WHEN status IN ('SCHEDULED', 'UPLOADING') THEN 1 ELSE 0 END) AS queued,
            SUM(CASE WHEN status = 'PUBLISHED' AND scheduled_date_ist = ? THEN 1 ELSE 0 END) AS posted_today
     FROM social_publish_queue
     WHERE brand_group_id IS NOT NULL
     GROUP BY brand_group_id`,
    todayIst
  );
  const statsMap = new Map(queuedStats.map((s) => [s.bg_id, { queued: Number(s.queued || 0), postedToday: Number(s.posted_today || 0) }]));

  const activeRenders = await db.all<{ input_manifest: string }>(
    `SELECT input_manifest FROM render_jobs
     WHERE job_type = 'daily_auto_video' AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`
  );
  const renderCountMap = new Map<number, number>();
  for (const r of activeRenders) {
    try {
      const m = (typeof r.input_manifest === 'string' ? JSON.parse(r.input_manifest || '{}') : r.input_manifest || {}) as {
        brandGroupId?: number | null;
      };
      if (m.brandGroupId) {
        renderCountMap.set(m.brandGroupId, (renderCountMap.get(m.brandGroupId) || 0) + 1);
      }
    } catch {
      // ignore invalid manifest
    }
  }

  return rows.map((r) => {
    const accounts = profiles.filter((p) => p.brandGroupId === r.id);
    const platformSlots: Record<SocialPlatform, number> = {
      youtube: accounts.filter((a) => a.platform === 'youtube').length,
      instagram: accounts.filter((a) => a.platform === 'instagram').length,
      facebook: accounts.filter((a) => a.platform === 'facebook').length,
      twitter: accounts.filter((a) => a.platform === 'twitter').length,
    };
    const st = statsMap.get(r.id) || { queued: 0, postedToday: 0 };
    const autoGen = r.auto_generate_enabled !== undefined ? Boolean(r.auto_generate_enabled) : Boolean(r.is_enabled);
    const autoPost = r.auto_post_enabled !== undefined ? Boolean(r.auto_post_enabled) : true;
    const identity = resolveBrandIdentity({
      name: r.name,
      brandWordmark: r.brand_wordmark,
      handleLabel: r.handle_label,
      websiteLabel: r.website_label,
      ctaTagline: r.cta_tagline,
      ctaSubscribeLabel: r.cta_subscribe_label,
      ctaSubscribeSub: r.cta_subscribe_sub,
      hashtagBase: r.hashtag_base,
    });
    const designCounts = designMap.get(r.id) || { total: 0, active: 0 };
    const hookCounts = hookMap.get(r.id) || { total: 0, hi: 0, en: 0 };
    const readiness = validateBrandReadiness({
      brandName: r.name,
      activeDesignCount: designCounts.active,
      activeHookCountHi: hookCounts.hi,
      activeHookCountEn: hookCounts.en,
      languageScope: r.language_scope,
      includeVideos: Boolean(r.include_videos),
      includeCarousels: Boolean(r.include_carousels),
      includeImages: Boolean(r.include_images),
    });
    const poolRaw = (r.rotation_pool || 'all') as 'all' | 'light' | 'dark' | 'lord';
    const lordRaw = (r.rotation_lord_key || 'all') as KeptLordKey | 'all';

    return {
      id: r.id,
      groupKey: r.group_key,
      name: r.name,
      languageScope: r.language_scope,
      contentTypes: safeParseStringArray(r.content_types_json, ['panchang', 'rashifal', 'numerology', 'knowledge']) as AccountContentType[],
      signMode: r.sign_mode,
      videoFormat: r.video_format,
      voiceProvider: r.voice_provider || '',
      includeVideos: Boolean(r.include_videos),
      includeCarousels: Boolean(r.include_carousels),
      includeImages: Boolean(r.include_images),
      isEnabled: autoGen,
      autoGenerateEnabled: autoGen,
      autoPostEnabled: autoPost,
      brandWordmark: identity.brandWordmark,
      handleLabel: identity.handleLabel,
      websiteLabel: identity.websiteLabel,
      ctaTagline: identity.ctaTagline,
      ctaSubscribeLabel: identity.ctaSubscribeLabel,
      ctaSubscribeSub: identity.ctaSubscribeSub,
      hashtagBase: identity.hashtagBase,
      rotationPool: poolRaw,
      rotationLordKey: lordRaw,
      avoidSameDayRepeats: r.avoid_same_day_repeats === undefined ? true : Boolean(r.avoid_same_day_repeats),
      avoidPrevDayStreak: r.avoid_prev_day_streak === undefined ? true : Boolean(r.avoid_prev_day_streak),
      activeDesignCount: designCounts.active,
      totalDesignCount: designCounts.total,
      activeHookCount: hookCounts.total,
      activeHookCountHi: hookCounts.hi,
      activeHookCountEn: hookCounts.en,
      readinessReady: readiness.ready,
      readinessErrors: readiness.errors,
      readinessWarnings: readiness.warnings,
      queuedCount: st.queued,
      postedTodayCount: st.postedToday,
      renderingCount: renderCountMap.get(r.id) || 0,
      notes: r.notes || '',
      description: r.description || '',
      logoAssetId: r.logo_asset_id ?? null,
      defaultSchedule: (() => {
        if (!r.default_schedule_json) return {};
        try {
          return (typeof r.default_schedule_json === 'string'
            ? JSON.parse(r.default_schedule_json)
            : r.default_schedule_json) as BrandGroupView['defaultSchedule'];
        } catch {
          return {};
        }
      })(),
      accounts,
      platformSlots,
      createdAt: r.created_at ?? null,
      updatedAt: r.updated_at ?? null,
    };
  });
}

export async function upsertBrandGroup(
  db: AppDb,
  params: {
    id?: number;
    name: string;
    languageScope?: AccountLanguageScope;
    contentTypes?: AccountContentType[];
    signMode?: 'top3' | 'all12' | 'triple4' | 'none';
    videoFormat?: 'vertical' | 'landscape' | 'square';
    voiceProvider?: string;
    includeVideos?: boolean;
    includeCarousels?: boolean;
    includeImages?: boolean;
    isEnabled?: boolean;
    autoGenerateEnabled?: boolean;
    autoPostEnabled?: boolean;
    brandWordmark?: string;
    handleLabel?: string;
    websiteLabel?: string;
    ctaTagline?: string;
    ctaSubscribeLabel?: string;
    ctaSubscribeSub?: string;
    hashtagBase?: string;
    rotationPool?: 'all' | 'light' | 'dark' | 'lord';
    rotationLordKey?: KeptLordKey | 'all';
    avoidSameDayRepeats?: boolean;
    avoidPrevDayStreak?: boolean;
    starterDesignPreset?: 'none' | BrandDesignPreset;
    starterLordKey?: KeptLordKey | 'all';
    starterHookPack?: 'none' | StarterHookPack;
    notes?: string;
    description?: string;
    defaultSchedule?: {
      generationTimeIst?: string;
      windowStartIst?: string;
      windowEndIst?: string;
    };
  }
): Promise<BrandGroupView> {
  const safeName = params.name.trim().slice(0, 80);
  if (!safeName) throw new Error('Brand name is required.');
  const lang: AccountLanguageScope = params.languageScope || 'hi';
  const signMode = params.signMode || 'triple4';
  const videoFormat = params.videoFormat || 'vertical';
  const voiceProvider = (params.voiceProvider || '').trim().slice(0, 64);
  const incVid = params.includeVideos === false ? 0 : 1;
  const incCar = params.includeCarousels === false ? 0 : 1;
  const incImg = params.includeImages === false ? 0 : 1;
  const autoGen =
    params.autoGenerateEnabled !== undefined
      ? params.autoGenerateEnabled
        ? 1
        : 0
      : params.isEnabled === false
        ? 0
        : 1;
  const autoPost = params.autoPostEnabled === false ? 0 : 1;
  const notes = (params.notes || '').trim().slice(0, 300);

  const identity = resolveBrandIdentity({
    name: safeName,
    brandWordmark: params.brandWordmark,
    handleLabel: params.handleLabel,
    websiteLabel: params.websiteLabel,
    ctaTagline: params.ctaTagline,
    ctaSubscribeLabel: params.ctaSubscribeLabel,
    ctaSubscribeSub: params.ctaSubscribeSub,
    hashtagBase: params.hashtagBase,
  });

  const rotationPool = params.rotationPool || 'all';
  const rotationLordKey = params.rotationLordKey || 'all';
  const avoidSameDay = params.avoidSameDayRepeats === false ? 0 : 1;
  const avoidPrevStreak = params.avoidPrevDayStreak === false ? 0 : 1;
  const typesJson = JSON.stringify(
    params.contentTypes && params.contentTypes.length > 0 ? params.contentTypes : ['panchang', 'rashifal', 'numerology', 'knowledge']
  );

  const saved = await db.transaction(async (tx) => {
    if (params.id) {
      const existing = await tx.get<RawBrandGroupRow>(`SELECT * FROM brand_groups WHERE id = ?`, params.id);
      if (!existing) throw new Error('Brand not found.');

      const resolvedUpdateIdentity = resolveBrandIdentity({
        name: safeName,
        brandWordmark: params.brandWordmark !== undefined ? params.brandWordmark : existing.brand_wordmark,
        handleLabel: params.handleLabel !== undefined ? params.handleLabel : existing.handle_label,
        websiteLabel: params.websiteLabel !== undefined ? params.websiteLabel : existing.website_label,
        ctaTagline: params.ctaTagline !== undefined ? params.ctaTagline : existing.cta_tagline,
        ctaSubscribeLabel: params.ctaSubscribeLabel !== undefined ? params.ctaSubscribeLabel : existing.cta_subscribe_label,
        ctaSubscribeSub: params.ctaSubscribeSub !== undefined ? params.ctaSubscribeSub : existing.cta_subscribe_sub,
        hashtagBase: params.hashtagBase !== undefined ? params.hashtagBase : existing.hashtag_base,
      });

      await tx.run(
        `UPDATE brand_groups SET
           name = ?, language_scope = ?, content_types_json = ?, sign_mode = ?,
           video_format = ?, voice_provider = ?, include_videos = ?,
           include_carousels = ?, include_images = ?, is_enabled = ?,
           auto_generate_enabled = ?, auto_post_enabled = ?,
           brand_wordmark = ?, handle_label = ?, website_label = ?,
           cta_tagline = ?, cta_subscribe_label = ?, cta_subscribe_sub = ?,
           hashtag_base = ?, rotation_pool = ?, rotation_lord_key = ?,
           avoid_same_day_repeats = ?, avoid_prev_day_streak = ?,
           notes = ?, description = ?, default_schedule_json = ?, updated_at = datetime('now')
         WHERE id = ?`,
        safeName,
        lang,
        typesJson,
        signMode,
        videoFormat,
        voiceProvider,
        incVid,
        incCar,
        incImg,
        autoGen,
        autoGen,
        autoPost,
        resolvedUpdateIdentity.brandWordmark,
        resolvedUpdateIdentity.handleLabel,
        resolvedUpdateIdentity.websiteLabel,
        resolvedUpdateIdentity.ctaTagline,
        resolvedUpdateIdentity.ctaSubscribeLabel,
        resolvedUpdateIdentity.ctaSubscribeSub,
        resolvedUpdateIdentity.hashtagBase,
        params.rotationPool ?? existing.rotation_pool ?? 'all',
        params.rotationLordKey ?? existing.rotation_lord_key ?? 'all',
        params.avoidSameDayRepeats !== undefined ? (params.avoidSameDayRepeats ? 1 : 0) : (existing.avoid_same_day_repeats ?? 1),
        params.avoidPrevDayStreak !== undefined ? (params.avoidPrevDayStreak ? 1 : 0) : (existing.avoid_prev_day_streak ?? 1),
        notes,
        params.description !== undefined ? params.description.trim().slice(0, 500) : (existing.description || ''),
        params.defaultSchedule !== undefined
          ? JSON.stringify(params.defaultSchedule)
          : typeof existing.default_schedule_json === 'string'
            ? existing.default_schedule_json
            : JSON.stringify(existing.default_schedule_json || {}),
        params.id
      );

      return { id: params.id, isNew: false };
    }

    const groupKey = `brand_${crypto.randomBytes(4).toString('hex')}`;
    const info = await tx.run(
      `INSERT INTO brand_groups (
         group_key, name, language_scope, content_types_json, sign_mode,
         video_format, voice_provider, include_videos, include_carousels,
         include_images, is_enabled, auto_generate_enabled, auto_post_enabled,
         brand_wordmark, handle_label, website_label, cta_tagline,
         cta_subscribe_label, cta_subscribe_sub, hashtag_base,
         rotation_pool, rotation_lord_key, avoid_same_day_repeats, avoid_prev_day_streak,
         notes, description, default_schedule_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      groupKey,
      safeName,
      lang,
      typesJson,
      signMode,
      videoFormat,
      voiceProvider,
      incVid,
      incCar,
      incImg,
      autoGen,
      autoGen,
      autoPost,
      identity.brandWordmark,
      identity.handleLabel,
      identity.websiteLabel,
      identity.ctaTagline,
      identity.ctaSubscribeLabel,
      identity.ctaSubscribeSub,
      identity.hashtagBase,
      rotationPool,
      rotationLordKey,
      avoidSameDay,
      avoidPrevStreak,
      notes,
      (params.description || '').trim().slice(0, 500),
      JSON.stringify(params.defaultSchedule || {})
    );

    const newId = Number(info.lastInsertRowid);
    await logAutomationEvent(tx, {
      level: 'info',
      category: 'brand_group',
      message: `Created isolated Brand "${safeName}" (${identity.handleLabel}, ID ${newId}).`,
    });
    return { id: newId, isNew: true };
  });

  if (saved.isNew) {
    if (params.starterDesignPreset && params.starterDesignPreset !== 'none') {
      await importBrandDesignPack(db, saved.id, params.starterDesignPreset, params.starterLordKey);
    }
    if (params.starterHookPack && params.starterHookPack !== 'none') {
      await importStarterHooksForBrand(db, saved.id, params.starterHookPack);
    }
  }
  const allGroups = await listBrandGroups(db);
  return allGroups.find((g) => g.id === saved.id)!;
}

export async function setBrandGroupControls(
  db: AppDb,
  id: number,
  controls: { autoGenerateEnabled?: boolean; autoPostEnabled?: boolean; pauseAll?: boolean }
): Promise<BrandGroupView> {
  const existing = await db.get<{
    id: number;
    name: string;
    auto_generate_enabled: number;
    auto_post_enabled: number;
    is_enabled: number;
  }>(
    `SELECT id, name, auto_generate_enabled, auto_post_enabled, is_enabled FROM brand_groups WHERE id = ?`,
    id
  );
  if (!existing) throw new Error('Brand not found.');

  let nextGen = existing.auto_generate_enabled ?? existing.is_enabled;
  let nextPost = existing.auto_post_enabled ?? 1;

  if (typeof controls.pauseAll === 'boolean') {
    nextGen = controls.pauseAll ? 0 : 1;
    nextPost = controls.pauseAll ? 0 : 1;
  } else {
    if (typeof controls.autoGenerateEnabled === 'boolean') nextGen = controls.autoGenerateEnabled ? 1 : 0;
    if (typeof controls.autoPostEnabled === 'boolean') nextPost = controls.autoPostEnabled ? 1 : 0;
  }

  await db.run(
    `UPDATE brand_groups
     SET is_enabled = ?, auto_generate_enabled = ?, auto_post_enabled = ?, updated_at = datetime('now')
     WHERE id = ?`,
    nextGen,
    nextGen,
    nextPost,
    id
  );

  await logAutomationEvent(db, {
    level: 'info',
    category: 'brand_controls',
    message: `Updated "${existing.name}" controls — Auto-Generate: ${nextGen ? 'ON' : 'OFF'}, Auto-Post: ${nextPost ? 'ON' : 'OFF'}.`,
  });

  const allGroups = await listBrandGroups(db);
  return allGroups.find((g) => g.id === id)!;
}

export async function deleteBrandGroup(db: AppDb, id: number): Promise<{ cancelledQueueCount: number }> {
  let cancelledQueueCount = 0;
  await db.transaction(async (tx) => {
    const cancelRes = await tx.run(
      `UPDATE social_publish_queue
       SET status = 'CANCELLED', error_message = COALESCE(error_message, 'Cancelled because parent brand was deleted')
       WHERE brand_group_id = ? AND status = 'SCHEDULED'`,
      id
    );
    cancelledQueueCount = Number(cancelRes.changes || 0);
    await tx.run(`DELETE FROM brand_designs WHERE brand_group_id = ?`, id);
    await tx.run(`DELETE FROM phrase_history WHERE brand_group_id = ?`, id);
    await tx.run(`DELETE FROM prediction_history WHERE brand_group_id = ?`, id);
    await tx.run(`DELETE FROM phrases WHERE brand_group_id = ?`, id);
    await tx.run(`UPDATE social_account_profiles SET brand_group_id = NULL WHERE brand_group_id = ?`, id);
    await tx.run(`DELETE FROM brand_groups WHERE id = ?`, id);
  });
  await logAutomationEvent(db, {
    level: 'info',
    category: 'brand_group',
    message: `Deleted Brand ID ${id}, cancelled ${cancelledQueueCount} scheduled post(s), and preserved linked social profiles.`,
  });
  return { cancelledQueueCount };
}

export async function deleteSocialProfile(db: AppDb, id: number): Promise<void> {
  await db.run(`UPDATE social_publish_queue SET status = 'CANCELLED' WHERE account_id = ? AND status = 'SCHEDULED'`, id);
  await db.run(`DELETE FROM social_account_profiles WHERE id = ?`, id);
  await logAutomationEvent(db, {
    level: 'info',
    category: 'account_profile',
    accountId: id,
    message: `Deleted social account profile #${id} and cancelled pending jobs.`,
  });
}

export async function resetSocialProfileHealth(db: AppDb, id: number): Promise<void> {
  await db.run(
    `UPDATE social_account_profiles
     SET is_paused_by_health = 0, consecutive_failures = 0, last_error = NULL, updated_at = datetime('now')
     WHERE id = ?`,
    id
  );
  await logAutomationEvent(db, {
    level: 'info',
    category: 'account_health',
    accountId: id,
    message: `Manually cleared health pause & reset error counter for account #${id}.`,
  });
}

export async function clearSocialProfilePolicyLock(db: AppDb, id: number): Promise<void> {
  await db.run(
    `UPDATE social_account_profiles
     SET policy_paused = 0, is_paused_by_health = 0, consecutive_failures = 0, last_error = NULL, updated_at = datetime('now')
     WHERE id = ?`,
    id
  );
  await logAutomationEvent(db, {
    level: 'info',
    category: 'policy_review',
    accountId: id,
    message: `Admin cleared policy review lock for account #${id}.`,
  });
}

async function getProfileCredentials(db: AppDb, accountId: number): Promise<{
  profile: RawSocialProfileRow;
  creds: Record<string, string> | null;
}> {
  const profile = await db.get<RawSocialProfileRow>(`SELECT * FROM social_account_profiles WHERE id = ?`, accountId);
  if (!profile) throw new Error(`Account profile #${accountId} not found.`);
  if (!profile.encrypted_credentials || profile.encrypted_credentials === '{}') {
    return { profile, creds: null };
  }
  try {
    return { profile, creds: decryptCredentialPayload(profile.encrypted_credentials) };
  } catch {
    return { profile, creds: null };
  }
}

export async function verifySocialProfileConnection(
  db: AppDb,
  accountId: number
): Promise<ConnectionDiagnosticsResult> {
  const checkedAt = new Date().toISOString();
  const checks: DiagnosticCheckItem[] = [];
  const warnings: string[] = [];

  const persistDiag = async (diag: ConnectionDiagnosticsResult) => {
    await db.run(
      `UPDATE social_account_profiles SET last_diagnostics_json = ? WHERE id = ?`,
      JSON.stringify(diag),
      accountId
    );
    return diag;
  };

  const { profile, creds } = await getProfileCredentials(db, accountId);
  if (!creds) {
    checks.push({ name: 'Credentials', status: 'error', message: 'No API keys saved for this account yet.' });
    return persistDiag({
      ok: false,
      status: 'unconfigured',
      details: 'No API keys saved for this account yet. Click Edit to add them.',
      warnings,
      checks,
      checkedAt,
    });
  }
  checks.push({ name: 'Credentials', status: 'ok', message: 'Encrypted credentials found in vault.' });

  try {
    if (profile.platform === 'youtube') {
      if (!creds.clientId?.trim() || !creds.clientSecret?.trim() || !creds.refreshToken?.trim()) {
        throw new Error('Missing YouTube Client ID, Client Secret, or Refresh Token. Click Edit to fill in all 3 fields.');
      }
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: creds.clientId.trim(),
          client_secret: creds.clientSecret.trim(),
          refresh_token: creds.refreshToken.trim(),
          grant_type: 'refresh_token',
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string; error_description?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(tokenJson.error_description || 'Google login rejected these keys. Check Client ID, Secret, and Refresh Token.');
      }
      checks.push({ name: 'OAuth Token Refresh', status: 'ok', message: 'Google access token refreshed.' });

      const chanRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const chanJson = (await chanRes.json()) as { items?: Array<{ snippet?: { title?: string } }>; error?: { message?: string } };
      if (!chanRes.ok || !chanJson.items?.length) {
        throw new Error(chanJson.error?.message || 'Connected to Google, but could not find a YouTube channel for this login.');
      }
      const title = chanJson.items[0].snippet?.title || profile.account_label;
      checks.push({ name: 'Channel Lookup', status: 'ok', message: `Verified channel "${title}".` });

      const quota = await getYouTubeDailyQuotaStatus(db, profile.gcp_project_id || undefined);
      if (quota.remainingUploads <= 0) {
        warnings.push(`YouTube daily quota exhausted for GCP project "${quota.gcpProjectId}".`);
        checks.push({ name: 'Daily Quota', status: 'warn', message: `${quota.unitsUsed}/${quota.dailyLimit} units used today.` });
      } else {
        checks.push({ name: 'Daily Quota', status: 'ok', message: `${quota.remainingUploads} upload(s) remaining today.` });
      }

      await db.run(
        `UPDATE social_account_profiles SET handle = ?, last_verified_at = datetime('now'), last_error = NULL, consecutive_failures = 0, is_paused_by_health = 0 WHERE id = ?`,
        title,
        accountId
      );
      return persistDiag({
        ok: true,
        status: warnings.length > 0 ? 'warning' : 'connected',
        handle: title,
        details: `Connected to YouTube channel: ${title}`,
        warnings,
        checks,
        checkedAt,
      });
    }

    if (profile.platform === 'instagram') {
      const igUserId = (creds.igUserId || '').trim();
      const igToken = (creds.accessToken || creds.pageAccessToken || '').trim();
      if (!igUserId || !igToken) {
        throw new Error('Missing Instagram Account ID or Access Token. Click Edit to add both.');
      }
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}?fields=id,username&access_token=${encodeURIComponent(igToken)}`
      );
      const data = (await res.json()) as { id?: string; username?: string; error?: { message?: string } };
      if (!res.ok || !data.id) throw new Error(data.error?.message || 'Instagram rejected the Account ID or Access Token.');
      const handle = data.username ? `@${data.username}` : data.id;
      checks.push({ name: 'Graph API Identity', status: 'ok', message: `Verified Instagram Business account ${handle}.` });

      const effectiveAppUrl = process.env.APP_URL || config.appUrl || '';
      const hasHttpsAppUrl = Boolean(
        effectiveAppUrl &&
          effectiveAppUrl.startsWith('https://') &&
          !effectiveAppUrl.includes('localhost') &&
          !effectiveAppUrl.includes('127.0.0.1')
      );
      if (!hasHttpsAppUrl) {
        warnings.push('Public HTTPS APP_URL is not configured; live Instagram media publishing requires an HTTPS URL.');
        checks.push({ name: 'Public HTTPS Media URL', status: 'warn', message: `APP_URL="${effectiveAppUrl || 'unset'}" is not public HTTPS.` });
      } else {
        checks.push({ name: 'Public HTTPS Media URL', status: 'ok', message: 'Public HTTPS APP_URL detected.' });
      }

      await db.run(
        `UPDATE social_account_profiles SET handle = ?, last_verified_at = datetime('now'), last_error = NULL, consecutive_failures = 0, is_paused_by_health = 0 WHERE id = ?`,
        handle,
        accountId
      );
      return persistDiag({
        ok: true,
        status: warnings.length > 0 ? 'warning' : 'connected',
        handle,
        details: hasHttpsAppUrl
          ? `Connected to Instagram: ${handle}`
          : `Connected to Instagram: ${handle} (warning: public HTTPS APP_URL required for live posts).`,
        warnings,
        checks,
        checkedAt,
      });
    }

    if (profile.platform === 'facebook') {
      const pageId = (creds.pageId || '').trim();
      const pageToken = (creds.pageAccessToken || '').trim();
      if (!pageId || !pageToken) {
        throw new Error('Missing Facebook Page ID or Page Access Token. Click Edit to add both.');
      }
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=id,name&access_token=${encodeURIComponent(pageToken)}`
      );
      const data = (await res.json()) as { id?: string; name?: string; error?: { message?: string } };
      if (!res.ok || !data.id) throw new Error(data.error?.message || 'Facebook rejected the Page ID or Page Access Token.');
      const handle = data.name || data.id;
      checks.push({ name: 'Page Verification', status: 'ok', message: `Verified Facebook Page "${handle}".` });
      await db.run(
        `UPDATE social_account_profiles SET handle = ?, last_verified_at = datetime('now'), last_error = NULL, consecutive_failures = 0, is_paused_by_health = 0 WHERE id = ?`,
        handle,
        accountId
      );
      return persistDiag({
        ok: true,
        status: 'connected',
        handle,
        details: `Connected to Facebook Page: ${handle}`,
        warnings,
        checks,
        checkedAt,
      });
    }

    if (!creds.apiKey?.trim() || !creds.apiSecret?.trim() || !creds.accessToken?.trim() || !creds.accessTokenSecret?.trim()) {
      throw new Error('Missing one or more X (Twitter) keys. Click Edit and fill in all 4 fields.');
    }
    const url = 'https://api.twitter.com/2/users/me';
    const res = await fetch(url, {
      headers: {
        Authorization: buildOAuth1Header({
          method: 'GET',
          url,
          apiKey: creds.apiKey.trim(),
          apiSecret: creds.apiSecret.trim(),
          accessToken: creds.accessToken.trim(),
          accessTokenSecret: creds.accessTokenSecret.trim(),
        }),
      },
    });
    const data = (await res.json()) as { data?: { username?: string }; detail?: string };
    if (!res.ok || !data.data?.username) throw new Error(data.detail || 'X (Twitter) rejected these API keys.');
    const handle = `@${data.data.username}`;
    checks.push({ name: 'OAuth 1.0a Identity', status: 'ok', message: `Verified X handle ${handle}.` });
    await db.run(
      `UPDATE social_account_profiles SET handle = ?, last_verified_at = datetime('now'), last_error = NULL, consecutive_failures = 0, is_paused_by_health = 0 WHERE id = ?`,
      handle,
      accountId
    );
    return persistDiag({
      ok: true,
      status: 'connected',
      handle,
      details: `Connected to X account: ${handle}`,
      warnings,
      checks,
      checkedAt,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    checks.push({ name: 'Connection Check', status: 'error', message: msg });
    await db.run(`UPDATE social_account_profiles SET last_error = ? WHERE id = ?`, msg, accountId);
    return persistDiag({
      ok: false,
      status: 'error',
      details: msg,
      warnings,
      checks,
      checkedAt,
    });
  }
}

// ---------------- YOUTUBE QUOTA TRACKER (PER GCP PROJECT) ----------------
export interface YouTubeProjectQuotaItem {
  gcpProjectId: string;
  unitsUsed: number;
  uploadsCount: number;
  dailyLimit: number;
  remainingUploads: number;
  channelCount: number;
}

export async function getYouTubeDailyQuotaStatus(
  db: AppDb,
  gcpProjectId?: string
): Promise<{
  dateUtc: string;
  gcpProjectId: string;
  unitsUsed: number;
  uploadsCount: number;
  dailyLimit: number;
  remainingUploads: number;
  byProject: YouTubeProjectQuotaItem[];
}> {
  const dateUtc = new Date().toISOString().slice(0, 10);
  const auto = await getAutopilotConfig(db);
  const limit = Math.max(1600, auto.youtubeDailyQuotaLimit || 10000);

  const projectCounts = await db.all<{ gcp_project_id: string; cnt: number }>(
    `SELECT COALESCE(NULLIF(gcp_project_id, ''), 'default') AS gcp_project_id, COUNT(*) AS cnt
     FROM social_account_profiles
     WHERE platform = 'youtube'
     GROUP BY COALESCE(NULLIF(gcp_project_id, ''), 'default')`
  );

  const usageRows = await db.all<{ gcp_project_id: string; units: number; uploads: number }>(
    `SELECT COALESCE(NULLIF(gcp_project_id, ''), 'default') AS gcp_project_id,
            COALESCE(SUM(units_used), 0) AS units,
            COALESCE(SUM(uploads_count), 0) AS uploads
     FROM youtube_quota_usage
     WHERE date_utc = ?
     GROUP BY COALESCE(NULLIF(gcp_project_id, ''), 'default')`,
    dateUtc
  );

  const projectSet = new Set<string>(['default']);
  const countMap = new Map<string, number>();
  const usageMap = new Map<string, { units: number; uploads: number }>();

  for (const r of projectCounts) {
    projectSet.add(r.gcp_project_id);
    countMap.set(r.gcp_project_id, Number(r.cnt || 0));
  }
  for (const r of usageRows) {
    projectSet.add(r.gcp_project_id);
    usageMap.set(r.gcp_project_id, { units: Number(r.units || 0), uploads: Number(r.uploads || 0) });
  }
  if (gcpProjectId) projectSet.add(gcpProjectId);

  const byProject: YouTubeProjectQuotaItem[] = Array.from(projectSet)
    .sort()
    .map((proj) => {
      const u = usageMap.get(proj) || { units: 0, uploads: 0 };
      return {
        gcpProjectId: proj,
        unitsUsed: u.units,
        uploadsCount: u.uploads,
        dailyLimit: limit,
        remainingUploads: Math.max(0, Math.floor((limit - u.units) / 1600)),
        channelCount: countMap.get(proj) || 0,
      };
    });

  const targetProj = (gcpProjectId || 'default').trim() || 'default';
  const target = byProject.find((p) => p.gcpProjectId === targetProj) || {
    gcpProjectId: targetProj,
    unitsUsed: 0,
    uploadsCount: 0,
    dailyLimit: limit,
    remainingUploads: Math.floor(limit / 1600),
    channelCount: 0,
  };

  return {
    dateUtc,
    gcpProjectId: target.gcpProjectId,
    unitsUsed: target.unitsUsed,
    uploadsCount: target.uploadsCount,
    dailyLimit: limit,
    remainingUploads: target.remainingUploads,
    byProject,
  };
}

async function recordYouTubeQuotaUpload(db: AppDb, accountId: number, gcpProjectId = 'default'): Promise<void> {
  const dateUtc = new Date().toISOString().slice(0, 10);
  const safeProj = (gcpProjectId || 'default').trim() || 'default';
  await db.run(
    `INSERT INTO youtube_quota_usage (date_utc, account_id, gcp_project_id, units_used, uploads_count)
     VALUES (?, ?, ?, 1600, 1)
     ON CONFLICT(date_utc, account_id) DO UPDATE SET
       gcp_project_id = excluded.gcp_project_id,
       units_used = youtube_quota_usage.units_used + 1600,
       uploads_count = youtube_quota_usage.uploads_count + 1`,
    dateUtc,
    accountId,
    safeProj
  );
}

// ---------------- OFFICIAL MULTI-MEDIA API PUBLISHERS ----------------
function buildPublicAssetUrl(deckKey: string, slideIndex: number): string {
  const relKey = `${deckKey}/${slideIndex}`;
  const exp = Math.floor(Date.now() / 1000) + 1800;
  const sig = signPublicAssetToken(relKey, exp);
  return `${config.appUrl}/api/v1/public-media/carousel/${encodeURIComponent(deckKey)}/${slideIndex}?exp=${exp}&sig=${sig}`;
}

export async function publishMediaToAccount(
  db: AppDb,
  params: {
    accountId: number;
    jobId: string;
    mediaType: AccountMediaFormat;
    title: string;
    caption: string;
    hashtags: string;
    mediaPaths: string[];
    format: string;
    deckKey?: string;
  }
): Promise<{ remotePostId: string; remoteUrl: string }> {
  const { profile, creds } = await getProfileCredentials(db, params.accountId);
  if (!creds) throw new Error(`Credentials missing for account ${profile.account_label}.`);

  const formatted = formatCompliantPostCopy({
    platform: profile.platform,
    caption: params.caption,
    hashtags: params.hashtags,
  });

  if (!params.mediaPaths.length || !params.mediaPaths[0] || !fs.existsSync(params.mediaPaths[0])) {
    throw new Error(`Media file missing for job ${params.jobId} (${params.mediaType}).`);
  }

  const captureMetaUsage = async (res: Response) => {
    const parsed = parseMetaRateLimitHeaders(res.headers);
    if (parsed.maxUsagePct > 0) {
      await db.run(
        `UPDATE social_account_profiles SET rate_limit_usage_pct = ?, updated_at = datetime('now') WHERE id = ?`,
        parsed.maxUsagePct,
        params.accountId
      );
    }
  };

  if (profile.platform === 'instagram') {
    const appUrl = config.appUrl;
    if (!appUrl || !appUrl.startsWith('https://') || appUrl.includes('localhost') || appUrl.includes('127.0.0.1')) {
      throw new Error('Instagram Graph API requires a public HTTPS APP_URL so Meta servers can pull media.');
    }
    const igId = creds.igUserId || '';
    const token = creds.accessToken || creds.pageAccessToken || '';

    if (params.mediaType === 'video') {
      const exp = Math.floor(Date.now() / 1000) + 1800;
      const sig = signPublicMediaToken(params.jobId, exp);
      const videoUrl = `${appUrl}/api/v1/public-media/${encodeURIComponent(params.jobId)}?exp=${exp}&sig=${sig}`;
      const createRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          media_type: 'REELS',
          video_url: videoUrl,
          caption: formatted.text,
          share_to_feed: 'true',
          access_token: token,
        }),
      });
      const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
      if (!createRes.ok || !createJson.id) throw new Error(createJson.error?.message || 'IG Reels container failed.');
      await pollIgContainerReady(createJson.id, token);
      const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ creation_id: createJson.id, access_token: token }),
      });
      const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
      await captureMetaUsage(pubRes);
      if (!pubRes.ok || !pubJson.id) throw new Error(pubJson.error?.message || 'IG Reels publish failed.');
      return { remotePostId: pubJson.id, remoteUrl: `https://www.instagram.com/reel/${pubJson.id}/` };
    }

    if (params.mediaType === 'image') {
      const imageUrl = buildPublicAssetUrl(params.deckKey || params.jobId, 1);
      const createRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ image_url: imageUrl, caption: formatted.text, access_token: token }),
      });
      const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
      if (!createRes.ok || !createJson.id) throw new Error(createJson.error?.message || 'IG Image container failed.');
      await pollIgContainerReady(createJson.id, token);
      const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ creation_id: createJson.id, access_token: token }),
      });
      const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
      await captureMetaUsage(pubRes);
      if (!pubRes.ok || !pubJson.id) throw new Error(pubJson.error?.message || 'IG Image publish failed.');
      return { remotePostId: pubJson.id, remoteUrl: `https://www.instagram.com/p/${pubJson.id}/` };
    }

    // IG Carousel (2–10 PNG slides)
    const slideCount = Math.min(10, params.mediaPaths.length);
    const childIds: string[] = [];
    for (let i = 1; i <= slideCount; i++) {
      const imageUrl = buildPublicAssetUrl(params.deckKey || params.jobId, i);
      const childRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ image_url: imageUrl, is_carousel_item: 'true', access_token: token }),
      });
      const childJson = (await childRes.json()) as { id?: string; error?: { message?: string } };
      if (!childRes.ok || !childJson.id) throw new Error(childJson.error?.message || `IG carousel slide ${i} failed.`);
      childIds.push(childJson.id);
    }
    const parentRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        caption: formatted.text,
        access_token: token,
      }),
    });
    const parentJson = (await parentRes.json()) as { id?: string; error?: { message?: string } };
    if (!parentRes.ok || !parentJson.id) throw new Error(parentJson.error?.message || 'IG carousel container failed.');
    await pollIgContainerReady(parentJson.id, token);
    const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ creation_id: parentJson.id, access_token: token }),
    });
    const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
    await captureMetaUsage(pubRes);
    if (!pubRes.ok || !pubJson.id) throw new Error(pubJson.error?.message || 'IG carousel publish failed.');
    return { remotePostId: pubJson.id, remoteUrl: `https://www.instagram.com/p/${pubJson.id}/` };
  }

  if (profile.platform === 'facebook') {
    const pageId = creds.pageId || '';
    const token = creds.pageAccessToken || '';

    if (params.mediaType === 'video') {
      const videoBlob = await fs.openAsBlob(params.mediaPaths[0], { type: 'video/mp4' });
      const fd = new FormData();
      fd.append('access_token', token);
      fd.append('title', params.title.slice(0, 120));
      fd.append('description', formatted.text);
      fd.append('source', videoBlob, `${params.jobId}.mp4`);
      const res = await fetch(`https://graph-video.facebook.com/v21.0/${encodeURIComponent(pageId)}/videos`, { method: 'POST', body: fd });
      const json = (await res.json()) as { id?: string; error?: { message?: string } };
      await captureMetaUsage(res);
      if (!res.ok || !json.id) throw new Error(json.error?.message || 'FB Page video upload failed.');
      return { remotePostId: json.id, remoteUrl: `https://www.facebook.com/${pageId}/videos/${json.id}` };
    }

    if (params.mediaType === 'image') {
      const imageBlob = await fs.openAsBlob(params.mediaPaths[0], { type: 'image/png' });
      const fd = new FormData();
      fd.append('access_token', token);
      fd.append('caption', formatted.text);
      fd.append('source', imageBlob, `${params.jobId}.png`);
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`, { method: 'POST', body: fd });
      const json = (await res.json()) as { id?: string; post_id?: string; error?: { message?: string } };
      await captureMetaUsage(res);
      if (!res.ok || !json.id) throw new Error(json.error?.message || 'FB Page photo upload failed.');
      return { remotePostId: json.post_id || json.id, remoteUrl: `https://www.facebook.com/${json.post_id || json.id}` };
    }

    // FB Multi-photo post (unpublished photos -> attached_media feed post)
    const attachedIds: string[] = [];
    for (const filePath of params.mediaPaths.slice(0, 10)) {
      const imageBlob = await fs.openAsBlob(filePath, { type: 'image/png' });
      const fd = new FormData();
      fd.append('access_token', token);
      fd.append('published', 'false');
      fd.append('source', imageBlob, 'slide.png');
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`, { method: 'POST', body: fd });
      const json = (await res.json()) as { id?: string; error?: { message?: string } };
      if (!res.ok || !json.id) throw new Error(json.error?.message || 'FB unpublished photo upload failed.');
      attachedIds.push(json.id);
    }
    const body = new URLSearchParams({ access_token: token, message: formatted.text });
    attachedIds.forEach((id, idx) => body.append(`attached_media[${idx}]`, JSON.stringify({ media_fbid: id })));
    const feedRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const feedJson = (await feedRes.json()) as { id?: string; error?: { message?: string } };
    await captureMetaUsage(feedRes);
    if (!feedRes.ok || !feedJson.id) throw new Error(feedJson.error?.message || 'FB multi-photo feed post failed.');
    return { remotePostId: feedJson.id, remoteUrl: `https://www.facebook.com/${feedJson.id}` };
  }

  if (profile.platform === 'youtube') {
    if (params.mediaType !== 'video') {
      throw new Error('YouTube Data API v3 supports video uploads only (not carousels/images).');
    }
    const projId = profile.gcp_project_id || 'default';
    const quota = await getYouTubeDailyQuotaStatus(db, projId);
    if (quota.remainingUploads < 1) {
      throw new Error(`YouTube daily project quota reached for "${projId}" (${quota.unitsUsed}/${quota.dailyLimit} units).`);
    }
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: creds.clientId || '',
        client_secret: creds.clientSecret || '',
        refresh_token: creds.refreshToken || '',
        grant_type: 'refresh_token',
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string; error_description?: string };
    if (!tokenRes.ok || !tokenJson.access_token) throw new Error(tokenJson.error_description || 'YouTube OAuth refresh failed.');
    const mp4Path = params.mediaPaths[0];
    const mp4Size = fs.statSync(mp4Path).size;
    const ytTitle = (params.format === 'vertical' && !params.title.includes('#Shorts') ? `${params.title} #Shorts` : params.title).slice(0, 100);
    const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(mp4Size),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify({
        snippet: {
          title: ytTitle,
          description: formatted.text,
          tags: formatted.hashtagsUsed.map((t) => t.replace(/^#/, '')),
          categoryId: '22',
        },
        status: {
          privacyStatus: creds.privacyStatus === 'unlisted' || creds.privacyStatus === 'private' ? creds.privacyStatus : 'public',
          selfDeclaredMadeForKids: false,
        },
      }),
    });
    const uploadUrl = initRes.headers.get('location');
    if (!initRes.ok || !uploadUrl) throw new Error('YouTube resumable upload initialization failed.');
    const streamBody = Readable.toWeb(fs.createReadStream(mp4Path)) as unknown as BodyInit;
    const upRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(mp4Size) },
      body: streamBody,
      // Required by Node.js undici when sending a ReadableStream body
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
    const upJson = (await upRes.json()) as { id?: string; error?: { message?: string } };
    if (!upRes.ok || !upJson.id) throw new Error(upJson.error?.message || 'YouTube MP4 upload failed.');
    await recordYouTubeQuotaUpload(db, params.accountId, profile.gcp_project_id || 'default');
    return {
      remotePostId: upJson.id,
      remoteUrl: params.format === 'vertical' ? `https://www.youtube.com/shorts/${upJson.id}` : `https://www.youtube.com/watch?v=${upJson.id}`,
    };
  }

  // X / Twitter (supports 1 MP4 OR up to 4 PNG images per tweet)
  const uploadUrl = 'https://upload.twitter.com/1.1/media/upload.json';
  const mediaIds: string[] = [];

  if (params.mediaType === 'video') {
    const mp4Path = params.mediaPaths[0];
    const totalBytes = fs.statSync(mp4Path).size;
    const initParams = { command: 'INIT', total_bytes: String(totalBytes), media_type: 'video/mp4', media_category: 'tweet_video' };
    const initRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: buildOAuth1Header({
          method: 'POST',
          url: uploadUrl,
          apiKey: creds.apiKey || '',
          apiSecret: creds.apiSecret || '',
          accessToken: creds.accessToken || '',
          accessTokenSecret: creds.accessTokenSecret || '',
          extraParams: initParams,
        }),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(initParams),
    });
    const initJson = (await initRes.json()) as { media_id_string?: string };
    if (!initRes.ok || !initJson.media_id_string) throw new Error('X video INIT failed.');
    const mediaId = initJson.media_id_string;
    const chunkSize = 2 * 1024 * 1024;
    const fileFd = fs.openSync(mp4Path, 'r');
    try {
      const chunkBuf = Buffer.allocUnsafe(chunkSize);
      let seg = 0;
      for (let off = 0; off < totalBytes; off += chunkSize) {
        const readLen = Math.min(chunkSize, totalBytes - off);
        const bytesRead = fs.readSync(fileFd, chunkBuf, 0, readLen, off);
        const slice = Uint8Array.prototype.slice.call(chunkBuf, 0, bytesRead) as Uint8Array<ArrayBuffer>;
        const fd = new FormData();
        fd.append('command', 'APPEND');
        fd.append('media_id', mediaId);
        fd.append('segment_index', String(seg++));
        fd.append('media', new Blob([slice], { type: 'video/mp4' }), 'video.mp4');
        const appRes = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            Authorization: buildOAuth1Header({
              method: 'POST',
              url: uploadUrl,
              apiKey: creds.apiKey || '',
              apiSecret: creds.apiSecret || '',
              accessToken: creds.accessToken || '',
              accessTokenSecret: creds.accessTokenSecret || '',
            }),
          },
          body: fd,
        });
        if (!appRes.ok) throw new Error(`X video APPEND failed (${appRes.status}).`);
      }
    } finally {
      fs.closeSync(fileFd);
    }
    const finParams = { command: 'FINALIZE', media_id: mediaId };
    const finRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: buildOAuth1Header({
          method: 'POST',
          url: uploadUrl,
          apiKey: creds.apiKey || '',
          apiSecret: creds.apiSecret || '',
          accessToken: creds.accessToken || '',
          accessTokenSecret: creds.accessTokenSecret || '',
          extraParams: finParams,
        }),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(finParams),
    });
    const finJson = (await finRes.json().catch(() => ({}))) as {
      processing_info?: { state?: string; check_after_secs?: number; error?: { message?: string } };
    };
    if (!finRes.ok) {
      throw new Error(`X video FINALIZE failed (${finRes.status}).`);
    }
    // Poll X transcoding STATUS before posting the tweet so larger MP4s do not fail mid-processing
    let procInfo = finJson.processing_info;
    let pollCount = 0;
    while (procInfo && (procInfo.state === 'pending' || procInfo.state === 'in_progress')) {
      if (++pollCount > 20) {
        throw new Error('X video processing timed out after 20 status checks.');
      }
      const waitSec = Math.max(2, Math.min(15, procInfo.check_after_secs || 3));
      await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
      const statusParams = { command: 'STATUS', media_id: mediaId };
      const statusUrl = `${uploadUrl}?${new URLSearchParams(statusParams).toString()}`;
      const statusRes = await fetch(statusUrl, {
        method: 'GET',
        headers: {
          Authorization: buildOAuth1Header({
            method: 'GET',
            url: uploadUrl,
            apiKey: creds.apiKey || '',
            apiSecret: creds.apiSecret || '',
            accessToken: creds.accessToken || '',
            accessTokenSecret: creds.accessTokenSecret || '',
            extraParams: statusParams,
          }),
        },
      });
      const statusJson = (await statusRes.json().catch(() => ({}))) as {
        processing_info?: { state?: string; check_after_secs?: number; error?: { message?: string } };
      };
      if (!statusRes.ok) {
        throw new Error(`X video STATUS check failed (${statusRes.status}).`);
      }
      procInfo = statusJson.processing_info;
      if (procInfo?.state === 'failed') {
        throw new Error(procInfo.error?.message || 'X video transcoding failed.');
      }
    }
    mediaIds.push(mediaId);
  } else {
    for (const imgPath of params.mediaPaths.slice(0, 4)) {
      const imageBlob = await fs.openAsBlob(imgPath, { type: 'image/png' });
      const fd = new FormData();
      fd.append('media', imageBlob, 'slide.png');
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: buildOAuth1Header({
            method: 'POST',
            url: uploadUrl,
            apiKey: creds.apiKey || '',
            apiSecret: creds.apiSecret || '',
            accessToken: creds.accessToken || '',
            accessTokenSecret: creds.accessTokenSecret || '',
          }),
        },
        body: fd,
      });
      const json = (await res.json()) as { media_id_string?: string };
      if (!res.ok || !json.media_id_string) throw new Error('X image upload failed.');
      mediaIds.push(json.media_id_string);
    }
  }

  const tweetUrl = 'https://api.twitter.com/2/tweets';
  const tweetRes = await fetch(tweetUrl, {
    method: 'POST',
    headers: {
      Authorization: buildOAuth1Header({
        method: 'POST',
        url: tweetUrl,
        apiKey: creds.apiKey || '',
        apiSecret: creds.apiSecret || '',
        accessToken: creds.accessToken || '',
        accessTokenSecret: creds.accessTokenSecret || '',
      }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: formatted.text, media: { media_ids: mediaIds } }),
  });
  const tweetJson = (await tweetRes.json()) as { data?: { id?: string }; detail?: string };
  if (!tweetRes.ok || !tweetJson.data?.id) throw new Error(tweetJson.detail || 'X v2 tweet failed.');
  return { remotePostId: tweetJson.data.id, remoteUrl: `https://x.com/i/web/status/${tweetJson.data.id}` };
}

async function pollIgContainerReady(creationId: string, token: string): Promise<void> {
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(token)}`
    );
    const json = (await res.json()) as { status_code?: string; status?: string };
    if (json.status_code === 'FINISHED') return;
    if (json.status_code === 'ERROR') throw new Error(`IG container error: ${json.status || 'ERROR'}`);
  }
  throw new Error('Instagram media processing timed out.');
}

// ---------------- SELECTIVE QUEUEING, APPROVAL & ANTI-SPAM PROCESSOR ----------------
const UNIQUE_OPENERS_HI = [
  'आज का विशेष मार्गदर्शन',
  'शुभ दिन का संदेश',
  'दैनिक ज्योतिष झलक',
  'आज आपके लिए खास',
  'सकारात्मक शुरुआत',
  'आध्यात्मिक संकेत',
];

const UNIQUE_OPENERS_EN = [
  "Today's mindful update",
  'Daily celestial note',
  'Fresh guidance for today',
  'Auspicious day briefing',
  'Positive daily insight',
  'Quick Vedic outlook',
];

function buildAccountUniquePostCopy(params: {
  account: SocialAccountProfileView;
  baseTitle: string;
  baseCaption: string;
  baseHashtags: string;
  baseHash: string;
  language: AccountLanguageScope;
  dateIst: string;
}): { title: string; caption: string; hashtags: string; contentHash: string } {
  const { account, baseTitle, baseCaption, baseHashtags, baseHash, language, dateIst } = params;
  const seed = crypto
    .createHash('sha256')
    .update(`${account.id}|${account.handle || account.accountLabel}|${dateIst}|${baseHash}`)
    .digest();
  const idx = seed[0];
  const isEn = language === 'en';
  const opener = isEn
    ? UNIQUE_OPENERS_EN[idx % UNIQUE_OPENERS_EN.length]
    : UNIQUE_OPENERS_HI[idx % UNIQUE_OPENERS_HI.length];

  const brandTag = (account.watermarkLabel || account.handle || '').trim();
  const niche = (account.accountNiche || '').trim();
  const titleSuffix = niche ? ` · ${niche}` : brandTag ? ` · ${brandTag}` : '';
  const uniqueTitle = `${baseTitle}${titleSuffix}`.slice(0, 140);

  const baseBodyWithoutDisclaimer = baseCaption.replace(FULL_DESCRIPTION_DISCLAIMER_TEXT, '').trim();
  const captionParts = [
    niche ? `${opener} (${niche}):` : `${opener}:`,
    baseBodyWithoutDisclaimer,
    account.ctaVariant?.trim()
      ? account.ctaVariant.trim()
      : brandTag
        ? isEn
          ? `Follow ${brandTag} for daily updates.`
          : `रोज़ाना अपडेट के लिए ${brandTag} से जुड़ें।`
        : '',
  ].filter(Boolean);
  const uniqueCaption = appendFullDisclaimer(captionParts.join('\n'));

  const baseTags = baseHashtags
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const accountTags = (account.hashtagPack || [])
    .map((t) => (t.startsWith('#') ? t.trim() : `#${t.trim()}`))
    .filter((t) => t.length > 1);
  const uniqueHashtags = Array.from(new Set([...baseTags, ...accountTags])).join(' ');

  const contentHash = crypto
    .createHash('sha256')
    .update(`${baseHash}|acc:${account.id}|${brandTag}|${niche}|${opener}`)
    .digest('hex')
    .slice(0, 24);

  return { title: uniqueTitle, caption: uniqueCaption, hashtags: uniqueHashtags, contentHash };
}

export async function bulkUpdateSocialProfiles(
  db: AppDb,
  params: {
    action: 'enable' | 'pause' | 'reset_health' | 'set_cap' | 'set_gap';
    platform?: SocialPlatform;
    accountIds?: number[];
    value?: number;
  }
): Promise<{ updatedCount: number; message: string }> {
  const whereClauses: string[] = [];
  const args: Array<string | number> = [];

  if (params.platform) {
    whereClauses.push('platform = ?');
    args.push(params.platform);
  }
  if (params.accountIds && params.accountIds.length > 0) {
    const cleanIds = params.accountIds.filter((n) => Number.isInteger(n) && n > 0);
    if (cleanIds.length === 0) {
      return { updatedCount: 0, message: 'No valid accounts selected.' };
    }
    whereClauses.push(`id IN (${cleanIds.map(() => '?').join(',')})`);
    args.push(...cleanIds);
  }

  const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
  let info: { changes: number };

  if (params.action === 'enable') {
    info = await db.run(`UPDATE social_account_profiles SET is_enabled = 1, updated_at = datetime('now') ${whereSql}`, ...args);
    return { updatedCount: info.changes, message: `Turned on ${info.changes} account(s).` };
  }
  if (params.action === 'pause') {
    info = await db.run(`UPDATE social_account_profiles SET is_enabled = 0, updated_at = datetime('now') ${whereSql}`, ...args);
    return { updatedCount: info.changes, message: `Paused ${info.changes} account(s).` };
  }
  if (params.action === 'reset_health') {
    info = await db.run(
      `UPDATE social_account_profiles
       SET is_paused_by_health = 0, consecutive_failures = 0, last_error = NULL, updated_at = datetime('now')
       ${whereSql}`,
      ...args
    );
    return { updatedCount: info.changes, message: `Cleared error pause for ${info.changes} account(s).` };
  }
  if (params.action === 'set_cap') {
    const cap = Math.max(1, Math.min(25, Math.round(Number(params.value || 4))));
    info = await db.run(
      `UPDATE social_account_profiles SET daily_cap = ?, updated_at = datetime('now') ${whereSql}`,
      cap,
      ...args
    );
    return { updatedCount: info.changes, message: `Set daily limit to ${cap} posts/day for ${info.changes} account(s).` };
  }
  const gap = Math.max(15, Math.min(720, Math.round(Number(params.value || 60))));
  info = await db.run(
    `UPDATE social_account_profiles SET min_interval_minutes = ?, updated_at = datetime('now') ${whereSql}`,
    gap,
    ...args
  );
  return { updatedCount: info.changes, message: `Set wait time between posts to ${gap} min for ${info.changes} account(s).` };
}

export async function queueDeckToMatchingAccounts(
  db: AppDb,
  params: {
    deckId: number;
    accountIds?: number[];
    brandGroupId?: number | null;
    dateIst?: string;
    dryRun?: boolean;
  }
): Promise<{ scheduledCount: number; skippedReasons: string[] }> {
  const deck = await db.get<{
    id: number;
    deck_key: string;
    date: string;
    media_type: 'image' | 'carousel';
    content_type: AccountContentType;
    sign_or_number: string;
    language: AccountLanguageScope;
    format: string;
    title: string;
    caption: string;
    hashtags: string;
    file_paths_json: string;
    content_hash: string;
    brand_group_id?: number | null;
    category_id?: number | null;
  }>(`SELECT * FROM image_carousels WHERE id = ?`, params.deckId);
  if (!deck) return { scheduledCount: 0, skippedReasons: ['Carousel/image deck not found.'] };

  const auto = await getAutopilotConfig(db);
  const profiles = await listSocialProfiles(db);
  const effectiveGroupId = params.brandGroupId !== undefined ? params.brandGroupId : (deck.brand_group_id ?? null);
  const matchesDeckLanguage = (profileLang: AccountLanguageScope) =>
    deck.language === 'common' || profileLang === 'common' || profileLang === deck.language;

  const skippedReasons: string[] = [];
  const targets =
    params.accountIds && params.accountIds.length > 0
      ? profiles.filter((p) => {
          if (!params.accountIds!.includes(p.id)) return false;
          if (effectiveGroupId && p.brandGroupId !== effectiveGroupId) {
            skippedReasons.push(`${p.accountLabel}: blocked by brand isolation (belongs to a different brand).`);
            return false;
          }
          if (!p.isEnabled) {
            skippedReasons.push(`${p.accountLabel}: account is disabled.`);
            return false;
          }
          if (p.isPausedByHealth) {
            skippedReasons.push(`${p.accountLabel}: account is paused by health safeguard.`);
            return false;
          }
          if (!matchesDeckLanguage(p.languageScope)) {
            skippedReasons.push(`${p.accountLabel}: language mismatch (${p.languageScope} vs ${deck.language}).`);
            return false;
          }
          return true;
        })
      : effectiveGroupId
        ? profiles.filter(
            (p) =>
              p.brandGroupId === effectiveGroupId &&
              p.isEnabled &&
              !p.isPausedByHealth &&
              matchesDeckLanguage(p.languageScope) &&
              p.allowedFormats.includes(deck.media_type)
          )
        : profiles.filter(
            (p) =>
              p.isEnabled &&
              !p.isPausedByHealth &&
              matchesDeckLanguage(p.languageScope) &&
              p.contentTypes.includes(deck.content_type) &&
              p.allowedFormats.includes(deck.media_type)
          );

  const dateIst = params.dateIst || deck.date || getNowIstParts().dateIst;
  const dryRunFlag = params.dryRun ?? auto.dryRun ? 1 : 0;
  const approval = auto.requireManualApproval ? 'pending_review' : 'approved';
  let scheduledCount = 0;

  for (const acc of targets) {
    if (acc.platform === 'youtube') {
      skippedReasons.push(`${acc.accountLabel}: YouTube supports video uploads only (skipped ${deck.media_type}).`);
      continue;
    }
    if (!acc.allowedFormats.includes(deck.media_type)) {
      skippedReasons.push(`${acc.accountLabel}: format '${deck.media_type}' disabled.`);
      continue;
    }
    const copy = buildAccountUniquePostCopy({
      account: acc,
      baseTitle: deck.title,
      baseCaption: deck.caption,
      baseHashtags: deck.hashtags,
      baseHash: deck.content_hash,
      language: deck.language,
      dateIst,
    });
    const idempotencyKey = `${acc.id}:${copy.contentHash}:${dateIst}`;
    const dup = await db.get<{ id: number }>(
      `SELECT id FROM social_publish_queue WHERE idempotency_key = ? OR (account_id = ? AND content_hash = ? AND status IN ('SCHEDULED','UPLOADING','PUBLISHED')) LIMIT 1`,
      idempotencyKey,
      acc.id,
      copy.contentHash
    );
    if (dup) {
      skippedReasons.push(`${acc.accountLabel}: duplicate content already queued or published.`);
      continue;
    }
    const dayRow = await db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM social_publish_queue WHERE account_id = ? AND scheduled_date_ist = ? AND status IN ('SCHEDULED','UPLOADING','PUBLISHED')`,
      acc.id,
      dateIst
    );
    const dayQueued = Number(dayRow?.c || 0);
    if (dayQueued >= acc.dailyCap) {
      skippedReasons.push(`${acc.accountLabel}: daily cap reached (${dayQueued}/${acc.dailyCap}).`);
      continue;
    }

    const slot = computeStaggeredIstSlot({
      dateIst,
      windowStartIst: acc.windowStartIst || auto.windowStartIst,
      windowEndIst: acc.windowEndIst || auto.windowEndIst,
      slotIndex: dayQueued,
      totalSlots: acc.dailyCap,
      minIntervalMinutes: acc.minIntervalMinutes,
      jitterMinutes: acc.jitterMinutes,
      seedKey: idempotencyKey,
    });

    const files = JSON.parse(deck.file_paths_json || '[]') as string[];
    try {
      await db.run(
        `INSERT INTO social_publish_queue (
           job_id, account_id, brand_group_id, category_id, platform, content_type, zodiac_or_number, title, caption, hashtags,
           media_path, media_type, media_paths_json, format, language_scope, content_hash,
           approval_status, dry_run, scheduled_date_ist, scheduled_for_utc, idempotency_key, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED')`,
        deck.deck_key,
        acc.id,
        effectiveGroupId ?? acc.brandGroupId ?? null,
        deck.category_id ?? null,
        acc.platform,
        deck.content_type,
        deck.sign_or_number,
        copy.title,
        copy.caption,
        copy.hashtags,
        files[0] || '',
        deck.media_type,
        deck.file_paths_json,
        deck.format,
        deck.language,
        copy.contentHash,
        approval,
        dryRunFlag,
        dateIst,
        slot.utcIso,
        idempotencyKey
      );
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        skippedReasons.push(`${acc.accountLabel}: duplicate content already queued or published.`);
        continue;
      }
      throw err;
    }
    scheduledCount++;
    await logAutomationEvent(db, {
      level: 'info',
      category: 'queue_scheduled',
      accountId: acc.id,
      platform: acc.platform,
      message: `Queued ${deck.media_type} "${copy.title}" for ${acc.accountLabel} at ${slot.istTime} IST${dryRunFlag ? ' [TEST MODE]' : ''}.`,
    });
  }

  return { scheduledCount, skippedReasons };
}

export async function queueVideoToMatchingAccounts(
  db: AppDb,
  params: {
    jobId: string;
    contentType: AccountContentType;
    signOrNumber: string;
    language: AccountLanguageScope;
    format: 'vertical' | 'landscape' | 'square';
    title: string;
    caption: string;
    hashtags: string;
    mediaPath: string;
    dateIst?: string;
    dryRun?: boolean;
    accountIds?: number[];
    brandGroupId?: number | null;
    categoryId?: number | null;
    seedVariant?: string;
  }
): Promise<{ scheduledCount: number; skippedReasons: string[] }> {
  const auto = await getAutopilotConfig(db);
  const profiles = await listSocialProfiles(db);
  const matchesVideoLanguage = (profileLang: AccountLanguageScope) =>
    params.language === 'common' || profileLang === 'common' || profileLang === params.language;

  const preSkippedReasons: string[] = [];
  const targets =
    params.accountIds && params.accountIds.length > 0
      ? profiles.filter((p) => {
          if (!params.accountIds!.includes(p.id)) return false;
          if (params.brandGroupId && p.brandGroupId !== params.brandGroupId) {
            preSkippedReasons.push(`${p.accountLabel}: blocked by brand isolation (belongs to a different brand).`);
            return false;
          }
          if (!p.isEnabled) {
            preSkippedReasons.push(`${p.accountLabel}: account is disabled.`);
            return false;
          }
          if (p.isPausedByHealth) {
            preSkippedReasons.push(`${p.accountLabel}: account is paused by health safeguard.`);
            return false;
          }
          if (!matchesVideoLanguage(p.languageScope)) {
            preSkippedReasons.push(`${p.accountLabel}: language mismatch (${p.languageScope} vs ${params.language}).`);
            return false;
          }
          return true;
        })
      : params.brandGroupId
        ? profiles.filter(
            (p) =>
              p.brandGroupId === params.brandGroupId &&
              p.isEnabled &&
              !p.isPausedByHealth &&
              matchesVideoLanguage(p.languageScope) &&
              p.allowedFormats.includes('video')
          )
        : profiles.filter(
            (p) =>
              p.isEnabled &&
              !p.isPausedByHealth &&
              matchesVideoLanguage(p.languageScope) &&
              p.contentTypes.includes(params.contentType) &&
              p.allowedFormats.includes('video')
          );

  const dateIst = params.dateIst || getNowIstParts().dateIst;
  const dryRunFlag = params.dryRun ?? auto.dryRun ? 1 : 0;
  const approval = auto.requireManualApproval ? 'pending_review' : 'approved';
  const baseHash = crypto
    .createHash('sha256')
    .update(`video:${params.seedVariant || ''}:${params.brandGroupId ?? ''}:${params.contentType}:${params.signOrNumber}:${params.language}:${dateIst}`)
    .digest('hex')
    .slice(0, 24);
  const skippedReasons: string[] = [...preSkippedReasons];
  let scheduledCount = 0;

  for (const acc of targets) {
    if (!acc.allowedFormats.includes('video')) {
      skippedReasons.push(`${acc.accountLabel}: format 'video' disabled.`);
      continue;
    }
    const copy = buildAccountUniquePostCopy({
      account: acc,
      baseTitle: params.title,
      baseCaption: params.caption,
      baseHashtags: params.hashtags,
      baseHash,
      language: params.language,
      dateIst,
    });
    const idempotencyKey = `${acc.id}:${copy.contentHash}:${dateIst}`;
    const dup = await db.get<{ id: number }>(
      `SELECT id FROM social_publish_queue
       WHERE idempotency_key = ? OR (account_id = ? AND content_hash = ? AND status IN ('SCHEDULED','UPLOADING','PUBLISHED'))
       LIMIT 1`,
      idempotencyKey,
      acc.id,
      copy.contentHash
    );
    if (dup) {
      skippedReasons.push(`${acc.accountLabel}: duplicate video already queued or published.`);
      continue;
    }
    const dayRow = await db.get<{ c: number }>(
      `SELECT COUNT(*) AS c FROM social_publish_queue
       WHERE account_id = ? AND scheduled_date_ist = ? AND status IN ('SCHEDULED','UPLOADING','PUBLISHED')`,
      acc.id,
      dateIst
    );
    const dayQueued = Number(dayRow?.c || 0);
    if (dayQueued >= acc.dailyCap) {
      skippedReasons.push(`${acc.accountLabel}: daily cap reached (${dayQueued}/${acc.dailyCap}).`);
      continue;
    }

    const slot = computeStaggeredIstSlot({
      dateIst,
      windowStartIst: acc.windowStartIst || auto.windowStartIst,
      windowEndIst: acc.windowEndIst || auto.windowEndIst,
      slotIndex: dayQueued,
      totalSlots: acc.dailyCap,
      minIntervalMinutes: acc.minIntervalMinutes,
      jitterMinutes: acc.jitterMinutes,
      seedKey: idempotencyKey,
    });

    try {
      await db.run(
        `INSERT INTO social_publish_queue (
           job_id, account_id, brand_group_id, category_id, platform, content_type, zodiac_or_number, title, caption, hashtags,
           media_path, media_type, media_paths_json, format, language_scope, content_hash,
           approval_status, dry_run, scheduled_date_ist, scheduled_for_utc, idempotency_key, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'video', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED')`,
        params.jobId,
        acc.id,
        params.brandGroupId ?? acc.brandGroupId ?? null,
        params.categoryId ?? null,
        acc.platform,
        params.contentType,
        params.signOrNumber,
        copy.title,
        copy.caption,
        copy.hashtags,
        params.mediaPath,
        JSON.stringify([params.mediaPath]),
        params.format,
        params.language,
        copy.contentHash,
        approval,
        dryRunFlag,
        dateIst,
        slot.utcIso,
        idempotencyKey
      );
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        skippedReasons.push(`${acc.accountLabel}: duplicate video already queued or published.`);
        continue;
      }
      throw err;
    }
    scheduledCount++;
    await logAutomationEvent(db, {
      level: 'info',
      category: 'queue_scheduled',
      accountId: acc.id,
      platform: acc.platform,
      message: `Queued video "${copy.title}" for ${acc.accountLabel} at ${slot.istTime} IST${dryRunFlag ? ' [TEST MODE]' : ''}.`,
    });
  }

  return { scheduledCount, skippedReasons };
}

export interface ClaimedAutopilotQueueRow {
  id: number;
  job_id: string;
  account_id: number | null;
  brand_group_id?: number | null;
  platform: SocialPlatform;
  content_type: AccountContentType | string;
  language_scope: AccountLanguageScope | string;
  media_type: AccountMediaFormat;
  media_path: string;
  media_paths_json: string | unknown[];
  title: string;
  caption: string;
  hashtags: string;
  format: string;
  dry_run: number | boolean;
  attempts: number;
  content_hash: string;
  scheduled_date_ist: string;
}

export type ClaimedJobOutcome = 'published' | 'dry_run_simulated' | 'rescheduled' | 'skipped' | 'failed' | 'released';

/**
 * Shared execution path for an already-leased multi-account publish job.
 * Used identically by in-process processAutopilotQueue and the standalone PostgreSQL worker.
 */
export async function executeClaimedAutopilotJob(
  db: AppDb,
  row: ClaimedAutopilotQueueRow,
  options: {
    workerId: string;
    forceDryRun?: boolean;
    now?: Date;
    ignoreBrandPauseForManualNow?: boolean;
    ignoreRowDryRun?: boolean;
  }
): Promise<ClaimedJobOutcome> {
  if (!row.account_id) {
    await db.run(
      `UPDATE social_publish_queue SET locked_by = NULL, locked_until = NULL WHERE id = ? AND locked_by = ?`,
      row.id,
      options.workerId
    );
    return 'released';
  }

  try {
    // Re-read live emergency stop & account state right before evaluating pipeline rules
    const liveAuto = await getAutopilotConfig(db);
    if (liveAuto.emergencyStop) {
      await db.run(
        `UPDATE social_publish_queue SET locked_by = NULL, locked_until = NULL WHERE id = ? AND locked_by = ?`,
        row.id,
        options.workerId
      );
      return 'released';
    }

    const profile = await getFreshSocialProfileById(db, row.account_id);
    if (!profile) {
      await db.run(
        `UPDATE social_publish_queue SET status = 'SKIPPED_CAP', error_message = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
        'Account profile missing.',
        row.id
      );
      return 'skipped';
    }

    // Live per-brand Auto-Post check: turning OFF stops background queued uploads WITHOUT deleting them
    // (Explicit admin "Post Now" action can bypass this pause.)
    const ownerBrandId = row.brand_group_id ?? profile.brandGroupId ?? null;
    if (ownerBrandId && !options.ignoreBrandPauseForManualNow) {
      const brandRow = await db.get<{ auto_post_enabled: number | boolean }>(
        `SELECT auto_post_enabled FROM brand_groups WHERE id = ?`,
        ownerBrandId
      );
      if (brandRow && !Boolean(brandRow.auto_post_enabled)) {
        await db.run(
          `UPDATE social_publish_queue SET locked_by = NULL, locked_until = NULL WHERE id = ? AND locked_by = ?`,
          row.id,
          options.workerId
        );
        return 'released';
      }
    }

    const files = (() => {
      if (Array.isArray(row.media_paths_json)) {
        const arr = row.media_paths_json.filter((x): x is string => typeof x === 'string' && x.length > 0);
        return arr.length > 0 ? arr : row.media_path ? [row.media_path] : [];
      }
      try {
        const arr = JSON.parse(row.media_paths_json || '[]') as string[];
        return arr.length > 0 ? arr : row.media_path ? [row.media_path] : [];
      } catch {
        return row.media_path ? [row.media_path] : [];
      }
    })();

    const isDryRun = Boolean(
      liveAuto.dryRun || options.forceDryRun || (!options.ignoreRowDryRun && row.dry_run)
    );
    const ytQuota =
      profile.platform === 'youtube' ? await getYouTubeDailyQuotaStatus(db, profile.gcpProjectId) : null;

    const engineAccount: EngineAccountProfile = {
      id: profile.id,
      platform: profile.platform,
      accountLabel: profile.accountLabel,
      handle: profile.handle,
      languageScope: profile.languageScope,
      contentTypes: profile.contentTypes,
      allowedFormats: profile.allowedFormats,
      configured: profile.configured,
      dailyCap: profile.dailyCap,
      minIntervalMinutes: profile.minIntervalMinutes,
      windowStartIst: profile.windowStartIst,
      windowEndIst: profile.windowEndIst,
      jitterMinutes: profile.jitterMinutes,
      isEnabled: profile.isEnabled,
      isPausedByHealth: profile.isPausedByHealth,
      policyPaused: profile.policyPaused,
      consecutiveFailures: profile.consecutiveFailures,
      tosComplianceAck: profile.tosComplianceAck,
      tokenExpiresAt: profile.tokenExpiresAt,
      gcpProjectId: profile.gcpProjectId,
      warmupEnabled: profile.warmupEnabled,
      warmupStartedAt: profile.warmupStartedAt,
      createdAt: profile.createdAt ?? null,
      accountNiche: profile.accountNiche,
      watermarkLabel: profile.watermarkLabel,
      restDays: profile.restDays,
      hashtagPack: profile.hashtagPack,
      ctaVariant: profile.ctaVariant,
      rateLimitUsagePct: profile.rateLimitUsagePct,
      postsLast24h: profile.postsLast24h,
      lastPublishedAt: profile.lastPublishedAt,
    };

    const liveTransport: PublishTransport = {
      mode: 'live',
      async publish(ctx) {
        const started = Date.now();
        const res = await publishMediaToAccount(db, {
          accountId: ctx.account.id,
          jobId: ctx.jobId,
          mediaType: ctx.mediaType,
          title: ctx.title,
          caption: ctx.caption,
          hashtags: ctx.hashtags,
          mediaPaths: ctx.mediaPaths,
          format: ctx.format,
          deckKey: ctx.jobId,
        });
        return {
          remotePostId: res.remotePostId,
          remoteUrl: res.remoteUrl,
          apiEndpoint:
            ctx.account.platform === 'youtube'
              ? 'https://www.googleapis.com/upload/youtube/v3/videos'
              : ctx.account.platform === 'twitter'
                ? 'https://api.twitter.com/2/tweets'
                : `https://graph.facebook.com/v21.0/${ctx.account.platform}`,
          httpMethod: 'POST',
          httpStatus: 200,
          latencyMs: Date.now() - started,
        };
      },
    };

    const outcome = await executePublishPipeline(
      db,
      {
        queueId: row.id,
        jobId: row.job_id,
        dateIst: row.scheduled_date_ist || getNowIstParts(options.now || new Date()).dateIst,
        account: engineAccount,
        mediaType: row.media_type,
        contentType: (row.content_type || 'panchang') as AccountContentType,
        language: (row.language_scope || 'hi') as AccountLanguageScope,
        format: row.format,
        title: row.title,
        caption: row.caption,
        hashtags: row.hashtags,
        mediaPaths: files,
        contentHash: row.content_hash,
        retryNumber: row.attempts,
        ytQuotaRemaining: ytQuota?.remainingUploads,
        ytQuotaSummary: ytQuota
          ? `YouTube quota reached for GCP project "${ytQuota.gcpProjectId}" (${ytQuota.unitsUsed}/${ytQuota.dailyLimit} units).`
          : undefined,
      },
      isDryRun ? createDryRunTransport() : liveTransport,
      {
        async onBeforePublishRequest() {
          if (isDryRun) return;
          // Final safety check right before external HTTP upload starts
          const checkStop = await getAutopilotConfig(db);
          if (checkStop.emergencyStop) {
            throw new PublishAbortedBeforeSendError('Emergency Stop activated before upload started.');
          }
          if (ownerBrandId && !options.ignoreBrandPauseForManualNow) {
            const bRow = await db.get<{ auto_post_enabled: number | boolean }>(
              `SELECT auto_post_enabled FROM brand_groups WHERE id = ?`,
              ownerBrandId
            );
            if (bRow && !Boolean(bRow.auto_post_enabled)) {
              throw new PublishAbortedBeforeSendError('Brand Auto-Post paused before upload started.');
            }
          }
          const marked = await db.run(
            `UPDATE social_publish_queue
             SET status = 'UPLOADING', attempts = attempts + 1
             WHERE id = ? AND status = 'SCHEDULED' AND (locked_by = ? OR locked_by IS NULL)`,
            row.id,
            options.workerId
          );
          if (marked.changes === 0) {
            throw new PublishAbortedBeforeSendError('Queue lease changed before upload started; aborted safely.');
          }
        },
        async onMetaUsagePct(accountId, pct) {
          await db.run(
            `UPDATE social_account_profiles SET rate_limit_usage_pct = ?, updated_at = datetime('now') WHERE id = ?`,
            Math.max(0, Math.min(100, Math.round(pct))),
            accountId
          );
        },
        async onSuccessState(accountId) {
          if (!isDryRun) {
            await db.run(`UPDATE social_account_profiles SET consecutive_failures = 0, last_error = NULL WHERE id = ?`, accountId);
          }
        },
        async onFailureState(accountId, failOutcome) {
          const fresh = await db.get<{ consecutive_failures: number; policy_paused: number | boolean }>(
            `SELECT consecutive_failures, policy_paused FROM social_account_profiles WHERE id = ?`,
            accountId
          );
          const newFailCount = Number(fresh?.consecutive_failures || 0) + 1;
          const alreadyPolicyPaused = Boolean(fresh?.policy_paused);
          const shouldPause = failOutcome.shouldAutoPauseAccount || failOutcome.shouldPolicyLock || newFailCount >= 3;
          await db.run(
            `UPDATE social_account_profiles SET consecutive_failures = ?, is_paused_by_health = ?, policy_paused = ?, last_error = ?, updated_at = datetime('now') WHERE id = ?`,
            newFailCount,
            shouldPause ? 1 : 0,
            failOutcome.shouldPolicyLock || alreadyPolicyPaused ? 1 : 0,
            failOutcome.errorMessage,
            accountId
          );
          if (failOutcome.shouldPolicyLock) {
            await logAutomationEvent(db, {
              level: 'error',
              category: 'policy_lock',
              accountId,
              platform: profile.platform,
              message: `POLICY LOCK activated on ${profile.accountLabel} — human review required before resuming.`,
              details: { errorClass: failOutcome.errorClass, error: failOutcome.errorMessage },
            });
          } else if (shouldPause) {
            await logAutomationEvent(db, {
              level: 'error',
              category: 'circuit_breaker',
              accountId,
              platform: profile.platform,
              message: `Auto-paused ${profile.accountLabel} after ${failOutcome.errorClass} (${newFailCount} failures).`,
              details: { lastError: failOutcome.errorMessage },
            });
          }
        },
      }
    );

    if (outcome.status === 'PUBLISHED') {
      await db.run(
        `UPDATE social_publish_queue SET status = 'PUBLISHED', dry_run = 0, remote_post_id = ?, remote_url = ?, error_message = NULL, error_class = 'NONE', correlation_id = ?, published_at = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
        outcome.remotePostId,
        outcome.remoteUrl,
        outcome.correlationId,
        new Date().toISOString(),
        row.id
      );
      await logAutomationEvent(db, {
        level: 'info',
        category: 'publish_success',
        accountId: profile.id,
        platform: profile.platform,
        message: `Published ${row.media_type} "${row.title}" to ${profile.accountLabel}.`,
        details: { remotePostId: outcome.remotePostId, remoteUrl: outcome.remoteUrl, correlationId: outcome.correlationId },
      });
      return 'published';
    }
    if (outcome.status === 'SIMULATED_OK') {
      await db.run(
        `UPDATE social_publish_queue SET status = 'PUBLISHED', dry_run = 1, remote_post_id = ?, remote_url = ?, error_message = 'DRY_RUN simulated — no external API call made.', error_class = 'NONE', correlation_id = ?, published_at = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
        outcome.remotePostId,
        outcome.remoteUrl,
        outcome.correlationId,
        new Date().toISOString(),
        row.id
      );
      await logAutomationEvent(db, {
        level: 'info',
        category: 'dry_run_publish',
        accountId: profile.id,
        platform: profile.platform,
        message: `[DRY RUN] Simulated ${row.media_type} publish "${row.title}" to ${profile.accountLabel}.`,
        details: { correlationId: outcome.correlationId },
      });
      return 'dry_run_simulated';
    }
    if (outcome.status === 'SKIPPED' && outcome.deferralRetryAfterMinutes && outcome.deferralRetryAfterMinutes > 0) {
      const nextRetryAt = new Date(Date.now() + outcome.deferralRetryAfterMinutes * 60 * 1000).toISOString();
      await db.run(
        `UPDATE social_publish_queue SET status = 'SCHEDULED', next_retry_at = ?, error_message = ?, error_class = ?, correlation_id = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
        nextRetryAt,
        outcome.errorMessage,
        outcome.errorClass,
        outcome.correlationId,
        row.id
      );
      return 'rescheduled';
    }
    if (outcome.status === 'SKIPPED' || outcome.status === 'POLICY_STOPPED') {
      await db.run(
        `UPDATE social_publish_queue SET status = 'SKIPPED_CAP', error_message = ?, error_class = ?, correlation_id = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
        outcome.errorMessage,
        outcome.errorClass,
        outcome.correlationId,
        row.id
      );
      return 'skipped';
    }
    if (outcome.status === 'RETRYING' && outcome.nextRetryAt) {
      await db.run(
        `UPDATE social_publish_queue SET status = 'SCHEDULED', next_retry_at = ?, error_message = ?, error_class = ?, correlation_id = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
        outcome.nextRetryAt,
        outcome.errorMessage,
        outcome.errorClass,
        outcome.correlationId,
        row.id
      );
      return 'rescheduled';
    }
    await db.run(
      `UPDATE social_publish_queue SET status = 'FAILED', error_message = ?, error_class = ?, correlation_id = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
      outcome.errorMessage,
      outcome.errorClass,
      outcome.correlationId,
      row.id
    );
    return 'failed';
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db.run(
      `UPDATE social_publish_queue SET locked_by = NULL, locked_until = NULL, error_message = ? WHERE id = ? AND locked_by = ?`,
      msg.slice(0, 1000),
      row.id,
      options.workerId
    );
    throw err;
  }
}

export async function processAutopilotQueue(
  db: AppDb,
  options?: { limit?: number; ignoreWindowForManualTest?: boolean }
): Promise<{
  processed: number;
  published: number;
  dryRunSimulated: number;
  skippedWindow: boolean;
  blockedEmergencyStop: boolean;
  rescheduled: number;
  failed: number;
}> {
  const auto = await getAutopilotConfig(db);
  if (auto.emergencyStop) {
    return { processed: 0, published: 0, dryRunSimulated: 0, skippedWindow: false, blockedEmergencyStop: true, rescheduled: 0, failed: 0 };
  }

  const now = new Date();
  if (!options?.ignoreWindowForManualTest && !isWithinIstWindow(now, auto.windowStartIst, auto.windowEndIst)) {
    return { processed: 0, published: 0, dryRunSimulated: 0, skippedWindow: true, blockedEmergencyStop: false, rescheduled: 0, failed: 0 };
  }

  const workerId = `worker_${process.pid}_${crypto.randomBytes(2).toString('hex')}`;
  const nowIso = now.toISOString();
  const leaseUntilIso = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  // Recover any expired leases left by interrupted workers before picking up due rows
  await recoverStaleQueueLeases(db);

  // Quick lookup for brand pause & YouTube GCP project serialization key
  const profileMap = new Map((await listSocialProfiles(db)).map((p) => [p.id, p]));
  const brandRows = await db.all<{ id: number; name: string; auto_post_enabled: number | boolean }>(
    `SELECT id, name, auto_post_enabled FROM brand_groups`
  );
  const brandAutoPostMap = new Map(brandRows.map((b) => [b.id, { name: b.name, autoPostEnabled: Boolean(b.auto_post_enabled) }]));

  const dueRows = await db.all<ClaimedAutopilotQueueRow>(
    `SELECT * FROM social_publish_queue
     WHERE status = 'SCHEDULED'
       AND account_id IS NOT NULL
       AND approval_status = 'approved'
       AND scheduled_for_utc <= ?
       AND (next_retry_at IS NULL OR next_retry_at <= ?)
       AND (locked_until IS NULL OR locked_until < ?)
     ORDER BY scheduled_for_utc ASC, id ASC LIMIT ?`,
    nowIso,
    nowIso,
    nowIso,
    options?.limit ?? 12
  );

  let published = 0;
  let dryRunSimulated = 0;
  let rescheduled = 0;
  let failed = 0;

  // Serialize jobs belonging to the same account (or same YouTube GCP project quota pool)
  // while keeping distinct accounts & platforms concurrent in their isolated lanes.
  const serialChains = new Map<string, Promise<void>>();
  const allTasks: Promise<void>[] = [];

  for (const row of dueRows) {
    if (!row.account_id) continue;
    const profile = profileMap.get(row.account_id);
    if (!profile) {
      await db.run(
        `UPDATE social_publish_queue SET status = 'SKIPPED_CAP', error_message = ?, locked_by = NULL, locked_until = NULL WHERE id = ?`,
        'Account profile missing.',
        row.id
      );
      continue;
    }

    const ownerBrandId = row.brand_group_id ?? profile.brandGroupId ?? null;
    if (ownerBrandId) {
      const brandState = brandAutoPostMap.get(ownerBrandId);
      if (brandState && !brandState.autoPostEnabled) {
        continue;
      }
    }

    const leased = await db.run(
      `UPDATE social_publish_queue SET locked_by = ?, locked_until = ? WHERE id = ? AND status = 'SCHEDULED' AND (locked_until IS NULL OR locked_until < ?)`,
      workerId,
      leaseUntilIso,
      row.id,
      nowIso
    );
    if (leased.changes === 0) continue;

    const chainKey =
      profile.platform === 'youtube'
        ? `yt_proj:${profile.gcpProjectId || 'default'}`
        : `acc:${row.account_id}`;
    const prev = serialChains.get(chainKey) || Promise.resolve();
    const next = prev
      .catch(() => undefined)
      .then(() =>
        workerPool.runInLane(row.platform, async () => {
          const outcome = await executeClaimedAutopilotJob(db, row, { workerId, now });
          if (outcome === 'published') published++;
          else if (outcome === 'dry_run_simulated') dryRunSimulated++;
          else if (outcome === 'rescheduled' || outcome === 'skipped') rescheduled++;
          else if (outcome === 'failed') failed++;
        })
      );
    serialChains.set(chainKey, next);
    allTasks.push(next);
  }

  await Promise.allSettled(allTasks);

  return {
    processed: allTasks.length,
    published,
    dryRunSimulated,
    skippedWindow: false,
    blockedEmergencyStop: false,
    rescheduled,
    failed,
  };
}

export async function publishSocialQueueItemNow(
  db: AppDb,
  queueId: number
): Promise<{
  found: boolean;
  ok: boolean;
  alreadyPublished?: boolean;
  outcome?: ClaimedJobOutcome;
  status: string;
  dryRun: boolean;
  remoteUrl: string | null;
  errorMessage: string | null;
}> {
  const row = await db.get<ClaimedAutopilotQueueRow & { status: string; remote_url: string | null }>(
    `SELECT * FROM social_publish_queue WHERE id = ?`,
    queueId
  );
  if (!row) {
    return {
      found: false,
      ok: false,
      status: 'NOT_FOUND',
      dryRun: false,
      remoteUrl: null,
      errorMessage: 'Queue post not found.',
    };
  }
  if (row.status === 'PUBLISHED') {
    return {
      found: true,
      ok: true,
      alreadyPublished: true,
      outcome: 'published',
      status: 'PUBLISHED',
      dryRun: Boolean(row.dry_run),
      remoteUrl: row.remote_url ?? null,
      errorMessage: null,
    };
  }
  if (row.status === 'UPLOADING') {
    throw new Error('This post is already uploading right now.');
  }
  if (row.status !== 'SCHEDULED') {
    throw new Error(`Cannot post immediately while status is "${row.status}".`);
  }

  const auto = await getAutopilotConfig(db);
  if (auto.emergencyStop) {
    return {
      found: true,
      ok: false,
      status: row.status,
      dryRun: Boolean(row.dry_run),
      remoteUrl: null,
      errorMessage: 'Emergency Stop is active. Turn off Emergency Stop in Settings before posting.',
    };
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const workerId = `instant_${process.pid}_${crypto.randomBytes(3).toString('hex')}`;
  const leaseUntilIso = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  await recoverStaleQueueLeases(db);

  const leased = auto.dryRun
    ? await db.run(
        `UPDATE social_publish_queue
         SET locked_by = ?, locked_until = ?, approval_status = 'approved'
         WHERE id = ? AND status = 'SCHEDULED' AND (locked_until IS NULL OR locked_until < ?)`,
        workerId,
        leaseUntilIso,
        queueId,
        nowIso
      )
    : await db.run(
        `UPDATE social_publish_queue
         SET locked_by = ?, locked_until = ?, approval_status = 'approved', dry_run = 0
         WHERE id = ? AND status = 'SCHEDULED' AND (locked_until IS NULL OR locked_until < ?)`,
        workerId,
        leaseUntilIso,
        queueId,
        nowIso
      );
  if (leased.changes === 0) {
    throw new Error('This post is currently locked by another worker. Try again in a moment.');
  }

  if (!row.account_id) {
    await db.run(
      `UPDATE social_publish_queue SET status = 'SKIPPED_CAP', error_message = ?, locked_by = NULL, locked_until = NULL WHERE id = ? AND locked_by = ?`,
      'No target social account assigned to this queued post.',
      queueId,
      workerId
    );
    return {
      found: true,
      ok: false,
      outcome: 'skipped',
      status: 'SKIPPED_CAP',
      dryRun: Boolean(auto.dryRun ? row.dry_run : false),
      remoteUrl: null,
      errorMessage: 'No target social account assigned to this queued post.',
    };
  }

  const outcome = await workerPool.runInLane(row.platform, () =>
    executeClaimedAutopilotJob(db, row, {
      workerId,
      now,
      ignoreBrandPauseForManualNow: true,
      ignoreRowDryRun: !auto.dryRun,
    })
  );

  const updated = await db.get<{
    status: string;
    dry_run: number | boolean;
    remote_url: string | null;
    error_message: string | null;
  }>(
    `SELECT status, dry_run, remote_url, error_message FROM social_publish_queue WHERE id = ?`,
    queueId
  );

  const finalStatus = updated?.status || row.status;
  return {
    found: true,
    ok: finalStatus === 'PUBLISHED',
    outcome,
    status: finalStatus,
    dryRun: Boolean(updated?.dry_run ?? row.dry_run),
    remoteUrl: updated?.remote_url ?? null,
    errorMessage: updated?.error_message ?? null,
  };
}

export async function runDailyAutopilotGeneration(
  db: AppDb,
  params?: { dateIst?: string; forceDryRun?: boolean; manualTrigger?: boolean; brandGroupId?: number }
): Promise<{ runKey: string; decksCreated: number; jobsQueued: number; videoJobsQueued?: number; brandGroupsProcessed?: number; skippedReason?: string }> {
  const auto = await getAutopilotConfig(db);
  const dateIst = params?.dateIst || getNowIstParts().dateIst;
  const runSuffix = params?.brandGroupId
    ? `group_${params.brandGroupId}_${crypto.randomBytes(2).toString('hex')}`
    : params?.manualTrigger
      ? crypto.randomBytes(2).toString('hex')
      : 'daily';
  const runKey = `autopilot_${dateIst}_${runSuffix}`;

  if (auto.emergencyStop) {
    return { runKey, decksCreated: 0, jobsQueued: 0, skippedReason: 'Emergency Stop is active.' };
  }

  const existing = await db.get<{ status: string }>(`SELECT status FROM automation_runs WHERE run_key = ?`, runKey);
  if (existing && !params?.manualTrigger && !params?.brandGroupId) {
    return { runKey, decksCreated: 0, jobsQueued: 0, skippedReason: `Already ran for ${dateIst} (${existing.status}).` };
  }

  await db.run(
    `INSERT INTO automation_runs (run_key, run_type, date_ist, status, summary_json, started_at)
     VALUES (?, 'daily_autopilot', ?, 'RUNNING', '{}', datetime('now'))
     ON CONFLICT(run_key) DO UPDATE SET
       run_type = excluded.run_type,
       date_ist = excluded.date_ist,
       status = 'RUNNING',
       summary_json = '{}',
       started_at = excluded.started_at,
       completed_at = NULL`,
    runKey,
    dateIst
  );

  try {
    let decksCreated = 0;
    let jobsQueued = 0;
    let videoJobsQueued = 0;
    let brandGroupsProcessed = 0;
    const usedTemplateIdsToday = new Set<string>();
    const prevRunRow = await db.get<{ summary_json: string }>(
      `SELECT summary_json FROM automation_runs WHERE run_type = 'daily_autopilot' AND date_ist < ? ORDER BY date_ist DESC LIMIT 1`,
      dateIst
    );
    const previousDayLastTemplateId = (() => {
      try {
        if (!prevRunRow?.summary_json) return null;
        const parsed = JSON.parse(prevRunRow.summary_json) as { lastTemplateId?: string };
        return parsed.lastTemplateId || null;
      } catch {
        return null;
      }
    })();

    const { startDailyVideoBatch } = await import('./auto_pipeline_service');
    const { DEFAULT_VIDEO_DESIGN_PREFERENCES, resolveDefaultTemplateForFormat } = await import(
      '../../shared/videoDesignSystem'
    );
    const designRow = await db.get<{ value: string }>(`SELECT value FROM app_settings WHERE key = 'videoDesign'`);
    const parsedDesign = (() => {
      try {
        return designRow ? (JSON.parse(designRow.value) as Record<string, unknown>) : {};
      } catch {
        return {};
      }
    })();
    const videoDesign = { ...DEFAULT_VIDEO_DESIGN_PREFERENCES, ...parsedDesign };
    const voiceRow = await db.get<{ value: string }>(`SELECT value FROM app_settings WHERE key = 'voice'`);
    const voiceCfg = (() => {
      try {
        return voiceRow ? (JSON.parse(voiceRow.value) as { provider?: string }) : {};
      } catch {
        return {};
      }
    })();
    const videoRow = await db.get<{ value: string }>(`SELECT value FROM app_settings WHERE key = 'video'`);
    const videoCfg = (() => {
      try {
        return videoRow ? (JSON.parse(videoRow.value) as { defaultFormat?: string }) : {};
      } catch {
        return {};
      }
    })();
    const defaultTargetFormat = (
      videoCfg.defaultFormat === 'landscape' || videoCfg.defaultFormat === 'square'
        ? videoCfg.defaultFormat
        : 'vertical'
    ) as 'vertical' | 'landscape' | 'square';

    const allGroups = await listBrandGroups(db);
    const targetGroups = params?.brandGroupId
      ? allGroups.filter((g) => g.id === params.brandGroupId)
      : allGroups.filter((g) => g.autoGenerateEnabled);

    // 1. Brand Set mode: each Brand gets its own strictly isolated Studio pool (designs + hooks + identity)
    if (targetGroups.length > 0) {
      const todayVideoManifests = await db.all<{ input_manifest: string }>(
        `SELECT input_manifest FROM render_jobs
         WHERE job_type = 'daily_auto_video' AND status != 'CANCELLED'`
      );

      for (const group of targetGroups) {
        const readiness = await getBrandReadinessSummary(db, group.id);
        if (!readiness.readiness.ready) {
          const reason = readiness.readiness.errors[0] || `Brand "${group.name}" is missing required designs or hooks.`;
          await logAutomationEvent(db, {
            level: 'warn',
            category: 'brand_studio_incomplete',
            message: reason,
            details: {
              brandGroupId: group.id,
              activeDesignCount: readiness.activeDesignCount,
              activeHookCountHi: readiness.activeHookCountHi,
              activeHookCountEn: readiness.activeHookCountEn,
            },
          });
          if (params?.brandGroupId) {
            await db.run(
              `UPDATE automation_runs SET status = 'SKIPPED', summary_json = ?, completed_at = datetime('now') WHERE run_key = ?`,
              JSON.stringify({ brandGroupId: group.id, skippedReason: reason }),
              runKey
            );
            return {
              runKey,
              decksCreated: 0,
              jobsQueued: 0,
              videoJobsQueued: 0,
              brandGroupsProcessed: 0,
              skippedReason: reason,
            };
          }
          continue;
        }

        brandGroupsProcessed++;
        const seedVariant = `brand_${group.id}`;
        const activeGroupAccounts = group.accounts.filter((a) => a.isEnabled && !a.isPausedByHealth);
        const groupAccountIds = activeGroupAccounts.map((a) => a.id);
        const langs =
          group.languageScope === 'common'
            ? (['hi', 'en'] as Array<'hi' | 'en'>)
            : ([group.languageScope] as Array<'hi' | 'en'>);

        const effectiveTypes: AccountContentType[] =
          group.contentTypes.length > 0 ? group.contentTypes : ['panchang', 'rashifal', 'numerology', 'knowledge'];
        const allowedTemplateIds = await getAllowedTemplateIdsForBrand(db, group.id);
        const brandIdentity = await getBrandIdentityForGroup(db, group.id);

        // Per-brand isolated rotation memory (never shared across Brand A / Brand B)
        const usedIdsForBrand = new Set<string>();
        const todayCarouselRows = await db.all<{ template_theme: string }>(
          `SELECT template_theme FROM image_carousels WHERE brand_group_id = ? AND date = ?`,
          group.id,
          dateIst
        );
        for (const cr of todayCarouselRows) {
          if (cr.template_theme) usedIdsForBrand.add(cr.template_theme);
        }
        for (const vr of todayVideoManifests) {
          try {
            const m = (
              typeof vr.input_manifest === 'string' ? JSON.parse(vr.input_manifest || '{}') : vr.input_manifest || {}
            ) as { brandGroupId?: number | null; date?: string; templateId?: string };
            if (m.brandGroupId === group.id && m.date === dateIst && m.templateId) {
              usedIdsForBrand.add(m.templateId);
            }
          } catch {
            // ignore malformed manifest
          }
        }

        const prevCarousel = await db.get<{ template_theme: string }>(
          `SELECT template_theme FROM image_carousels WHERE brand_group_id = ? AND date < ? ORDER BY id DESC LIMIT 1`,
          group.id,
          dateIst
        );
        let prevBrandLastTemplateId: string | null = prevCarousel?.template_theme || null;
        if (!prevBrandLastTemplateId) {
          for (let i = todayVideoManifests.length - 1; i >= 0; i--) {
            try {
              const rawM = todayVideoManifests[i].input_manifest;
              const m = (typeof rawM === 'string' ? JSON.parse(rawM || '{}') : rawM || {}) as {
                brandGroupId?: number | null;
                date?: string;
                templateId?: string;
              };
              if (m.brandGroupId === group.id && m.date && m.date < dateIst && m.templateId) {
                prevBrandLastTemplateId = m.templateId;
                break;
              }
            } catch {
              // ignore
            }
          }
        }

        const brandRotation: TemplateRotationConfig = {
          enabled: true,
          pool: group.rotationPool || 'all',
          lordKey: group.rotationLordKey || 'all',
          avoidSameDayRepeats: group.avoidSameDayRepeats,
          avoidPreviousDayStreak: group.avoidPrevDayStreak,
        };

        if (group.includeCarousels || group.includeImages) {
          const decks = await generateDailyCarouselBatch(db, {
            date: dateIst,
            languages: langs,
            templateRotation: brandRotation,
            usedTemplateIds: usedIdsForBrand,
            previousDayLastId: prevBrandLastTemplateId,
            includeCarousels: group.includeCarousels,
            includeImages: group.includeImages,
            includePanchang: effectiveTypes.includes('panchang'),
            includeRashifalDigest: effectiveTypes.includes('rashifal'),
            includeNumerologyDigest: effectiveTypes.includes('numerology'),
            includeKnowledge: effectiveTypes.includes('knowledge'),
            includeDoshUpay: effectiveTypes.includes('dosh_upay'),
            includeVastu: effectiveTypes.includes('vastu'),
            includePalmistry: effectiveTypes.includes('palmistry'),
            brandGroupId: group.id,
            categoryId: null,
            allowedTemplateIds,
            brandIdentity,
            seedVariant,
          });
          decksCreated += decks.length;

          if (groupAccountIds.length > 0) {
            for (const deck of decks) {
              const res = await queueDeckToMatchingAccounts(db, {
                deckId: deck.id,
                accountIds: groupAccountIds,
                brandGroupId: group.id,
                dateIst,
                dryRun: params?.forceDryRun ?? auto.dryRun,
              });
              jobsQueued += res.scheduledCount;
            }
          }
        }

        if (group.includeVideos) {
          const targetTemplateId = allowedTemplateIds[0] as Parameters<typeof startDailyVideoBatch>[1]['templateId'];
          const hasGroupVideoAcc = activeGroupAccounts.some((a) => a.allowedFormats.includes('video'));
          if (hasGroupVideoAcc || params?.manualTrigger) {
            for (const lang of langs) {
              const batch = await startDailyVideoBatch(db, {
                date: dateIst,
                language: lang,
                format: group.videoFormat,
                templateId: targetTemplateId,
                animationPresetId: (videoDesign.currentAnimationId || videoDesign.defaultAnimationId || 'cinematic') as
                  | 'cinematic'
                  | 'devotional'
                  | 'dynamic'
                  | 'minimal',
                voiceProvider:
                  ((group.voiceProvider || voiceCfg.provider) as
                    | 'mithi_v2_flash'
                    | 'edge_neural_swara'
                    | 'edge_neural_madhur'
                    | 'google_tts'
                    | 'piper_local'
                    | 'espeak_ng') || 'edge_neural_swara',
                includePanchang: effectiveTypes.includes('panchang'),
                includeNumerology: effectiveTypes.includes('numerology'),
                includeDoshUpay: effectiveTypes.includes('dosh_upay'),
                includeVastu: effectiveTypes.includes('vastu'),
                includePalmistry: effectiveTypes.includes('palmistry'),
                signMode: effectiveTypes.includes('rashifal') ? group.signMode : 'none',
                autoQueueSocial: false,
                autoQueueMultiAccount: groupAccountIds.length > 0,
                dryRun: params?.forceDryRun ?? auto.dryRun,
                templateRotation: brandRotation,
                usedTemplateIds: usedIdsForBrand,
                previousDayLastId: prevBrandLastTemplateId,
                brandGroupId: group.id,
                categoryId: null,
                allowedTemplateIds,
                seedVariant,
                targetAccountIds: groupAccountIds,
                manualTrigger: Boolean(params?.manualTrigger),
              });
              videoJobsQueued += batch.jobIds.length;
            }
          }
        }

        for (const tId of usedIdsForBrand) {
          usedTemplateIdsToday.add(tId);
        }
      }
    } else if (!params?.brandGroupId) {
      // 2. Fallback global batch when no Brand Sets are configured (now includes single images + numerology videos)
      if (auto.autoGenerateCarousels || auto.autoGenerateImages) {
        const decks = await generateDailyCarouselBatch(db, {
          date: dateIst,
          languages: auto.enabledLanguages.length ? auto.enabledLanguages : ['hi', 'en', 'common'],
          templateRotation: auto.templateRotation,
          usedTemplateIds: usedTemplateIdsToday,
          previousDayLastId: previousDayLastTemplateId,
          includeCarousels: auto.autoGenerateCarousels,
          includeImages: auto.autoGenerateImages,
          includePanchang: auto.enabledContentTypes.includes('panchang'),
          includeRashifalDigest: auto.enabledContentTypes.includes('rashifal'),
          includeNumerologyDigest: auto.enabledContentTypes.includes('numerology'),
          includeKnowledge: auto.enabledContentTypes.includes('knowledge'),
        });
        decksCreated = decks.length;

        for (const deck of decks) {
          const res = await queueDeckToMatchingAccounts(db, {
            deckId: deck.id,
            dateIst,
            dryRun: params?.forceDryRun ?? auto.dryRun,
          });
          jobsQueued += res.scheduledCount;
        }
      }

      if (auto.autoGenerateVideos) {
        const hasVideoProfiles = (await listSocialProfiles(db)).some(
          (p) => p.isEnabled && !p.isPausedByHealth && p.allowedFormats.includes('video')
        );
        if (hasVideoProfiles || params?.manualTrigger) {
          const videoLangs = Array.from(
            new Set(
              (auto.enabledLanguages.length ? auto.enabledLanguages : ['hi']).map((l) =>
                l === 'en' ? 'en' : 'hi'
              )
            )
          ) as Array<'hi' | 'en'>;
          const targetTemplateId = resolveDefaultTemplateForFormat(videoDesign, defaultTargetFormat);

          for (const lang of videoLangs) {
            const batch = await startDailyVideoBatch(db, {
              date: dateIst,
              language: lang,
              format: defaultTargetFormat,
              templateId: targetTemplateId,
              animationPresetId: (videoDesign.currentAnimationId || videoDesign.defaultAnimationId || 'cinematic') as
                | 'cinematic'
                | 'devotional'
                | 'dynamic'
                | 'minimal',
              voiceProvider:
                (voiceCfg.provider as
                  | 'mithi_v2_flash'
                  | 'edge_neural_swara'
                  | 'edge_neural_madhur'
                  | 'google_tts'
                  | 'piper_local'
                  | 'espeak_ng') || 'edge_neural_swara',
              includePanchang: auto.enabledContentTypes.includes('panchang'),
              includeNumerology: auto.enabledContentTypes.includes('numerology'),
              signMode: auto.enabledContentTypes.includes('rashifal') ? auto.signMode : 'none',
              autoQueueSocial: false,
              autoQueueMultiAccount: true,
              dryRun: params?.forceDryRun ?? auto.dryRun,
              templateRotation: auto.templateRotation,
              usedTemplateIds: usedTemplateIdsToday,
              previousDayLastId: previousDayLastTemplateId,
            });
            videoJobsQueued += batch.jobIds.length;
          }
        }
      }
    }

    const usedList = Array.from(usedTemplateIdsToday);
    const lastTemplateId = usedList.length > 0 ? usedList[usedList.length - 1] : null;
    const finalStatus = (params?.forceDryRun ?? auto.dryRun) ? 'DRY_RUN' : 'COMPLETED';
    await db.run(
      `UPDATE automation_runs SET status = ?, summary_json = ?, completed_at = datetime('now') WHERE run_key = ?`,
      finalStatus,
      JSON.stringify({
        brandGroupsProcessed,
        decksCreated,
        jobsQueued,
        videoJobsQueued,
        dryRun: Boolean(params?.forceDryRun ?? auto.dryRun),
        rotatedTemplatesCount: usedList.length,
        lastTemplateId,
        rotationPool: auto.templateRotation.pool,
      }),
      runKey
    );

    await logAutomationEvent(db, {
      level: 'info',
      category: 'daily_autopilot',
      message: `Daily auto-pilot ${finalStatus} for ${dateIst}: ${brandGroupsProcessed > 0 ? `${brandGroupsProcessed} Brand Set(s), ` : ''}${decksCreated} carousel/image decks created, ${jobsQueued} social slots scheduled, ${videoJobsQueued} videos queued (${usedList.length} unique templates rotated).`,
      details: {
        brandGroupsProcessed,
        rotationPool: auto.templateRotation.pool,
        lordKey: auto.templateRotation.lordKey,
        templatesUsed: usedList,
      },
    });

    return { runKey, decksCreated, jobsQueued, videoJobsQueued, brandGroupsProcessed };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db.run(
      `UPDATE automation_runs SET status = 'FAILED', summary_json = ?, completed_at = datetime('now') WHERE run_key = ?`,
      JSON.stringify({ error: msg }),
      runKey
    );
    await logAutomationEvent(db, { level: 'error', category: 'daily_autopilot', message: `Daily auto-pilot failed: ${msg}` });
    throw err;
  }
}

// Helper for Video Studio / auto-pilot to route a single Rashifal/Panchang image card too
export async function generateSingleSignImage(
  db: AppDb,
  params: { date: string; locationId?: string; signSlug: string; language: AccountLanguageScope; format?: '4:5' | '1:1' | '16:9' }
) {
  return generateCarouselOrImageDeck(db, {
    date: params.date,
    locationId: params.locationId,
    mediaType: 'image',
    contentType: 'rashifal',
    signOrNumber: params.signSlug,
    language: params.language,
    format: params.format || '4:5',
  });
}

export async function listAutomationLogs(
  db: AppDb,
  limit = 100,
  filters?: { brandGroupId?: number; accountId?: number; level?: string; category?: string }
) {
  const where: string[] = [];
  const args: unknown[] = [];
  if (filters?.brandGroupId) {
    where.push('al.brand_group_id = ?');
    args.push(filters.brandGroupId);
  }
  if (filters?.accountId) {
    where.push('al.account_id = ?');
    args.push(filters.accountId);
  }
  if (filters?.level && ['info', 'warn', 'error'].includes(filters.level)) {
    where.push('al.level = ?');
    args.push(filters.level);
  }
  if (filters?.category) {
    where.push('al.category = ?');
    args.push(filters.category);
  }
  return db.all(
    `SELECT al.*, bg.name AS brand_name, p.account_label
     FROM automation_logs al
     LEFT JOIN brand_groups bg ON bg.id = al.brand_group_id
     LEFT JOIN social_account_profiles p ON p.id = al.account_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY al.id DESC
     LIMIT ?`,
    ...args,
    limit
  );
}

export async function listAutomationRuns(db: AppDb, limit = 30, brandGroupId?: number) {
  if (brandGroupId) {
    return db.all(
      `SELECT ar.*, bg.name AS brand_name
       FROM automation_runs ar
       LEFT JOIN brand_groups bg ON bg.id = ar.brand_group_id
       WHERE ar.brand_group_id = ?
       ORDER BY ar.id DESC
       LIMIT ?`,
      brandGroupId,
      limit
    );
  }
  return db.all(
    `SELECT ar.*, bg.name AS brand_name
     FROM automation_runs ar
     LEFT JOIN brand_groups bg ON bg.id = ar.brand_group_id
     ORDER BY ar.id DESC
     LIMIT ?`,
    limit
  );
}

export async function getPublishingCalendarOverview(
  db: AppDb,
  filters?: { brandGroupId?: number; status?: string; platform?: string }
) {
  const where: string[] = [];
  const args: unknown[] = [];
  if (filters?.brandGroupId) {
    where.push('q.brand_group_id = ?');
    args.push(filters.brandGroupId);
  }
  if (filters?.status) {
    where.push('q.status = ?');
    args.push(filters.status);
  }
  if (filters?.platform) {
    where.push('q.platform = ?');
    args.push(filters.platform);
  }

  const queueItems = await db.all<{ scheduled_for_utc: string } & Record<string, unknown>>(
    `SELECT q.id, q.job_id, q.account_id, q.brand_group_id, bg.name AS brand_name,
            p.account_label, p.handle AS account_handle, p.language_scope, q.platform,
            q.media_type, q.media_type AS media_kind, q.content_type, q.title, q.status,
            q.approval_status, q.dry_run, q.scheduled_date_ist, q.scheduled_for_utc,
            q.published_at, q.remote_url, q.error_message
     FROM social_publish_queue q
     LEFT JOIN social_account_profiles p ON p.id = q.account_id
     LEFT JOIN brand_groups bg ON bg.id = q.brand_group_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY q.scheduled_for_utc DESC
     LIMIT 150`,
    ...args
  );

  return queueItems.map((item) => {
    const dt = new Date(item.scheduled_for_utc);
    const ist = getNowIstParts(dt);
    return {
      ...item,
      scheduledDateIstResolved: ist.dateIst,
      scheduledTimeIst: ist.timeIst,
    };
  });
}

// =============================================================================
// Consolidated Brand Workspace APIs (Brands Dashboard, Brand Overview, Content)
// =============================================================================
export async function getLegacyUnassignedCounts(db: AppDb) {
  const [videos, carousels, accounts, queue] = await Promise.all([
    db.get<{ c: number }>(
      `SELECT COUNT(*) AS c
       FROM render_jobs
       WHERE brand_group_id IS NULL
         AND job_type != 'diagnostic_test'
         AND COALESCE(input_manifest->>'isTestLabRender', 'false') != 'true'`
    ),
    db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM image_carousels WHERE brand_group_id IS NULL`),
    db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM social_account_profiles WHERE brand_group_id IS NULL`),
    db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM social_publish_queue WHERE brand_group_id IS NULL`),
  ]);
  return {
    videos: Number(videos?.c || 0),
    carousels: Number(carousels?.c || 0),
    accounts: Number(accounts?.c || 0),
    queue: Number(queue?.c || 0),
  };
}

function buildBrandSummary(
  group: BrandGroupView,
  stats: {
    generatedToday: number;
    upcomingScheduled: number;
    publishedTotal: number;
    publishedToday: number;
    failedCount: number;
    skippedCount: number;
    lastError: string | null;
    lastPublishedAt: string | null;
  }
): BrandSummaryItem {
  let connectedAccounts = 0;
  let warningAccounts = 0;
  let errorAccounts = 0;
  let unconfiguredAccounts = 0;

  for (const acc of group.accounts) {
    if (!acc.configured) {
      unconfiguredAccounts++;
    } else if (acc.policyPaused || acc.isPausedByHealth || acc.lastDiagnostics?.status === 'error') {
      errorAccounts++;
    } else if (acc.lastDiagnostics?.status === 'warning' || acc.healthStatus === 'warning') {
      warningAccounts++;
    } else {
      connectedAccounts++;
    }
  }

  return {
    id: group.id,
    groupKey: group.groupKey,
    name: group.name,
    description: group.description || '',
    languageScope: group.languageScope,
    contentTypes: group.contentTypes,
    signMode: group.signMode,
    videoFormat: group.videoFormat,
    includeVideos: group.includeVideos,
    includeCarousels: group.includeCarousels,
    includeImages: group.includeImages,
    autoGenerateEnabled: group.autoGenerateEnabled,
    autoPostEnabled: group.autoPostEnabled,
    logoAssetId: group.logoAssetId ?? null,
    handleLabel: group.handleLabel,
    websiteLabel: group.websiteLabel,
    totalAccounts: group.accounts.length,
    connectedAccounts,
    warningAccounts,
    errorAccounts,
    unconfiguredAccounts,
    generatedToday: stats.generatedToday,
    upcomingScheduled: stats.upcomingScheduled,
    publishedTotal: stats.publishedTotal,
    publishedToday: stats.publishedToday,
    failedCount: stats.failedCount,
    skippedCount: stats.skippedCount,
    lastError: stats.lastError,
    lastPublishedAt: stats.lastPublishedAt,
    readinessReady: group.readinessReady,
    defaultSchedule: group.defaultSchedule || {},
  };
}

export async function getBrandsSummary(db: AppDb): Promise<{
  brands: BrandSummaryItem[];
  legacyUnassignedCounts: { videos: number; carousels: number; accounts: number; queue: number };
}> {
  const [groups, legacyUnassignedCounts] = await Promise.all([
    listBrandGroups(db),
    getLegacyUnassignedCounts(db),
  ]);
  const todayIst = getNowIstParts().dateIst;

  const brands: BrandSummaryItem[] = [];
  for (const g of groups) {
    const [vidToday, carToday, qStats, lastErrRow, lastPubRow] = await Promise.all([
      db.get<{ c: number }>(
        `SELECT COUNT(*) AS c FROM render_jobs
         WHERE brand_group_id = ? AND DATE(created_at AT TIME ZONE 'Asia/Kolkata') = ?::date`,
        g.id,
        todayIst
      ),
      db.get<{ c: number }>(
        `SELECT COUNT(*) AS c FROM image_carousels WHERE brand_group_id = ? AND date = ?`,
        g.id,
        todayIst
      ),
      db.get<{
        upcoming: number | null;
        pub_total: number | null;
        pub_today: number | null;
        failed: number | null;
        skipped: number | null;
      }>(
        `SELECT
           SUM(CASE WHEN status = 'SCHEDULED' THEN 1 ELSE 0 END) AS upcoming,
           SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END) AS pub_total,
           SUM(CASE WHEN status = 'PUBLISHED' AND scheduled_date_ist = ? THEN 1 ELSE 0 END) AS pub_today,
           SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) AS failed,
           SUM(CASE WHEN status IN ('SKIPPED_CAP', 'CANCELLED') THEN 1 ELSE 0 END) AS skipped
         FROM social_publish_queue
         WHERE brand_group_id = ?`,
        todayIst,
        g.id
      ),
      db.get<{ message: string }>(
        `SELECT message FROM automation_logs
         WHERE brand_group_id = ? AND level = 'error'
         ORDER BY id DESC LIMIT 1`,
        g.id
      ),
      db.get<{ published_at: string }>(
        `SELECT published_at FROM social_publish_queue
         WHERE brand_group_id = ? AND status = 'PUBLISHED' AND published_at IS NOT NULL
         ORDER BY published_at DESC LIMIT 1`,
        g.id
      ),
    ]);

    brands.push(
      buildBrandSummary(g, {
        generatedToday: Number(vidToday?.c || 0) + Number(carToday?.c || 0),
        upcomingScheduled: Number(qStats?.upcoming || 0),
        publishedTotal: Number(qStats?.pub_total || 0),
        publishedToday: Number(qStats?.pub_today || 0),
        failedCount: Number(qStats?.failed || 0),
        skippedCount: Number(qStats?.skipped || 0),
        lastError: lastErrRow?.message || null,
        lastPublishedAt: lastPubRow?.published_at || null,
      })
    );
  }

  return { brands, legacyUnassignedCounts };
}

export async function getBrandDashboard(db: AppDb, brandId: number): Promise<BrandDashboardPayload | null> {
  const { brands, legacyUnassignedCounts } = await getBrandsSummary(db);
  const summary = brands.find((b) => b.id === brandId);
  if (!summary) return null;

  const groups = await listBrandGroups(db);
  const group = groups.find((g) => g.id === brandId);
  if (!group) return null;

  const [upcomingQueue, recentErrors, rawGenJobs] = await Promise.all([
    getPublishingCalendarOverview(db, { brandGroupId: brandId, status: 'SCHEDULED' }),
    db.all<Record<string, unknown>>(
      `SELECT id, level, category, message, account_id, created_at
       FROM automation_logs
       WHERE brand_group_id = ? AND level IN ('error', 'warn')
       ORDER BY id DESC LIMIT 15`,
      brandId
    ),
    db.all<{
      id: number;
      job_id: string;
      status: string;
      progress: number;
      format: string;
      theme: string;
      input_manifest: string;
      error_message: string | null;
      generation_reason: string | null;
      created_at: string;
    }>(
      `SELECT id, job_id, status, progress, format, theme, input_manifest, error_message, generation_reason, created_at
       FROM render_jobs
       WHERE brand_group_id = ? AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING', 'FAILED')
       ORDER BY id DESC LIMIT 12`,
      brandId
    ),
  ]);

  const generatingQueue: BrandGeneratingJob[] = rawGenJobs.map((v) => {
    let manifest: Record<string, unknown> = {};
    try {
      manifest = JSON.parse(typeof v.input_manifest === 'string' ? v.input_manifest : JSON.stringify(v.input_manifest || '{}'));
    } catch {
      manifest = {};
    }
    return {
      id: v.id,
      jobId: v.job_id,
      title: String(manifest.title || `${String(manifest.contentType || 'Video').toUpperCase()} — ${v.theme}`),
      contentType: String(manifest.contentType || 'rashifal'),
      language: String(manifest.language || 'hi'),
      format: v.format,
      status: v.status,
      progress: Number(v.progress ?? 0),
      errorMessage: v.error_message || null,
      generationReason: v.generation_reason || 'Queued video render',
      createdAt: v.created_at,
    };
  });

  const accounts: BrandAccountCard[] = group.accounts.map((acc) => ({
    id: acc.id,
    brandGroupId: acc.brandGroupId,
    platform: acc.platform,
    accountLabel: acc.accountLabel,
    handle: acc.handle,
    languageScope: acc.languageScope,
    contentTypes: acc.contentTypes,
    allowedFormats: acc.allowedFormats,
    configured: acc.configured,
    isEnabled: acc.isEnabled,
    isPausedByHealth: acc.isPausedByHealth,
    policyPaused: acc.policyPaused,
    consecutiveFailures: acc.consecutiveFailures,
    dailyCap: acc.dailyCap,
    effectiveDailyCap: acc.effectiveDailyCap,
    warmupEnabled: acc.warmupEnabled,
    warmupStage: acc.warmupStage,
    accountAgeDays: acc.accountAgeDays,
    postsLast24h: acc.postsLast24h,
    queuedCount: acc.queuedCount,
    minIntervalMinutes: acc.minIntervalMinutes,
    windowStartIst: acc.windowStartIst,
    windowEndIst: acc.windowEndIst,
    gcpProjectId: acc.gcpProjectId,
    rateLimitUsagePct: acc.rateLimitUsagePct,
    tokenDaysLeft: acc.tokenDaysLeft,
    tokenAlertLevel: acc.tokenAlertLevel,
    healthStatus: acc.healthStatus,
    lastVerifiedAt: acc.lastVerifiedAt,
    lastPublishedAt: acc.lastPublishedAt,
    lastPublishedUrl: acc.lastPublishedUrl,
    lastError: acc.lastError,
    lastDiagnostics: acc.lastDiagnostics,
    maskedHint: acc.maskedHint,
  }));

  return {
    brand: summary,
    accounts,
    upcomingQueue: upcomingQueue.slice(0, 20),
    generatingQueue,
    recentErrors,
    todayContentCount: summary.generatedToday,
    legacyUnassignedCounts,
  };
}

export async function getBrandUnifiedContent(
  db: AppDb,
  brandId: number,
  options?: { kind?: 'all' | 'video' | 'image' | 'carousel' | 'script'; limit?: number }
): Promise<{ items: BrandContentItem[] }> {
  const brand = await db.get<{ id: number; name: string }>(`SELECT id, name FROM brand_groups WHERE id = ?`, brandId);
  if (!brand) throw new Error('Brand not found.');

  const kind = options?.kind || 'all';
  const limit = Math.min(120, Math.max(10, options?.limit || 60));

  const queueRows = await db.all<{
    id: number;
    job_id: string;
    account_id: number | null;
    account_label: string | null;
    platform: string;
    status: string;
    approval_status: string;
    dry_run: number | boolean;
    scheduled_date_ist: string;
    scheduled_for_utc: string;
    published_at: string | null;
    remote_url: string | null;
    error_message: string | null;
  }>(
    `SELECT q.id, q.job_id, q.account_id, p.account_label, q.platform, q.status,
            q.approval_status, q.dry_run, q.scheduled_date_ist, q.scheduled_for_utc,
            q.published_at, q.remote_url, q.error_message
     FROM social_publish_queue q
     LEFT JOIN social_account_profiles p ON p.id = q.account_id
     WHERE q.brand_group_id = ?
     ORDER BY q.id DESC LIMIT 200`,
    brandId
  );

  const destMap = new Map<string, BrandContentDestination[]>();
  for (const q of queueRows) {
    const dt = new Date(q.scheduled_for_utc);
    const ist = getNowIstParts(dt);
    const list = destMap.get(q.job_id) || [];
    list.push({
      queueId: q.id,
      accountId: q.account_id,
      accountLabel: q.account_label || `Account #${q.account_id ?? '-'}`,
      platform: q.platform,
      status: q.status,
      approvalStatus: q.approval_status,
      dryRun: Boolean(q.dry_run),
      scheduledForUtc: q.scheduled_for_utc,
      scheduledTimeIst: ist.timeIst,
      scheduledDateIst: q.scheduled_date_ist || ist.dateIst,
      publishedAt: q.published_at,
      remoteUrl: q.remote_url,
      errorMessage: q.error_message,
    });
    destMap.set(q.job_id, list);
  }

  const items: BrandContentItem[] = [];

  const mediaExp = Math.floor(Date.now() / 1000) + 1800;

  if (kind === 'all' || kind === 'video') {
    const videos = await db.all<{
      id: number;
      job_id: string;
      status: string;
      progress: number;
      error_message: string | null;
      format: string;
      theme: string;
      input_manifest: string;
      output_path: string | null;
      generation_source: string | null;
      generation_reason: string | null;
      created_at: string;
    }>(
      `SELECT id, job_id, status, progress, error_message, format, theme, input_manifest, output_path,
              generation_source, generation_reason, created_at
       FROM render_jobs
       WHERE brand_group_id = ?
       ORDER BY id DESC LIMIT ?`,
      brandId,
      limit
    );
    for (const v of videos) {
      let manifest: Record<string, unknown> = {};
      try {
        manifest = JSON.parse(typeof v.input_manifest === 'string' ? v.input_manifest : JSON.stringify(v.input_manifest || '{}'));
      } catch {
        manifest = {};
      }
      const exists = Boolean(v.output_path && fs.existsSync(v.output_path));
      const videoPreviewUrl = exists
        ? `/public-media/${encodeURIComponent(v.job_id)}?exp=${mediaExp}&sig=${signPublicMediaToken(v.job_id, mediaExp)}`
        : null;
      items.push({
        uid: `video_${v.job_id}`,
        kind: 'video',
        id: v.id,
        jobId: v.job_id,
        deckKey: null,
        brandGroupId: brandId,
        brandName: brand.name,
        title: String(manifest.title || `${String(manifest.contentType || 'Video').toUpperCase()} — ${v.theme}`),
        contentType: String(manifest.contentType || 'rashifal'),
        language: String(manifest.language || 'hi'),
        format: v.format,
        slideCount: Number(manifest.slidesCount || 1),
        previewUrl: videoPreviewUrl,
        previewSlides: [],
        downloadUrl: exists ? `/videos/${encodeURIComponent(v.job_id)}/download` : null,
        fileExists: exists,
        status: v.status,
        progress: Number(v.progress ?? 0),
        errorMessage:
          v.error_message ||
          (!exists && v.status === 'COMPLETED' ? 'Rendered MP4 file missing on disk.' : null),
        approvalStatus: v.status,
        generationSource: v.generation_source || 'manual_studio',
        generationReason: v.generation_reason || 'Video render created in studio',
        createdAt: v.created_at,
        destinations: destMap.get(v.job_id) || [],
      });
    }
  }

  if (kind === 'all' || kind === 'image' || kind === 'carousel') {
    const mediaTypeFilter = kind === 'all' ? '' : `AND media_type = '${kind}'`;
    const decks = await db.all<{
      id: number;
      deck_key: string;
      media_type: 'image' | 'carousel';
      content_type: string;
      language: string;
      format: string;
      title: string;
      file_paths_json: string;
      approval_status: string;
      generation_source: string | null;
      generation_reason: string | null;
      created_at: string;
    }>(
      `SELECT id, deck_key, media_type, content_type, language, format, title,
              file_paths_json, approval_status, generation_source, generation_reason, created_at
       FROM image_carousels
       WHERE brand_group_id = ? ${mediaTypeFilter}
       ORDER BY id DESC LIMIT ?`,
      brandId,
      limit
    );
    for (const d of decks) {
      let paths: string[] = [];
      try {
        paths = typeof d.file_paths_json === 'string' ? JSON.parse(d.file_paths_json || '[]') : d.file_paths_json || [];
      } catch {
        paths = [];
      }
      const existingSlides: string[] = [];
      paths.forEach((p, idx) => {
        if (p && fs.existsSync(p)) {
          const slideNum = idx + 1;
          const relKey = `${d.deck_key}/${slideNum}`;
          const sig = signPublicAssetToken(relKey, mediaExp);
          existingSlides.push(`/public-media/carousel/${encodeURIComponent(d.deck_key)}/${slideNum}?exp=${mediaExp}&sig=${sig}`);
        }
      });
      const exists = existingSlides.length > 0;
      items.push({
        uid: `${d.media_type}_${d.id}`,
        kind: d.media_type,
        id: d.id,
        jobId: null,
        deckKey: d.deck_key,
        brandGroupId: brandId,
        brandName: brand.name,
        title: d.title,
        contentType: d.content_type,
        language: d.language,
        format: d.format,
        slideCount: Math.max(1, paths.length),
        previewUrl: existingSlides[0] || null,
        previewSlides: existingSlides,
        downloadUrl: exists ? `/carousels/${encodeURIComponent(d.deck_key)}/slide/1` : null,
        fileExists: exists,
        status: d.approval_status,
        progress: null,
        errorMessage: !exists ? 'Generated PNG slide file missing on disk.' : null,
        approvalStatus: d.approval_status,
        generationSource: d.generation_source || 'manual_studio',
        generationReason: d.generation_reason || `${d.media_type} created for ${d.content_type}`,
        createdAt: d.created_at,
        destinations: destMap.get(d.deck_key) || [],
      });
    }
  }

  if (kind === 'all' || kind === 'script') {
    const scripts = await db.all<{
      id: number;
      content_type: string;
      language: string;
      title: string;
      approval_status: string;
      generation_source: string | null;
      generation_reason: string | null;
      created_at: string;
    }>(
      `SELECT id, content_type, language, title, approval_status, generation_source, generation_reason, created_at
       FROM daily_content
       WHERE brand_group_id = ?
       ORDER BY id DESC LIMIT ?`,
      brandId,
      limit
    );
    for (const s of scripts) {
      items.push({
        uid: `script_${s.id}`,
        kind: 'script',
        id: s.id,
        jobId: null,
        deckKey: null,
        brandGroupId: brandId,
        brandName: brand.name,
        title: s.title,
        contentType: s.content_type,
        language: s.language,
        format: 'text',
        slideCount: 1,
        previewUrl: null,
        previewSlides: [],
        downloadUrl: null,
        fileExists: false,
        status: s.approval_status,
        progress: null,
        errorMessage: null,
        approvalStatus: s.approval_status,
        generationSource: s.generation_source || 'manual_studio',
        generationReason: s.generation_reason || 'Script generated in studio',
        createdAt: s.created_at,
        destinations: [],
      });
    }
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return { items: items.slice(0, limit) };
}

function removeVideoJobArtifacts(jobId: string, outputPath: string | null | undefined): void {
  if (outputPath) {
    const safeOut = resolveConfinedPath(config.generatedDir, outputPath);
    if (safeOut && fs.existsSync(safeOut)) {
      fs.rmSync(safeOut, { force: true });
    }
  }
  const safeTmp = resolveConfinedPath(config.temporaryDir, path.join(config.temporaryDir, jobId));
  if (safeTmp && fs.existsSync(safeTmp)) {
    fs.rmSync(safeTmp, { recursive: true, force: true });
  }
}

function removeCarouselArtifacts(deckKey: string, filePathsJson: unknown): void {
  let paths: string[] = [];
  try {
    paths = typeof filePathsJson === 'string' ? JSON.parse(filePathsJson || '[]') : Array.isArray(filePathsJson) ? (filePathsJson as string[]) : [];
  } catch {
    paths = [];
  }
  for (const p of paths) {
    if (!p) continue;
    const safeFile = resolveConfinedPath(config.carouselsDir, p);
    if (safeFile && fs.existsSync(safeFile)) {
      fs.rmSync(safeFile, { force: true });
    }
  }
  if (deckKey) {
    const safeDir = resolveConfinedPath(config.carouselsDir, path.join(config.carouselsDir, deckKey));
    if (safeDir && fs.existsSync(safeDir)) {
      fs.rmSync(safeDir, { recursive: true, force: true });
    }
  }
}

export async function deleteBrandVideoJob(
  db: AppDb,
  jobId: string
): Promise<{ deleted: boolean; brandGroupId: number | null; deletedQueueItems: number }> {
  const row = await db.get<{ job_id: string; brand_group_id: number | null; output_path: string | null }>(
    `SELECT job_id, brand_group_id, output_path FROM render_jobs WHERE job_id = ?`,
    jobId
  );
  if (!row) {
    return { deleted: false, brandGroupId: null, deletedQueueItems: 0 };
  }
  const qRes = await db.run(
    `DELETE FROM social_publish_queue
     WHERE job_id = ? AND status IN ('FAILED', 'CANCELLED', 'SKIPPED_CAP', 'SCHEDULED')`,
    jobId
  );
  await db.run(`DELETE FROM render_jobs WHERE job_id = ?`, jobId);
  removeVideoJobArtifacts(row.job_id, row.output_path);
  return {
    deleted: true,
    brandGroupId: row.brand_group_id,
    deletedQueueItems: Number(qRes.changes || 0),
  };
}

export async function deleteCarouselDeckById(
  db: AppDb,
  deckId: number
): Promise<{ deleted: boolean; brandGroupId: number | null; deletedQueueItems: number }> {
  const row = await db.get<{
    id: number;
    deck_key: string;
    brand_group_id: number | null;
    file_paths_json: string;
  }>(
    `SELECT id, deck_key, brand_group_id, file_paths_json FROM image_carousels WHERE id = ?`,
    deckId
  );
  if (!row) {
    return { deleted: false, brandGroupId: null, deletedQueueItems: 0 };
  }
  const qRes = await db.run(
    `DELETE FROM social_publish_queue
     WHERE job_id = ? AND status IN ('FAILED', 'CANCELLED', 'SKIPPED_CAP', 'SCHEDULED')`,
    row.deck_key
  );
  await db.run(`DELETE FROM image_carousels WHERE id = ?`, deckId);
  removeCarouselArtifacts(row.deck_key, row.file_paths_json);
  return {
    deleted: true,
    brandGroupId: row.brand_group_id,
    deletedQueueItems: Number(qRes.changes || 0),
  };
}

export async function deleteSocialQueueItem(
  db: AppDb,
  queueId: number
): Promise<{ deleted: boolean; status?: string }> {
  const row = await db.get<{ id: number; status: string }>(
    `SELECT id, status FROM social_publish_queue WHERE id = ?`,
    queueId
  );
  if (!row) return { deleted: false };
  if (row.status === 'UPLOADING') {
    throw new Error('Cannot delete a post while it is actively uploading.');
  }
  await db.run(`DELETE FROM social_publish_queue WHERE id = ?`, queueId);
  return { deleted: true, status: row.status };
}

export async function clearBrandFailedItems(
  db: AppDb,
  brandId: number,
  options?: { queueOnly?: boolean }
): Promise<{ deletedVideos: number; deletedDecks: number; deletedQueueItems: number }> {
  const brand = await db.get<{ id: number }>(`SELECT id FROM brand_groups WHERE id = ?`, brandId);
  if (!brand) {
    throw new Error('Brand not found.');
  }

  let deletedVideos = 0;
  let deletedDecks = 0;

  if (!options?.queueOnly) {
    // 1. Delete failed/cancelled render jobs (or completed render jobs whose MP4 file is missing on disk) for this brand
    const candidateVideos = await db.all<{
      job_id: string;
      status: string;
      output_path: string | null;
    }>(
      `SELECT job_id, status, output_path
       FROM render_jobs
       WHERE brand_group_id = ?
         AND status IN ('FAILED', 'CANCELLED', 'COMPLETED')`,
      brandId
    );
    const failedVideoJobs = candidateVideos.filter((v) => {
      if (v.status === 'FAILED' || v.status === 'CANCELLED') return true;
      const safeOut = v.output_path ? resolveConfinedPath(config.generatedDir, v.output_path) : null;
      return !safeOut || !fs.existsSync(safeOut);
    });

    for (const v of failedVideoJobs) {
      const res = await db.run(`DELETE FROM render_jobs WHERE brand_group_id = ? AND job_id = ?`, brandId, v.job_id);
      if (Number(res.changes || 0) > 0) {
        deletedVideos += 1;
        removeVideoJobArtifacts(v.job_id, v.output_path);
      }
    }

    // 2. Delete rejected carousels/images (or decks whose PNG slide files are all missing on disk) for this brand
    const candidateDecks = await db.all<{
      id: number;
      deck_key: string;
      approval_status: string;
      file_paths_json: string;
    }>(
      `SELECT id, deck_key, approval_status, file_paths_json
       FROM image_carousels
       WHERE brand_group_id = ?`,
      brandId
    );
    const failedDecks = candidateDecks.filter((d) => {
      if (d.approval_status === 'rejected') return true;
      let paths: string[] = [];
      try {
        paths = typeof d.file_paths_json === 'string' ? JSON.parse(d.file_paths_json || '[]') : d.file_paths_json || [];
      } catch {
        paths = [];
      }
      const anyExists = paths.some((p) => Boolean(p && fs.existsSync(p)));
      return !anyExists;
    });

    for (const d of failedDecks) {
      const res = await db.run(`DELETE FROM image_carousels WHERE brand_group_id = ? AND id = ?`, brandId, d.id);
      if (Number(res.changes || 0) > 0) {
        deletedDecks += 1;
        removeCarouselArtifacts(d.deck_key, d.file_paths_json);
      }
    }
  }

  // 3. Delete failed/cancelled queue posts strictly for this brand
  const qRes = await db.run(
    `DELETE FROM social_publish_queue
     WHERE brand_group_id = ? AND status IN ('FAILED', 'CANCELLED')`,
    brandId
  );

  return {
    deletedVideos,
    deletedDecks,
    deletedQueueItems: Number(qRes.changes || 0),
  };
}


