import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../config';
import {
  AuthedRequest,
  checkLoginRateLimit,
  clearAuthCookies,
  csrfOriginGuard,
  hashPassword,
  hashToken,
  issueAccessToken,
  issueRefreshToken,
  parseCookies,
  recordAuditLog,
  requireAdmin,
  requireAuth,
  resetLoginRateLimit,
  resolveConfinedPath,
  revokeAllUserRefreshTokens,
  revokeRefreshToken,
  setAuthCookies,
  verifyPassword,
} from '../core/security';
import { getActiveAppDbKind, getAppDb } from '../db/database';
import { isUniqueConstraintError, type AppDb } from '../db/app_db';
import { createPostgresBackup, listBackups } from '../db/backup';
import {
  DatabaseSwitchError,
  getDatabaseBackendPreference,
  probePostgresConnection,
  resolveEffectiveDatabaseStatus,
  sanitizePgErrorMessage,
  setDatabaseBackendPreference,
} from '../services/database_backend_service';
import { runSystemDiagnostics } from '../services/system_diagnostics_service';
import { RASHIS } from '../engines/ephemeris_engine';
import { buildDailyExportZip } from '../engines/export_engine';
import {
  discoverMetaAccounts,
  getTestPostingOverview,
  runTestPostingFlow,
  verifyTestPostingCredentials,
} from '../services/test_posting_service';
import {
  claimPendingYouTubeResult,
  createOAuthState,
  getRedirectUri,
  setOAuthStateCookie,
} from '../core/oauth_helpers';
import {
  ANIMATION_LIST,
  ANIMATION_PRESETS,
  AnimationPresetId,
  DEFAULT_VIDEO_DESIGN_PREFERENCES,
  resolveAnimationPreset,
  resolveDefaultTemplateForFormat,
  resolveVideoTemplate,
  TEMPLATE_LIST,
  VIDEO_TEMPLATES,
  VideoDesignPreferences,
  VideoTemplateId,
} from '../../shared/videoDesignSystem';
import {
  buildBroadcastDeityCenterpieceSvg,
} from '../../shared/broadcastReelComposer';
import {
  CreativeFormat,
  renderBroadcastPresenterCutoutBoxBuffer,
  renderCreativeImage,
  resolveBroadcastAnchorPath,
  validateSlideLayoutForTemplate,
} from '../engines/image_engine';
import sharp from 'sharp';
import { FRAME_STYLES, FrameStyleId, VERTICAL_REEL_PRESETS } from '../engines/frame_templates';
import { generateDailyNumerologyAll } from '../engines/numerology_engine';
import { generateAllTwelveRashifal, generateDailyRashifalForSign } from '../engines/transit_engine';
import { getUniquenessReport, hashNormalizedText, pickUniqueThreeRashiHook } from '../engines/uniqueness_engine';
import { abortRenderJobProcess, getVideoDimensions, renderVideoJob, VideoFormat, VideoSlideSpec } from '../engines/video_engine';
import { VISUAL_THEMES } from '../engines/theme_engine';
import {
  DEFAULT_VOICE_PROFILES,
  detectVoiceProviders,
  generateBackgroundMusicBed,
  generateSpokenVoiceover,
  getVoiceHealthReport,
  MITHI_VOICES,
  normalizeAudioFile,
  validateAudioFile,
  VOICE_TONE_PRESETS,
  VoiceProviderId,
  VoiceProviderUnavailableError,
  VoiceToneId,
} from '../engines/voice_engine';
import {
  signPublicAssetToken,
  signPublicMediaToken,
  verifyPublicAssetToken,
  verifyPublicMediaToken,
} from '../core/crypto_vault';
import {
  listPublicSocialAccounts,
  saveSocialAccountConfig,
  SocialPlatform,
  verifySocialAccountConnection,
} from '../engines/social_publisher';
import {
  CAROUSEL_THEMES,
  CarouselContentType,
  CarouselFormatId,
  CarouselLanguage,
  CarouselThemeId,
  generateCarouselOrImageDeck,
  generateDailyCarouselBatch,
  getCarouselSlidePath,
  listCarouselDecks,
} from '../engines/carousel_engine';
import { getEphemerisBackendStatus, runEphemerisCrossValidation } from '../engines/ephemeris_backend';
import {
  bulkUpdateSocialProfiles,
  clearBrandFailedItems,
  clearSocialProfilePolicyLock,
  computeStaggeredIstSlot,
  deleteBrandGroup,
  deleteBrandVideoJob,
  deleteCarouselDeckById,
  deleteSocialProfile,
  deleteSocialQueueItem,
  getAutopilotConfig,
  getBrandDashboard,
  getBrandsSummary,
  getBrandUnifiedContent,
  getFleetHealthMatrix,
  getNowIstParts,
  getPublishingCalendarOverview,
  getYouTubeDailyQuotaStatus,
  isWithinIstWindow,
  listAutomationLogs,
  listAutomationRuns,
  listBrandGroups,
  listSocialProfiles,
  logAutomationEvent,
  processAutopilotQueue,
  publishSocialQueueItemNow,
  queueDeckToMatchingAccounts,
  queueVideoToMatchingAccounts,
  resetSocialProfileHealth,
  runDailyAutopilotGeneration,
  saveAutopilotConfig,
  setBrandGroupControls,
  upsertBrandGroup,
  upsertSocialProfile,
  verifySocialProfileConnection,
} from '../services/autopilot_service';
import {
  addBrandDesign,
  bulkImportBrandHooks,
  clearBrandDesigns,
  clearBrandHooks,
  createBrandHook,
  deleteBrandDesign,
  deleteBrandHook,
  getBrandIdentityForGroup,
  getBrandReadinessSummary,
  importBrandDesignPack,
  importStarterHooksForBrand,
  listBrandDesigns,
  listBrandHooks,
  updateBrandDesign,
  updateBrandHook,
} from '../services/brand_studio_service';
import { runBrandTestGeneration } from '../services/brand_test_service';
import {
  exportPublishAttemptsCsv,
  getAttemptWithSteps,
  listPublishAttempts,
  pruneOldAuditLogs,
  publishAuditEvents,
  type PublishAuditStreamEvent,
} from '../services/publish_audit_service';
import {
  EngineAccountProfile,
  getLatestFleetSimulation,
  runFleetSimulation,
} from '../services/publishing_engine';
import {
  getInfrastructureStatus,
  listDeadLetterJobs,
  recoverStaleQueueLeases,
  requeueDeadLetterJob,
  workerPool,
} from '../services/worker_pool_service';
import {
  getMediaRetentionConfig,
  getMediaStorageUsageSummary,
  runMediaRetentionCleanup,
  saveMediaRetentionConfig,
} from '../services/media_retention_service';
import {
  getLatestSimulation,
  renderSingleSimulationVideo,
  rerollSimulationItem,
  runAutomationSimulation,
  simulateDryRunPublish,
  stopSimulationVideoGeneration,
} from '../services/simulator_service';
import {
  getRotationPoolSummary,
  KEPT_LORD_KEY_SET,
  KeptLordKey,
  normalizeTemplateRotationConfig,
} from '../../shared/templateRotation';
import {
  buildRichSlidesForContent,
  cancelBrandBatchJobs,
  getBatchQueueDiagnostics,
  processDueSocialQueue,
  recoverQueuedRenderJobs,
  resolveTripleRashiSlugs,
  scheduleVideoToSocialQueue,
  startDailyVideoBatch,
} from '../services/auto_pipeline_service';
import { DEFAULT_SCORING_WEIGHTS, ScoringWeightsConfig } from '../rules/astrology_rules';
import {
  generateFullDailySuite,
  getAppSetting,
  getLocationById,
  getOrComputeDailyAstronomy,
  getTodayInTimezone,
  regenerateSingleRashifal,
} from '../services/factory_service';

import {
  getBrandWatermarkConfig,
  listBrandLogos,
  listPresenterPortraits,
  saveUploadedBrandLogo,
  saveUploadedPresenterPortrait,
  updateBrandWatermarkConfig,
} from '../services/branding_service';
import { runDiagnosticSuite } from '../services/diagnostics_service';

const upload = multer({
  dest: config.temporaryDir,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.wav', '.mp3', '.ogg', '.m4a', '.png', '.jpg', '.jpeg', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

export function createApiRouter(): Router {
  const router = Router();

  // ---------------- HEALTH & READINESS ----------------
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'dashamarg-content-factory',
      runtimeLlmCalls: 0,
      timestampUtc: new Date().toISOString(),
    });
  });

  router.get('/ready', async (_req, res) => {
    try {
      const db = getAppDb();
      await db.get('SELECT 1 AS ok');
      res.json({
        ready: true,
        database: 'connected',
        engine: getActiveAppDbKind(),
        storageDir: fs.existsSync(config.storageDir) ? 'writable' : 'missing',
      });
    } catch (err) {
      res.status(503).json({ ready: false, error: err instanceof Error ? err.message : 'DB error' });
    }
  });

  const MAX_VIDEO_CHUNK_BYTES = 10 * 1024 * 1024; // 10 MB — loads most shorts in 1 request while staying well below Cloud Run's 32 MB limit

  const streamVideoFile = (
    req: import('express').Request,
    res: import('express').Response,
    filePath: string,
    download = false
  ): void => {
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const rawName = path.basename(filePath);
    const asciiName = rawName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
    const dispositionType = download ? 'attachment' : 'inline';

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader(
      'Content-Disposition',
      `${dispositionType}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(rawName)}`
    );

    const rangeHeader = req.headers.range;
    if (rangeHeader && typeof rangeHeader === 'string' && fileSize > 0) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      let start: number;
      let end: number;
      if (match[1] === '' && match[2] !== '') {
        const suffix = Number(match[2]);
        start = Math.max(0, fileSize - suffix);
        end = fileSize - 1;
      } else {
        start = match[1] === '' ? 0 : Number(match[1]);
        const requestedEnd = match[2] === '' ? fileSize - 1 : Number(match[2]);
        end = Math.min(fileSize - 1, requestedEnd, start + MAX_VIDEO_CHUNK_BYTES - 1);
      }

      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= fileSize || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(end - start + 1));

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(filePath, { start, end });
      stream.on('error', () => {
        if (!res.headersSent) {
          res.status(500).json({ error: 'Failed to read video stream.' });
        } else {
          res.destroy();
        }
      });
      res.on('close', () => {
        if (!res.writableEnded) stream.destroy();
      });
      stream.pipe(res);
      return;
    }

    res.setHeader('Content-Length', String(fileSize));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to read video file.' });
      } else {
        res.destroy();
      }
    });
    res.on('close', () => {
      if (!res.writableEnded) stream.destroy();
    });
    stream.pipe(res);
  };

  // Time-bounded HMAC-signed video stream endpoint solely for Meta Instagram Graph API Reels ingestion
  router.get('/public-media/:jobId', async (req, res) => {
    const exp = Number(req.query.exp);
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';
    if (!verifyPublicMediaToken(req.params.jobId, exp, sig)) {
      res.status(401).json({ error: 'Invalid or expired media signature.' });
      return;
    }
    const db = getAppDb();
    const job = await db.get<{ output_path: string | null; status: string }>(
      'SELECT output_path, status FROM render_jobs WHERE job_id = ?',
      req.params.jobId
    );
    if (!job || job.status !== 'COMPLETED' || !job.output_path) {
      res.status(404).json({ error: 'Video asset not available.' });
      return;
    }
    const safePath = resolveConfinedPath(config.generatedDir, job.output_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Video asset not found.' });
      return;
    }
    streamVideoFile(req, res, safePath, false);
  });

  // Time-bounded HMAC-signed media asset stream endpoint for authenticated in-app iframe playback
  router.get('/public-media/asset/:id', async (req, res) => {
    const assetId = Number(req.params.id);
    const exp = Number(req.query.exp);
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';
    if (!Number.isInteger(assetId) || assetId < 1 || !verifyPublicAssetToken(`asset:${assetId}`, exp, sig)) {
      res.status(401).json({ error: 'Invalid or expired asset signature.' });
      return;
    }
    const db = getAppDb();
    const asset = await db.get<{ file_path: string; asset_type: string }>(
      'SELECT file_path, asset_type FROM media_assets WHERE id = ?',
      assetId
    );
    if (!asset) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const safePath = resolveConfinedPath(config.storageDir, asset.file_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Media asset file not accessible.' });
      return;
    }
    if (asset.asset_type === 'video_mp4' || safePath.toLowerCase().endsWith('.mp4')) {
      streamVideoFile(req, res, safePath, false);
      return;
    }
    const fileName = path.basename(safePath);
    res.setHeader('Content-Disposition', `inline; filename="${fileName.replace(/[^\x20-\x7E]/g, '_')}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.sendFile(safePath);
  });

  // Time-bounded HMAC-signed PNG endpoint for Meta Instagram Graph API image & carousel ingestion
  router.get('/public-media/carousel/:deckKey/:slideIndex', async (req, res) => {
    const slideIndex = Number(req.params.slideIndex);
    const exp = Number(req.query.exp);
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';
    const relKey = `${req.params.deckKey}/${slideIndex}`;
    if (!Number.isInteger(slideIndex) || slideIndex < 1 || !verifyPublicAssetToken(relKey, exp, sig)) {
      res.status(401).json({ error: 'Invalid or expired asset signature.' });
      return;
    }
    const db = getAppDb();
    const safePath = await getCarouselSlidePath(db, req.params.deckKey, slideIndex);
    if (!safePath) {
      res.status(404).json({ error: 'Carousel slide not found.' });
      return;
    }
    res.sendFile(safePath);
  });

  // ---------------- AUTHENTICATION ----------------
  router.get('/auth/bootstrap-status', async (_req, res) => {
    const db = getAppDb();
    const row = await db.get<{ c: number }>('SELECT COUNT(*) as c FROM users');
    res.json({ needsInitialAdmin: Number(row?.c ?? 0) === 0 });
  });

  router.post('/auth/bootstrap-admin', async (req, res) => {
    const db = getAppDb();
    const countRow = await db.get<{ c: number }>('SELECT COUNT(*) as c FROM users');
    if (Number(countRow?.c ?? 0) > 0) {
      res.status(403).json({ error: 'Public registration is disabled. Initial administrator already provisioned.' });
      return;
    }
    const schema = z.object({
      email: z.string().email(),
      fullName: z.string().min(2).max(80),
      password: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid input.', details: parsed.error.flatten() });
      return;
    }
    const hash = await hashPassword(parsed.data.password);
    const info = await db.run(
      `INSERT INTO users (email, full_name, password_hash, role) VALUES (?, ?, ?, 'admin')`,
      parsed.data.email.toLowerCase(),
      parsed.data.fullName,
      hash
    );
    const userId = Number(info.lastInsertRowid);
    const user = { id: userId, email: parsed.data.email.toLowerCase(), fullName: parsed.data.fullName, role: 'admin' as const };
    const accessToken = issueAccessToken(user);
    const refresh = await issueRefreshToken(userId);
    setAuthCookies(req, res, accessToken, refresh.rawToken);
    await recordAuditLog(userId, 'ADMIN_PROVISIONED', 'user', String(userId));
    res.status(201).json({ user, accessToken });
  });

  router.post('/auth/login', async (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const rateKey = `${req.ip}_${email}`;
    const rate = checkLoginRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({ error: `Too many login attempts. Retry in ${rate.retryAfterSec}s.` });
      return;
    }

    const db = getAppDb();
    const row = await db.get<{
      id: number;
      email: string;
      full_name: string;
      password_hash: string;
      role: 'admin' | 'editor';
      is_active: number;
    }>('SELECT id, email, full_name, password_hash, role, is_active FROM users WHERE email = ?', email);

    if (!row || !row.is_active) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    const valid = await verifyPassword(parsed.data.password, row.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    resetLoginRateLimit(rateKey);
    await db.run(`UPDATE users SET last_login = datetime('now') WHERE id = ?`, row.id);

    const user = { id: row.id, email: row.email, fullName: row.full_name, role: row.role };
    const accessToken = issueAccessToken(user);
    const refresh = await issueRefreshToken(row.id);
    setAuthCookies(req, res, accessToken, refresh.rawToken);
    await recordAuditLog(row.id, 'LOGIN_SUCCESS', 'user', String(row.id));

    res.json({ user, accessToken });
  });

  router.post('/auth/refresh', csrfOriginGuard, async (req, res) => {
    const cookies = parseCookies(req);
    const raw = cookies.dashamarg_refresh || req.body?.refreshToken;
    if (typeof raw !== 'string' || !raw) {
      res.status(401).json({ error: 'Refresh session not present.' });
      return;
    }
    const db = getAppDb();
    const tokenHash = hashToken(raw);
    const row = await db.get<{
      id: number;
      user_id: number;
      expires_at: string;
      revoked_at: string | null;
      email: string;
      full_name: string;
      role: 'admin' | 'editor';
      is_active: number;
    }>(
      `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at, u.email, u.full_name, u.role, u.is_active
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       WHERE rt.token_hash = ?`,
      tokenHash
    );

    if (!row || row.revoked_at || !row.is_active || new Date(row.expires_at).getTime() < Date.now()) {
      clearAuthCookies(req, res);
      res.status(401).json({ error: 'Refresh token is invalid, expired, or revoked.' });
      return;
    }

    // Rotate refresh token atomically
    await revokeRefreshToken(raw);
    const user = { id: row.user_id, email: row.email, fullName: row.full_name, role: row.role };
    const accessToken = issueAccessToken(user);
    const nextRefresh = await issueRefreshToken(row.user_id);
    setAuthCookies(req, res, accessToken, nextRefresh.rawToken);
    res.json({ user, accessToken });
  });

  router.post('/auth/logout', csrfOriginGuard, async (req, res) => {
    const cookies = parseCookies(req);
    const raw = cookies.dashamarg_refresh || req.body?.refreshToken;
    if (typeof raw === 'string' && raw) {
      await revokeRefreshToken(raw);
    }
    clearAuthCookies(req, res);
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  router.post('/auth/change-password', requireAuth, csrfOriginGuard, async (req: AuthedRequest, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    const db = getAppDb();
    const row = await db.get<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', req.user!.id);
    if (!row) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const ok = await verifyPassword(parsed.data.currentPassword, row.password_hash);
    if (!ok) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const nextHash = await hashPassword(parsed.data.newPassword);
    await db.run('UPDATE users SET password_hash = ? WHERE id = ?', nextHash, req.user!.id);
    await revokeAllUserRefreshTokens(req.user!.id);
    await recordAuditLog(req.user!.id, 'PASSWORD_CHANGED', 'user', String(req.user!.id));
    res.json({ ok: true });
  });

  // All studio routes below require valid JWT authentication & CSRF origin validation
  router.use(requireAuth);
  router.use(csrfOriginGuard);

  // ---------------- LOCATIONS ----------------
  router.get('/locations', async (_req, res) => {
    const db = getAppDb();
    const rows = await db.all('SELECT * FROM locations ORDER BY is_default DESC, name ASC');
    res.json({ locations: rows });
  });

  // ---------------- DASHBOARD ----------------
  router.get('/dashboard/overview', async (req, res) => {
    const db = getAppDb();
    const locId = typeof req.query.locationId === 'string' ? req.query.locationId : undefined;
    const loc = await getLocationById(db, locId);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);

    const contentStats = await db.all(
      `SELECT content_type, approval_status, COUNT(*) as count
       FROM daily_content WHERE date = ? AND location_id = ?
       GROUP BY content_type, approval_status`,
      dateStr,
      loc.id
    );

    const jobStats = await db.all(`SELECT status, COUNT(*) as count FROM render_jobs GROUP BY status`);
    const recentJobs = await db.all('SELECT * FROM render_jobs ORDER BY created_at DESC LIMIT 8');
    const uniqueness = await getUniquenessReport(db);

    res.json({
      date: dateStr,
      location: loc,
      panchang,
      contentStats,
      jobStats,
      recentJobs,
      uniquenessSummary: {
        totalPhrases: uniqueness.totalPhrases,
        availablePhrases: uniqueness.availablePhrases,
        inCooldownCount: uniqueness.inCooldownCount,
        exactDuplicateContentHashes: uniqueness.exactDuplicateContentHashes,
      },
    });
  });

  router.get('/dashboard/statistics', async (_req, res) => {
    const db = getAppDb();
    const byType = await db.all('SELECT content_type, COUNT(*) as count FROM daily_content GROUP BY content_type');
    const byDate = await db.all(
      'SELECT date, COUNT(*) as count FROM daily_content GROUP BY date ORDER BY date DESC LIMIT 14'
    );
    const totalVideosRow = await db.get<{ c: number }>(
      `SELECT COUNT(*) as c FROM render_jobs WHERE status = 'COMPLETED'`
    );
    const totalCreativesRow = await db.get<{ c: number }>(
      `SELECT COUNT(*) as c FROM media_assets WHERE asset_type = 'creative_png'`
    );

    res.json({
      byType,
      byDate,
      totalVideos: Number(totalVideosRow?.c ?? 0),
      totalCreatives: Number(totalCreativesRow?.c ?? 0),
    });
  });

  router.get('/dashboard/recent-jobs', async (_req, res) => {
    const db = getAppDb();
    const jobs = await db.all('SELECT * FROM render_jobs ORDER BY created_at DESC LIMIT 20');
    res.json({ jobs });
  });

  // ---------------- PANCHANG ----------------
  router.get('/panchang/daily', async (req, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);
    res.json({ panchang });
  });

  router.get('/panchang/transitions', async (req, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);
    res.json({ date: dateStr, location: loc, transitions: panchang.transitions });
  });

  router.get('/panchang/planets', async (req, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);
    res.json({
      date: dateStr,
      location: loc,
      ayanamsa: panchang.ayanamsa,
      nodeMode: panchang.nodeMode,
      calculationBackend: panchang.calculationBackend,
      planets: panchang.planets,
    });
  });

  router.post('/panchang/calculate', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, req.body?.locationId);
    const dateStr = typeof req.body?.date === 'string' ? req.body.date : getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id, true);
    await recordAuditLog(req.user!.id, 'PANCHANG_RECALCULATED', 'astronomy', `${dateStr}_${loc.id}`);
    res.json({ panchang });
  });

  // ---------------- RASHIFAL ----------------
  router.get('/rashifal/daily', async (req, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);
    const weights = await getAppSetting<ScoringWeightsConfig>(db, 'scoringWeights', DEFAULT_SCORING_WEIGHTS);
    const signs = generateAllTwelveRashifal(panchang, weights);
    const scripts = await db.all(
      `SELECT zodiac_or_number, language, id, title, script, approval_status
       FROM daily_content WHERE date = ? AND location_id = ? AND content_type = 'rashifal'`,
      dateStr,
      loc.id
    );
    res.json({ date: dateStr, location: loc, signs, scripts });
  });

  router.get('/rashifal/:sign', async (req, res) => {
    const db = getAppDb();
    const signMeta = RASHIS.find((r) => r.slug === req.params.sign);
    if (!signMeta) {
      res.status(404).json({ error: 'Unknown Rashifal sign.' });
      return;
    }
    const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);
    const weights = await getAppSetting<ScoringWeightsConfig>(db, 'scoringWeights', DEFAULT_SCORING_WEIGHTS);
    const sign = generateDailyRashifalForSign(signMeta.index, panchang, weights);
    res.json({ date: dateStr, location: loc, sign });
  });

  router.post('/rashifal/generate', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, req.body?.locationId);
    const dateStr = typeof req.body?.date === 'string' ? req.body.date : getTodayInTimezone(loc.timezone);
    const signSlug = typeof req.body?.sign === 'string' ? req.body.sign : null;
    const language = req.body?.language === 'en' ? 'en' : 'hi';
    const forceOverwrite = Boolean(req.body?.forceOverwrite);

    if (signSlug) {
      try {
        const result = await regenerateSingleRashifal(db, {
          date: dateStr,
          locationId: loc.id,
          signSlug,
          language,
          forceOverwrite,
        });
        await recordAuditLog(req.user!.id, 'RASHIFAL_SIGN_GENERATED', 'content', `${dateStr}_${signSlug}_${language}`);
        res.json(result);
      } catch (err) {
        res.status(409).json({ error: err instanceof Error ? err.message : 'Regeneration blocked.' });
      }
      return;
    }

    const result = await generateFullDailySuite(db, { date: dateStr, locationId: loc.id, forceOverwrite });
    await recordAuditLog(req.user!.id, 'DAILY_SUITE_GENERATED', 'content', `${dateStr}_${loc.id}`);
    res.json(result);
  });

  // ---------------- NUMEROLOGY ----------------
  router.get('/numerology/daily', async (req, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const result = generateDailyNumerologyAll(dateStr);
    const scripts = await db.all(
      `SELECT zodiac_or_number, language, id, title, script, approval_status
       FROM daily_content WHERE date = ? AND location_id = ? AND content_type = 'numerology'`,
      dateStr,
      loc.id
    );
    res.json({ ...result, scripts });
  });

  router.get('/numerology/:number', async (req, res) => {
    const num = Number(req.params.number);
    if (!Number.isInteger(num) || num < 1 || num > 9) {
      res.status(400).json({ error: 'Mulank must be an integer between 1 and 9.' });
      return;
    }
    const db = getAppDb();
    const loc = await getLocationById(db, undefined);
    const dateStr = typeof req.query.date === 'string' ? req.query.date : getTodayInTimezone(loc.timezone);
    const all = generateDailyNumerologyAll(dateStr);
    res.json({ date: dateStr, universalDayNumber: all.universalDayNumber, item: all.numbers[num - 1] });
  });

  router.post('/numerology/generate', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, req.body?.locationId);
    const dateStr = typeof req.body?.date === 'string' ? req.body.date : getTodayInTimezone(loc.timezone);
    const suite = await generateFullDailySuite(db, {
      date: dateStr,
      locationId: loc.id,
      forceOverwrite: Boolean(req.body?.forceOverwrite),
    });
    await recordAuditLog(req.user!.id, 'NUMEROLOGY_GENERATED', 'content', dateStr);
    res.json({ ok: true, date: dateStr, generatedCount: suite.generatedCount, skippedProtectedCount: suite.skippedProtectedCount });
  });

  // ---------------- CONTENT & SCRIPTS ----------------
  router.get('/content', async (req, res) => {
    const db = getAppDb();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (typeof req.query.date === 'string' && req.query.date) {
      conditions.push('date = ?');
      params.push(req.query.date);
    }
    if (typeof req.query.locationId === 'string' && req.query.locationId) {
      conditions.push('location_id = ?');
      params.push(req.query.locationId);
    }
    if (typeof req.query.contentType === 'string' && req.query.contentType) {
      conditions.push('content_type = ?');
      params.push(req.query.contentType);
    }
    if (typeof req.query.language === 'string' && req.query.language) {
      conditions.push('language = ?');
      params.push(req.query.language);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const items = await db.all(
      `SELECT * FROM daily_content ${where} ORDER BY date DESC, content_type ASC, zodiac_or_number ASC LIMIT 120`,
      ...params
    );
    res.json({ items });
  });

  router.get('/content/:id', async (req, res) => {
    const db = getAppDb();
    const item = await db.get('SELECT * FROM daily_content WHERE id = ?', Number(req.params.id));
    if (!item) {
      res.status(404).json({ error: 'Content record not found.' });
      return;
    }
    res.json({ item });
  });

  router.post('/content/generate', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, req.body?.locationId);
    const dateStr = typeof req.body?.date === 'string' ? req.body.date : getTodayInTimezone(loc.timezone);
    const result = await generateFullDailySuite(db, {
      date: dateStr,
      locationId: loc.id,
      forceOverwrite: Boolean(req.body?.forceOverwrite),
    });
    await recordAuditLog(req.user!.id, 'GENERATE_ALL_DAILY', 'content', `${dateStr}_${loc.id}`, {
      generatedCount: result.generatedCount,
      skippedProtectedCount: result.skippedProtectedCount,
    });
    res.json(result);
  });

  router.post('/content/:id/regenerate', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const existing = await db.get<{
      date: string;
      location_id: string;
      content_type: string;
      zodiac_or_number: string;
      language: 'hi' | 'en';
      approval_status: string;
    }>('SELECT * FROM daily_content WHERE id = ?', Number(req.params.id));
    if (!existing) {
      res.status(404).json({ error: 'Content record not found.' });
      return;
    }
    const forceOverwrite = Boolean(req.body?.forceOverwrite);
    if ((existing.approval_status === 'approved' || existing.approval_status === 'published') && !forceOverwrite) {
      res.status(409).json({
        error: 'Approved or published content cannot be overwritten without explicit forceOverwrite confirmation.',
      });
      return;
    }
    if (existing.content_type === 'rashifal') {
      const out = await regenerateSingleRashifal(db, {
        date: existing.date,
        locationId: existing.location_id,
        signSlug: existing.zodiac_or_number,
        language: existing.language,
        forceOverwrite,
      });
      res.json({ ok: true, id: out.id });
      return;
    }
    const suite = await generateFullDailySuite(db, {
      date: existing.date,
      locationId: existing.location_id,
      languages: [existing.language],
      forceOverwrite,
    });
    res.json({ ok: true, generatedCount: suite.generatedCount });
  });

  router.patch('/content/:id', async (req: AuthedRequest, res) => {
    const schema = z.object({
      title: z.string().min(1).optional(),
      script: z.string().min(1).optional(),
      approvalStatus: z.enum(['draft', 'approved', 'published', 'rejected']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload.' });
      return;
    }
    const db = getAppDb();
    const id = Number(req.params.id);
    const existing = await db.get<{
      id: number;
      version: number;
      script: string;
      title: string;
      approval_status: string;
    }>('SELECT * FROM daily_content WHERE id = ?', id);
    if (!existing) {
      res.status(404).json({ error: 'Content record not found.' });
      return;
    }
    const nextScript = parsed.data.script ?? existing.script;
    const nextTitle = parsed.data.title ?? existing.title;
    const nextStatus = parsed.data.approvalStatus ?? existing.approval_status;
    const nextVer = parsed.data.script ? existing.version + 1 : existing.version;
    const nextHash = hashNormalizedText(nextScript);

    await db.run(
      `UPDATE daily_content
       SET title = ?, script = ?, content_hash = ?, approval_status = ?, version = ?, updated_at = datetime('now')
       WHERE id = ?`,
      nextTitle,
      nextScript,
      nextHash,
      nextStatus,
      nextVer,
      id
    );

    if (parsed.data.script) {
      await db.run(
        `INSERT INTO content_versions (content_id, version, script, edited_by) VALUES (?, ?, ?, ?)`,
        id,
        nextVer,
        nextScript,
        req.user!.id
      );
    }
    await recordAuditLog(req.user!.id, 'CONTENT_UPDATED', 'daily_content', String(id));
    const updated = await db.get('SELECT * FROM daily_content WHERE id = ?', id);
    res.json({ item: updated });
  });

  router.post('/content/:id/approve', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const id = Number(req.params.id);
    const status = req.body?.status === 'published' ? 'published' : 'approved';
    await db.run(`UPDATE daily_content SET approval_status = ?, updated_at = datetime('now') WHERE id = ?`, status, id);
    await recordAuditLog(req.user!.id, 'CONTENT_APPROVED', 'daily_content', String(id), { status });
    res.json({ ok: true, approval_status: status });
  });

  router.get('/content/:id/history', async (req, res) => {
    const db = getAppDb();
    const versions = await db.all(
      `SELECT cv.*, u.email as editor_email
       FROM content_versions cv
       LEFT JOIN users u ON u.id = cv.edited_by
       WHERE cv.content_id = ?
       ORDER BY cv.version DESC`,
      Number(req.params.id)
    );
    res.json({ versions });
  });

  // ---------------- VIDEO DESIGN STUDIO ----------------
  const TEMPLATE_IDS = Object.keys(VIDEO_TEMPLATES) as [VideoTemplateId, ...VideoTemplateId[]];
  const ANIMATION_IDS = Object.keys(ANIMATION_PRESETS) as [AnimationPresetId, ...AnimationPresetId[]];

  async function getResolvedDesignPreferences(db: AppDb): Promise<VideoDesignPreferences> {
    const stored = await getAppSetting<Partial<VideoDesignPreferences>>(db, 'videoDesign', DEFAULT_VIDEO_DESIGN_PREFERENCES);
    return {
      defaultTemplateId: resolveVideoTemplate(stored.defaultTemplateId || DEFAULT_VIDEO_DESIGN_PREFERENCES.defaultTemplateId).id,
      defaultVerticalTemplateId: resolveVideoTemplate(
        stored.defaultVerticalTemplateId || DEFAULT_VIDEO_DESIGN_PREFERENCES.defaultVerticalTemplateId
      ).id,
      defaultAnimationId: resolveAnimationPreset(stored.defaultAnimationId || DEFAULT_VIDEO_DESIGN_PREFERENCES.defaultAnimationId).id,
      currentTemplateId: resolveVideoTemplate(
        stored.currentTemplateId || stored.defaultTemplateId || DEFAULT_VIDEO_DESIGN_PREFERENCES.currentTemplateId
      ).id,
      currentAnimationId: resolveAnimationPreset(
        stored.currentAnimationId || stored.defaultAnimationId || DEFAULT_VIDEO_DESIGN_PREFERENCES.currentAnimationId
      ).id,
      presenterEnabled:
        typeof stored.presenterEnabled === 'boolean'
          ? stored.presenterEnabled
          : DEFAULT_VIDEO_DESIGN_PREFERENCES.presenterEnabled,
      presenterAssetId:
        typeof stored.presenterAssetId === 'number'
          ? stored.presenterAssetId
          : DEFAULT_VIDEO_DESIGN_PREFERENCES.presenterAssetId,
      ctaTagline:
        typeof stored.ctaTagline === 'string' && stored.ctaTagline.trim()
          ? stored.ctaTagline
          : DEFAULT_VIDEO_DESIGN_PREFERENCES.ctaTagline,
      ctaSubscribeLabel:
        typeof stored.ctaSubscribeLabel === 'string' && stored.ctaSubscribeLabel.trim()
          ? stored.ctaSubscribeLabel
          : DEFAULT_VIDEO_DESIGN_PREFERENCES.ctaSubscribeLabel,
      ctaSubscribeSub:
        typeof stored.ctaSubscribeSub === 'string' && stored.ctaSubscribeSub.trim()
          ? stored.ctaSubscribeSub
          : DEFAULT_VIDEO_DESIGN_PREFERENCES.ctaSubscribeSub,
      showSubscribeCta:
        typeof stored.showSubscribeCta === 'boolean'
          ? stored.showSubscribeCta
          : DEFAULT_VIDEO_DESIGN_PREFERENCES.showSubscribeCta,
    };
  }

  router.get('/video-design/catalog', async (_req, res) => {
    const db = getAppDb();
    res.json({
      templates: TEMPLATE_LIST,
      animations: ANIMATION_LIST,
      preferences: await getResolvedDesignPreferences(db),
      defaults: DEFAULT_VIDEO_DESIGN_PREFERENCES,
    });
  });

  router.patch('/video-design/settings', async (req: AuthedRequest, res) => {
    const schema = z.object({
      defaultTemplateId: z.enum(TEMPLATE_IDS).optional(),
      defaultVerticalTemplateId: z.enum(TEMPLATE_IDS).optional(),
      defaultAnimationId: z.enum(ANIMATION_IDS).optional(),
      currentTemplateId: z.enum(TEMPLATE_IDS).optional(),
      currentAnimationId: z.enum(ANIMATION_IDS).optional(),
      presenterEnabled: z.boolean().optional(),
      presenterAssetId: z.number().int().nullable().optional(),
      ctaTagline: z.string().min(1).max(180).optional(),
      ctaSubscribeLabel: z.string().min(1).max(32).optional(),
      ctaSubscribeSub: z.string().min(1).max(64).optional(),
      showSubscribeCta: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid video design selection.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    if (typeof parsed.data.presenterAssetId === 'number') {
      const exists = await db.get(
        `SELECT id FROM media_assets WHERE id = ? AND asset_type = 'presenter_portrait'`,
        parsed.data.presenterAssetId
      );
      if (!exists) {
        res.status(404).json({ error: 'Selected presenter portrait asset was not found.' });
        return;
      }
    }
    const prev = await getResolvedDesignPreferences(db);
    const next: VideoDesignPreferences = {
      defaultTemplateId: parsed.data.defaultTemplateId ?? prev.defaultTemplateId,
      defaultVerticalTemplateId: parsed.data.defaultVerticalTemplateId ?? prev.defaultVerticalTemplateId,
      defaultAnimationId: parsed.data.defaultAnimationId ?? prev.defaultAnimationId,
      currentTemplateId: parsed.data.currentTemplateId ?? prev.currentTemplateId,
      currentAnimationId: parsed.data.currentAnimationId ?? prev.currentAnimationId,
      presenterEnabled: parsed.data.presenterEnabled ?? prev.presenterEnabled,
      presenterAssetId:
        parsed.data.presenterAssetId !== undefined ? parsed.data.presenterAssetId : prev.presenterAssetId,
      ctaTagline: parsed.data.ctaTagline?.trim() || prev.ctaTagline,
      ctaSubscribeLabel: parsed.data.ctaSubscribeLabel?.trim() || prev.ctaSubscribeLabel,
      ctaSubscribeSub: parsed.data.ctaSubscribeSub?.trim() || prev.ctaSubscribeSub,
      showSubscribeCta: parsed.data.showSubscribeCta ?? prev.showSubscribeCta,
    };
    await db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ('videoDesign', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      JSON.stringify(next)
    );

    // Keep video theme/animation metadata mirrored when defaults change
    if (parsed.data.defaultTemplateId || parsed.data.defaultAnimationId) {
      const existingVideo = await getAppSetting<Record<string, unknown>>(db, 'video', {});
      const tpl = resolveVideoTemplate(next.defaultTemplateId);
      await db.run(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('video', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
        JSON.stringify({
          ...existingVideo,
          defaultTheme: tpl.name,
          defaultAnimation: next.defaultAnimationId,
        })
      );
    }

    await recordAuditLog(req.user!.id, 'VIDEO_DESIGN_UPDATED', 'app_setting', 'videoDesign', { ...next });
    res.json({ preferences: next });
  });

  router.post('/video-design/reset', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    await db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ('videoDesign', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      JSON.stringify(DEFAULT_VIDEO_DESIGN_PREFERENCES)
    );

    const existingVideo = await getAppSetting<Record<string, unknown>>(db, 'video', {});
    await db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES ('video', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      JSON.stringify({
        ...existingVideo,
        defaultTheme: 'Vedic Broadcast Reel',
        defaultAnimation: 'cinematic',
      })
    );

    await recordAuditLog(req.user!.id, 'VIDEO_DESIGN_RESET', 'app_setting', 'videoDesign');
    res.json({ preferences: DEFAULT_VIDEO_DESIGN_PREFERENCES });
  });

  router.get('/video-design/presenter/list', async (_req, res) => {
    const db = getAppDb();
    const prefs = await getResolvedDesignPreferences(db);
    res.json({
      presenterEnabled: prefs.presenterEnabled,
      presenterAssetId: prefs.presenterAssetId,
      presenters: await listPresenterPortraits(db),
    });
  });

  router.get('/video-design/presenter/file', async (req, res) => {
    const db = getAppDb();
    const prefs = await getResolvedDesignPreferences(db);
    const tpl = resolveVideoTemplate(
      typeof req.query.templateId === 'string' && req.query.templateId
        ? req.query.templateId
        : prefs.currentTemplateId
    );
    const qAssetId =
      typeof req.query.assetId === 'string' && req.query.assetId !== ''
        ? Number(req.query.assetId)
        : req.query.default === '1'
          ? null
          : prefs.presenterAssetId;
    const resolved = await resolveBroadcastAnchorPath(
      db,
      Number.isFinite(qAssetId as number) ? (qAssetId as number) : null,
      tpl.deityKey,
      { templateId: tpl.id }
    );
    if (!resolved || !fs.existsSync(resolved.filePath)) {
      try {
        const svg = buildBroadcastDeityCenterpieceSvg(tpl.deityKey, 584, 690, tpl.colors);
        const pngBuf = await sharp(Buffer.from(svg, 'utf-8')).png({ compressionLevel: 5 }).toBuffer();
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'private, max-age=300');
        res.send(pngBuf);
        return;
      } catch {
        res.status(404).json({ error: 'Presenter portrait image not found.' });
        return;
      }
    }
    if (req.query.cutout === '1') {
      try {
        const pngBuf = await renderBroadcastPresenterCutoutBoxBuffer({
          boxW: 584,
          boxH: 690,
          sourcePath: resolved.filePath,
          forLightBackdrop: tpl.colors.isLightTheme,
        });
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'private, max-age=300');
        res.send(pngBuf);
        return;
      } catch {
        // fallback cleanly to original portrait
      }
    }
    res.sendFile(resolved.filePath);
  });

  router.post('/video-design/presenter', upload.single('presenter'), async (req: AuthedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Valid presenter portrait image (.png, .jpg, .jpeg, .webp) is required.' });
      return;
    }
    const tmpPath = req.file.path;
    try {
      const db = getAppDb();
      const saved = await saveUploadedPresenterPortrait(db, {
        tempFilePath: tmpPath,
        originalName: req.file.originalname,
        title: typeof req.body?.title === 'string' ? req.body.title : undefined,
      });
      const activate = req.body?.activate !== 'false';
      let prefs = await getResolvedDesignPreferences(db);
      if (activate) {
        prefs = {
          ...prefs,
          presenterEnabled: true,
          presenterAssetId: saved.id,
        };
        await db.run(
          `INSERT INTO app_settings (key, value, updated_at) VALUES ('videoDesign', ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
          JSON.stringify(prefs)
        );
      }
      await recordAuditLog(req.user!.id, 'PRESENTER_PORTRAIT_UPLOADED', 'media_asset', String(saved.id), {
        width: saved.width,
        height: saved.height,
        activate,
      });
      res.status(201).json({
        presenter: saved,
        preferences: prefs,
        presenters: await listPresenterPortraits(db),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Presenter upload failed.' });
    } finally {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  });

  router.delete('/video-design/presenter/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid presenter portrait id.' });
      return;
    }
    const db = getAppDb();
    const row = await db.get<{ file_path: string }>(
      `SELECT file_path FROM media_assets WHERE id = ? AND asset_type = 'presenter_portrait'`,
      id
    );
    if (!row) {
      res.status(404).json({ error: 'Presenter portrait not found.' });
      return;
    }
    const safePath = resolveConfinedPath(config.brandingDir, row.file_path);
    if (safePath && fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
    await db.run(`DELETE FROM media_assets WHERE id = ? AND asset_type = 'presenter_portrait'`, id);
    const prev = await getResolvedDesignPreferences(db);
    let next = prev;
    if (prev.presenterAssetId === id) {
      next = { ...prev, presenterAssetId: null };
      await db.run(
        `INSERT INTO app_settings (key, value, updated_at) VALUES ('videoDesign', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
        JSON.stringify(next)
      );
    }
    await recordAuditLog(req.user!.id, 'PRESENTER_PORTRAIT_DELETED', 'media_asset', String(id));
    res.json({ ok: true, preferences: next, presenters: await listPresenterPortraits(db) });
  });

  router.get('/video-design/preview-data', async (req, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
    const dateStr = typeof req.query.date === 'string' && req.query.date ? req.query.date : getTodayInTimezone(loc.timezone);
    const contentType =
      req.query.contentType === 'panchang' ||
      req.query.contentType === 'numerology' ||
      req.query.contentType === 'dosh_upay' ||
      req.query.contentType === 'vastu' ||
      req.query.contentType === 'palmistry'
        ? req.query.contentType
        : 'rashifal';
    const signOrNumber =
      typeof req.query.signOrNumber === 'string' && req.query.signOrNumber
        ? req.query.signOrNumber
        : contentType === 'panchang'
          ? 'daily'
          : contentType === 'numerology'
            ? 'mulank-1'
            : contentType === 'dosh_upay'
              ? 'dosh-auto'
              : contentType === 'vastu'
                ? 'vastu-auto'
                : contentType === 'palmistry'
                  ? 'palm-auto'
                  : 'mesh';
    const language = req.query.language === 'en' ? 'en' : 'hi';
    const format: VideoFormat =
      req.query.format === 'landscape' || req.query.format === 'square' ? req.query.format : 'vertical';
    const prefs = await getResolvedDesignPreferences(db);
    const template = resolveVideoTemplate(
      typeof req.query.templateId === 'string' && req.query.templateId
        ? req.query.templateId
        : resolveDefaultTemplateForFormat(prefs, format)
    );
    const dims = getVideoDimensions(format);

    const rashiMode = req.query.rashiMode === 'triple' ? 'triple' : 'single';
    const rawTripleSigns =
      typeof req.query.tripleSigns === 'string' && req.query.tripleSigns.trim()
        ? req.query.tripleSigns.split(',').map((s) => s.trim()).filter(Boolean)
        : undefined;
    const hookPhraseIdParam =
      typeof req.query.hookPhraseId === 'string' && req.query.hookPhraseId.trim()
        ? Number(req.query.hookPhraseId)
        : null;
    const batchIndexParam =
      typeof req.query.batchIndex === 'string' && req.query.batchIndex.trim()
        ? Number(req.query.batchIndex)
        : 0;
    const brandGroupIdParam =
      typeof req.query.brandGroupId === 'string' && req.query.brandGroupId.trim()
        ? Number(req.query.brandGroupId)
        : null;
    const validBrandGroupId =
      brandGroupIdParam && Number.isInteger(brandGroupIdParam) && brandGroupIdParam > 0 ? brandGroupIdParam : null;

    const brandIdentity = validBrandGroupId ? await getBrandIdentityForGroup(db, validBrandGroupId) : null;
    const built = await buildRichSlidesForContent(db, {
      date: dateStr,
      locationId: loc.id,
      contentType,
      signOrNumber,
      language,
      slideDurationSec: 4,
      rashiMode,
      tripleSigns: rawTripleSigns,
      batchIndex: Number.isFinite(batchIndexParam) ? batchIndexParam : 0,
      hookPhraseId: Number.isFinite(hookPhraseIdParam as number) ? hookPhraseIdParam : null,
      brandGroupId: validBrandGroupId,
      brandIdentity,
    });

    const overrideTagline = typeof req.query.ctaTagline === 'string' ? req.query.ctaTagline.trim() : '';
    const overrideSub = typeof req.query.ctaSubscribeSub === 'string' ? req.query.ctaSubscribeSub.trim() : '';
    const overrideShowCta =
      req.query.showSubscribeCta === 'true'
        ? true
        : req.query.showSubscribeCta === 'false'
          ? false
          : undefined;

    if (overrideTagline || overrideSub || overrideShowCta !== undefined) {
      for (const s of built.slides) {
        if (s.broadcastMeta) {
          if (overrideTagline) s.broadcastMeta.ctaTagline = overrideTagline;
          if (overrideSub) s.broadcastMeta.ctaSubscribeSub = overrideSub;
          if (overrideShowCta !== undefined) s.broadcastMeta.showSubscribeCta = overrideShowCta;
        }
      }
    }

    const layoutValidations = built.slides.map((slide) =>
      validateSlideLayoutForTemplate({
        width: dims.width,
        height: dims.height,
        templateId: template.id,
        slide,
      })
    );

    res.json({
      date: dateStr,
      location: loc,
      title: built.title,
      templateId: template.id,
      format,
      dimensions: dims,
      slides: built.slides,
      layoutValidations,
      hookInfo: built.hookInfo || null,
    });
  });

  router.get('/videos/triple-hooks', async (req, res) => {
    try {
      const db = getAppDb();
      const loc = await getLocationById(db, typeof req.query.locationId === 'string' ? req.query.locationId : undefined);
      const dateStr = typeof req.query.date === 'string' && req.query.date ? req.query.date : getTodayInTimezone(loc.timezone);
      const language = req.query.language === 'en' ? 'en' : 'hi';
      const rawSigns =
        typeof req.query.signs === 'string' && req.query.signs.trim()
          ? req.query.signs.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined;
      const batchIndex =
        typeof req.query.batchIndex === 'string' && req.query.batchIndex.trim() ? Number(req.query.batchIndex) : 0;

      const slugs = resolveTripleRashiSlugs(rawSigns, Number.isFinite(batchIndex) ? batchIndex : 0);
      const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);
      const weights = await getAppSetting<ScoringWeightsConfig>(db, 'scoringWeights', DEFAULT_SCORING_WEIGHTS);
      const rashiList = slugs.map((slug) => {
        const signMeta = RASHIS.find((r) => r.slug === slug) || RASHIS[0];
        return generateDailyRashifalForSign(signMeta.index, panchang, weights);
      });
      const topSign = [...rashiList].sort((a, b) => b.scores.overall.score - a.scores.overall.score)[0];
      const signsLabel =
        language === 'hi' ? rashiList.map((r) => r.hindiName).join(', ') : rashiList.map((r) => r.name).join(', ');
      const seedHex = crypto.createHash('sha256').update(`${dateStr}_${loc.id}_${slugs.join('_')}_${language}`).digest('hex');

      const picked = await pickUniqueThreeRashiHook(db, {
        date: dateStr,
        language,
        signsLabel,
        topSignLabel: language === 'hi' ? topSign.hindiName : topSign.name,
        varaLabel: language === 'hi' ? panchang.vara.hindi : panchang.vara.name,
        nakshatraLabel: language === 'hi' ? panchang.nakshatra.hindi : panchang.nakshatra.name,
        tithiLabel: language === 'hi' ? panchang.tithi.hindi : panchang.tithi.name,
        chandraRashiLabel: language === 'hi' ? panchang.chandraRashi.hindi : panchang.chandraRashi.sanskrit,
        batchIndex: Number.isFinite(batchIndex) ? batchIndex : 0,
        seedHex,
        claim: false,
      });

      res.json({
        date: dateStr,
        language,
        signs: slugs,
        selectedHookId: picked.phraseId,
        hookText: picked.hookText,
        freshCount: picked.freshCount,
        totalPool: picked.totalPool,
        candidates: picked.candidates,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to select 3-Rashi hook.' });
    }
  });

  // ---------------- VIDEO STUDIO ----------------
  router.get('/videos/themes', (_req, res) => {
    res.json({ themes: Object.values(VISUAL_THEMES) });
  });

  router.get('/videos/templates', (_req, res) => {
    res.json({
      frameStyles: Object.values(FRAME_STYLES),
      presets: VERTICAL_REEL_PRESETS,
    });
  });

  router.post('/videos/render', async (req: AuthedRequest, res) => {
    const schema = z.object({
      contentId: z.number().int().optional(),
      date: z.string().optional(),
      locationId: z.string().optional(),
      contentType: z.enum(['panchang', 'rashifal', 'numerology']).default('rashifal'),
      signOrNumber: z.string().default('mesh'),
      rashiMode: z.enum(['single', 'triple']).default('single'),
      tripleSigns: z.array(z.string()).optional(),
      hookPhraseId: z.number().int().nullable().optional(),
      batchIndex: z.number().int().min(0).max(11).optional(),
      language: z.enum(['hi', 'en']).default('hi'),
      format: z.enum(['vertical', 'landscape', 'square']).default('vertical'),
      themeName: z.string().optional(),
      templateId: z.enum(TEMPLATE_IDS).optional(),
      animationPresetId: z.enum(ANIMATION_IDS).optional(),
      frameStyle: z
        .enum(['temple_toran', 'nakshatra_chakra', 'sacred_yantra', 'surya_chandra', 'navagraha_stars', 'editorial_luxe'])
        .optional(),
      fps: z.union([z.literal(30), z.literal(60)]).optional(),
      includeAudio: z.boolean().default(true),
      includeBgm: z.boolean().optional(),
      voiceProvider: z
        .enum([
          'mithi_v2_flash',
          'edge_neural_swara',
          'edge_neural_madhur',
          'google_tts',
          'piper_local',
          'edge_tts',
          'espeak_ng',
          'synthetic_tanpura_bed',
          'manual_upload',
        ])
        .default('edge_neural_swara'),
      voiceAssetId: z.number().int().optional(),
      voiceSpeed: z.number().min(0.7).max(1.4).default(1.15),
      voicePitch: z.number().min(-20).max(20).default(0),
      voiceTone: z
        .enum(['warm_host', 'calm_spiritual', 'natural', 'energetic_hook', 'authoritative'])
        .default('energetic_hook'),
      slideDurationSec: z.number().min(2).max(12).default(4),
      burnSubtitles: z.boolean().default(false),
      enableMotionEffects: z.boolean().default(true),
      enableParticles: z.boolean().default(true),
      enableDynamicFrame: z.boolean().default(false),
      watermarkEnabled: z.boolean().default(false),
      watermarkPosition: z.enum(['top_left', 'top_right', 'bottom_left', 'bottom_right', 'center_subtle']).optional(),
      watermarkOpacity: z.number().min(0.1).max(1.0).optional(),
      watermarkScale: z.enum(['small', 'medium', 'large']).optional(),
      logoAssetId: z.number().int().nullable().optional(),
      presenterEnabled: z.boolean().optional(),
      presenterAssetId: z.number().int().nullable().optional(),
      brandGroupId: z.number().int().positive().nullable().optional(),
      generationReason: z.string().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid video render configuration.', details: parsed.error.flatten() });
      return;
    }

    const db = getAppDb();
    const d = parsed.data;
    const loc = await getLocationById(db, d.locationId);
    const dateStr = d.date || getTodayInTimezone(loc.timezone);
    const resolvedSignSlug =
      d.contentType === 'rashifal' && d.rashiMode === 'triple'
        ? resolveTripleRashiSlugs(d.tripleSigns, d.batchIndex ?? 0).join('_')
        : d.signOrNumber;
    const jobId = `vid_${dateStr}_${resolvedSignSlug}_${crypto.randomBytes(4).toString('hex')}`;

    const designPrefs = await getResolvedDesignPreferences(db);
    const resolvedTemplate = resolveVideoTemplate(
      d.templateId || d.themeName || resolveDefaultTemplateForFormat(designPrefs, d.format)
    );
    const resolvedAnim = resolveAnimationPreset(d.animationPresetId || designPrefs.currentAnimationId);
    const effectiveThemeName = resolvedTemplate.name;

    let voiceAssetPath: string | undefined;
    if (d.voiceAssetId) {
      const asset = await db.get<{ file_path: string }>(
        `SELECT file_path FROM media_assets WHERE id = ? AND asset_type = 'voice_audio'`,
        d.voiceAssetId
      );
      if (!asset) {
        res.status(404).json({ error: 'Selected voiceover asset was not found.' });
        return;
      }
      const confined = resolveConfinedPath(config.audioDir, asset.file_path);
      if (!confined || !fs.existsSync(confined)) {
        res.status(404).json({ error: 'Voiceover audio file missing on disk.' });
        return;
      }
      voiceAssetPath = confined;
    }

    const built = await buildRichSlidesForContent(db, {
      date: dateStr,
      locationId: loc.id,
      contentType: d.contentType,
      signOrNumber: d.signOrNumber,
      language: d.language,
      slideDurationSec: d.slideDurationSec,
      rashiMode: d.rashiMode,
      tripleSigns: d.tripleSigns,
      batchIndex: d.batchIndex,
      claimHook: d.contentType === 'rashifal' && d.rashiMode === 'triple',
      hookPhraseId: d.hookPhraseId ?? null,
    });

    const brandCfg = await getBrandWatermarkConfig(db);
    const inputManifest = {
      date: dateStr,
      locationId: loc.id,
      contentType: d.contentType,
      signOrNumber: d.signOrNumber,
      rashiMode: d.rashiMode,
      tripleSigns: d.tripleSigns || null,
      hookPhraseId: built.hookInfo?.phraseId ?? null,
      language: d.language,
      templateId: resolvedTemplate.id,
      animationPresetId: resolvedAnim.id,
      frameStyle: d.frameStyle ?? resolvedTemplate.defaultFrameStyle ?? brandCfg.frameStyle,
      includeAudio: d.includeAudio,
      includeBgm: d.includeBgm ?? true,
      voiceProvider: d.voiceProvider,
      voiceAssetId: d.voiceAssetId || null,
      voiceSpeed: d.voiceSpeed,
      voicePitch: d.voicePitch,
      voiceTone: d.voiceTone,
      enableParticles: d.enableParticles,
      enableDynamicFrame: d.enableDynamicFrame,
      watermarkEnabled: d.watermarkEnabled,
      watermarkPosition: d.watermarkPosition,
      watermarkOpacity: d.watermarkOpacity,
      watermarkScale: d.watermarkScale,
      logoAssetId: d.logoAssetId ?? null,
      presenterEnabled: d.presenterEnabled ?? designPrefs.presenterEnabled,
      presenterAssetId: d.presenterAssetId !== undefined ? d.presenterAssetId : designPrefs.presenterAssetId,
      slidesCount: built.slides.length,
    };

    const generationReason =
      d.generationReason ||
      `Manual render in Video Studio (${d.contentType} · ${resolvedSignSlug} · ${d.language.toUpperCase()})`;
    await db.run(
      `INSERT INTO render_jobs (job_id, job_type, status, progress, format, theme, input_manifest, brand_group_id, generation_source, generation_reason)
       VALUES (?, 'video_render', 'QUEUED', 0, ?, ?, ?, ?, 'manual_studio', ?)`,
      jobId,
      d.format,
      effectiveThemeName,
      JSON.stringify(inputManifest),
      d.brandGroupId ?? null,
      generationReason
    );

    await recordAuditLog(req.user!.id, 'VIDEO_RENDER_QUEUED', 'render_job', jobId, inputManifest);

    void workerPool
      .runInLane('render', async () => {
        await renderVideoJob(db, {
          jobId,
          title: built.title,
          format: d.format as VideoFormat,
          themeName: effectiveThemeName,
          templateId: resolvedTemplate.id,
          animationPresetId: resolvedAnim.id,
          frameStyle: d.frameStyle as FrameStyleId | undefined,
          fps: d.fps,
          slides: built.slides,
          language: d.language,
          includeAudio: d.includeAudio,
          includeBgm: d.includeBgm ?? true,
          voiceProvider: d.voiceProvider === 'manual_upload' && voiceAssetPath ? 'synthetic_tanpura_bed' : d.voiceProvider,
          voiceAssetPath,
          voiceSpeed: d.voiceSpeed,
          voicePitch: d.voicePitch,
          voiceTone: d.voiceTone as VoiceToneId,
          subtitlesSrt: built.subtitlesSrt,
          burnSubtitles: d.burnSubtitles,
          enableMotionEffects: d.enableMotionEffects,
          enableParticles: d.enableParticles,
          enableDynamicFrame: d.enableDynamicFrame,
          watermarkEnabled: d.watermarkEnabled,
          watermarkPosition: d.watermarkPosition,
          watermarkOpacity: d.watermarkOpacity,
          watermarkScale: d.watermarkScale,
          logoAssetId: d.logoAssetId,
          presenterEnabled: d.presenterEnabled ?? designPrefs.presenterEnabled,
          presenterAssetId: d.presenterAssetId !== undefined ? d.presenterAssetId : designPrefs.presenterAssetId,
          outputFileName: `${resolvedSignSlug}_${d.format}_${jobId}.mp4`,
        });
      })
      .catch(async (err) => {
        try {
          await db.run(
            `UPDATE render_jobs
             SET status = 'FAILED',
                 error_message = COALESCE(error_message, ?),
                 completed_at = COALESCE(completed_at, datetime('now'))
             WHERE job_id = ? AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`,
            err instanceof Error ? err.message : 'MP4 render failed.',
            jobId
          );
        } catch {
          // ignore DB fallback write errors
        }
      });

    res.status(202).json({
      jobId,
      status: 'QUEUED',
      templateId: resolvedTemplate.id,
      animationPresetId: resolvedAnim.id,
      hookInfo: built.hookInfo || null,
    });
  });

  // One-click automated daily batch: creates scripts + Neural TTS + animated MP4s + optional social queue
  router.post('/videos/auto-batch', async (req: AuthedRequest, res) => {
    const schema = z.object({
      date: z.string().optional(),
      locationId: z.string().optional(),
      language: z.enum(['hi', 'en']).default('hi'),
      format: z.enum(['vertical', 'landscape', 'square']).default('vertical'),
      themeName: z.string().optional(),
      templateId: z.enum(TEMPLATE_IDS).optional(),
      animationPresetId: z.enum(ANIMATION_IDS).optional(),
      frameStyle: z
        .enum(['temple_toran', 'nakshatra_chakra', 'sacred_yantra', 'surya_chandra', 'navagraha_stars', 'editorial_luxe'])
        .optional(),
      voiceProvider: z
        .enum(['mithi_v2_flash', 'edge_neural_swara', 'edge_neural_madhur', 'google_tts', 'piper_local', 'espeak_ng'])
        .default('edge_neural_swara'),
      voiceSpeed: z.number().min(0.7).max(1.4).default(1.15),
      includePanchang: z.boolean().default(true),
      signMode: z.enum(['top3', 'all12', 'triple4', 'none']).default('top3'),
      signSlugs: z.array(z.string()).optional(),
      autoQueueSocial: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid auto-batch request.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const loc = await getLocationById(db, parsed.data.locationId);
    const dateStr = parsed.data.date || getTodayInTimezone(loc.timezone);
    const designPrefs = await getResolvedDesignPreferences(db);
    const resolvedTemplate = resolveVideoTemplate(
      parsed.data.templateId || parsed.data.themeName || resolveDefaultTemplateForFormat(designPrefs, parsed.data.format)
    );
    const resolvedAnim = resolveAnimationPreset(parsed.data.animationPresetId || designPrefs.currentAnimationId);

    const out = await startDailyVideoBatch(db, {
      ...parsed.data,
      date: dateStr,
      locationId: loc.id,
      themeName: resolvedTemplate.name,
      templateId: resolvedTemplate.id,
      animationPresetId: resolvedAnim.id,
      frameStyle: parsed.data.frameStyle as FrameStyleId | undefined,
      voiceProvider: parsed.data.voiceProvider as VoiceProviderId,
    });
    await recordAuditLog(req.user!.id, 'AUTO_VIDEO_BATCH_STARTED', 'render_batch', out.batchId, {
      count: out.jobIds.length,
      templateId: resolvedTemplate.id,
      animationPresetId: resolvedAnim.id,
      autoQueueSocial: parsed.data.autoQueueSocial,
    });
    res.status(202).json(out);
  });

  router.get('/videos/jobs', async (_req, res) => {
    const db = getAppDb();
    const jobs = await db.all('SELECT * FROM render_jobs ORDER BY created_at DESC LIMIT 50');
    res.json({ jobs });
  });

  router.get('/videos/jobs/:jobId', async (req, res) => {
    const db = getAppDb();
    const job = await db.get('SELECT * FROM render_jobs WHERE job_id = ?', req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }
    res.json({ job });
  });

  router.post('/videos/jobs/:jobId/cancel', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const info = await db.run(
      `UPDATE render_jobs SET status = 'CANCELLED', error_message = 'Stopped by user.', completed_at = datetime('now')
       WHERE job_id = ? AND status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING')`,
      req.params.jobId
    );
    const killed = abortRenderJobProcess(req.params.jobId);
    await recordAuditLog(req.user!.id, 'VIDEO_RENDER_CANCELLED', 'render_job', req.params.jobId, { killed });
    res.json({ ok: info.changes > 0 || killed, killed });
  });

  router.post('/videos/recover-queued', async (_req: AuthedRequest, res) => {
    const db = getAppDb();
    const recoveredCount = await recoverQueuedRenderJobs(db);
    res.json({
      recoveredCount,
      queue: getBatchQueueDiagnostics(),
    });
  });

  router.delete('/videos/jobs/:jobId', requireAdmin, async (req: AuthedRequest, res) => {
    const { jobId } = req.params;
    if (!jobId || jobId.length > 120) {
      res.status(400).json({ error: 'Invalid video job ID.' });
      return;
    }
    abortRenderJobProcess(jobId);
    const db = getAppDb();
    const result = await deleteBrandVideoJob(db, jobId);
    if (!result.deleted) {
      res.status(404).json({ error: 'Video job not found.' });
      return;
    }
    await recordAuditLog(req.user!.id, 'VIDEO_RENDER_DELETED', 'render_jobs', jobId, {
      brandGroupId: result.brandGroupId,
      deletedQueueItems: result.deletedQueueItems,
    });
    res.json({ ok: true, jobId, deletedQueueItems: result.deletedQueueItems });
  });

  router.get('/videos/:jobId/playback-url', async (req, res) => {
    const db = getAppDb();
    const job = await db.get<{ output_path: string | null; status: string }>(
      'SELECT output_path, status FROM render_jobs WHERE job_id = ?',
      req.params.jobId
    );
    if (!job || job.status !== 'COMPLETED' || !job.output_path) {
      res.status(404).json({ error: 'Validated MP4 output file not available.' });
      return;
    }
    const safePath = resolveConfinedPath(config.generatedDir, job.output_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Validated MP4 output file not found.' });
      return;
    }
    const exp = Math.floor(Date.now() / 1000) + 1800;
    const sig = signPublicMediaToken(req.params.jobId, exp);
    res.json({
      url: `/api/v1/public-media/${encodeURIComponent(req.params.jobId)}?exp=${exp}&sig=${sig}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });

  router.get('/videos/:jobId/download', async (req, res) => {
    const db = getAppDb();
    const job = await db.get<{ output_path: string | null; status: string }>(
      'SELECT output_path, status FROM render_jobs WHERE job_id = ?',
      req.params.jobId
    );
    if (!job || job.status !== 'COMPLETED' || !job.output_path) {
      res.status(404).json({ error: 'Validated MP4 output file not available.' });
      return;
    }
    const safePath = resolveConfinedPath(config.generatedDir, job.output_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Validated MP4 output file not found.' });
      return;
    }
    streamVideoFile(req, res, safePath, req.query.download === '1');
  });

  // ---------------- VOICE & AUDIO STUDIO ----------------
  router.get('/voice/providers', async (_req, res) => {
    const providers = await detectVoiceProviders();
    res.json({ providers });
  });

  router.get('/voice/health', async (_req, res) => {
    const report = await getVoiceHealthReport();
    res.json(report);
  });

  router.get('/voice/profiles', async (_req, res) => {
    const db = getAppDb();
    const rawSettings = await getAppSetting<Record<string, unknown>>(db, 'voice', {});
    const settings = {
      provider: 'edge_neural_swara',
      mithiVoiceHi: config.mithiDefaultVoiceHi,
      mithiVoiceEn: config.mithiDefaultVoiceEn,
      tone: 'energetic_hook',
      language: 'hi',
      speed: 1.15,
      pitch: 0,
      volume: 1.0,
      pronunciationDictionary: {},
      ...rawSettings,
    };
    const uploaded = await db.all(
      `SELECT * FROM media_assets WHERE asset_type IN ('voice_audio', 'bgm_audio') ORDER BY created_at DESC LIMIT 30`
    );
    res.json({
      profiles: DEFAULT_VOICE_PROFILES,
      tonePresets: VOICE_TONE_PRESETS,
      mithiVoices: MITHI_VOICES,
      settings,
      audioAssets: uploaded,
    });
  });

  // Spoken TTS endpoint — NEVER fakes voiceover success using a harmonic drone
  router.post('/voice/generate', async (req: AuthedRequest, res) => {
    const schema = z.object({
      text: z.string().min(4).max(4000),
      language: z.enum(['hi', 'en']).default('hi'),
      provider: z
        .enum(['mithi_v2_flash', 'edge_neural_swara', 'edge_neural_madhur', 'google_tts', 'piper_local', 'edge_tts', 'espeak_ng'])
        .default('edge_neural_swara'),
      mithiVoice: z
        .enum(['vaidehi', 'charvi', 'ahana', 'malini', 'jahnavi', 'siddhant', 'satvik', 'anirban', 'nakul', 'vasant'])
        .optional(),
      speed: z.number().min(0.6).max(1.5).default(1.15),
      pitch: z.number().min(-20).max(20).default(0),
      tone: z
        .enum(['warm_host', 'calm_spiritual', 'natural', 'energetic_hook', 'authoritative'])
        .default('energetic_hook'),
      volume: z.number().min(0.1).max(1.2).default(1.0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid spoken voiceover request.' });
      return;
    }
    const db = getAppDb();
    const voiceSettings = await getAppSetting<{
      pronunciationDictionary?: Record<string, string>;
      mithiVoiceHi?: string;
      mithiVoiceEn?: string;
    }>(db, 'voice', { pronunciationDictionary: {} });
    try {
      const out = await generateSpokenVoiceover({
        text: parsed.data.text,
        language: parsed.data.language,
        provider: parsed.data.provider as VoiceProviderId,
        mithiVoice: parsed.data.mithiVoice,
        mithiVoiceHi: voiceSettings.mithiVoiceHi,
        mithiVoiceEn: voiceSettings.mithiVoiceEn,
        speed: parsed.data.speed,
        pitch: parsed.data.pitch,
        voiceTone: parsed.data.tone as VoiceToneId,
        volume: parsed.data.volume,
        dictionary: voiceSettings.pronunciationDictionary,
      });
      const info = await db.run(
        `INSERT INTO media_assets (asset_type, title, file_path, file_hash, metadata)
         VALUES ('voice_audio', ?, ?, ?, ?)`,
        `Spoken Voice (${parsed.data.language.toUpperCase()} · ${out.voiceLabel})`,
        out.filePath,
        out.fileHash,
        JSON.stringify({
          trackRole: out.trackRole,
          durationSec: out.durationSec,
          providerUsed: out.providerUsed,
          voiceLabel: out.voiceLabel,
          voiceoverProduced: out.voiceoverProduced,
          isSpeechSynthesis: out.isSpeechSynthesis,
          normalized: out.normalized,
          fallbackUsed: Boolean(out.fallbackUsed),
          fallbackReason: out.fallbackReason || null,
          pitchHz: out.pitchHz ?? parsed.data.pitch,
          voiceTone: out.voiceTone ?? parsed.data.tone,
          sizeBytes: out.sizeBytes,
        })
      );
      await recordAuditLog(req.user!.id, 'VOICE_GENERATED', 'media_asset', String(info.lastInsertRowid));
      res.json({ id: Number(info.lastInsertRowid), ...out });
    } catch (err) {
      if (err instanceof VoiceProviderUnavailableError) {
        res.status(503).json({
          error: err.message,
          provider: err.provider,
          voiceoverProduced: false,
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Voice generation failed.', voiceoverProduced: false });
    }
  });

  // Explicit Background Music Bed endpoint (marked voiceoverProduced: false)
  router.post('/voice/bgm', async (req: AuthedRequest, res) => {
    const schema = z.object({
      durationSec: z.number().min(2).max(180).default(15),
      volume: z.number().min(0.05).max(0.9).default(0.35),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid BGM configuration.' });
      return;
    }
    const db = getAppDb();
    const out = await generateBackgroundMusicBed(parsed.data);
    const info = await db.run(
      `INSERT INTO media_assets (asset_type, title, file_path, file_hash, metadata)
       VALUES ('bgm_audio', ?, ?, ?, ?)`,
      `Vedic Harmonic BGM (${out.durationSec}s)`,
      out.filePath,
      out.fileHash,
      JSON.stringify({
        trackRole: out.trackRole,
        durationSec: out.durationSec,
        providerUsed: out.providerUsed,
        voiceoverProduced: false,
        isSpeechSynthesis: false,
        sizeBytes: out.sizeBytes,
      })
    );
    await recordAuditLog(req.user!.id, 'BGM_GENERATED', 'media_asset', String(info.lastInsertRowid));
    res.json({ id: Number(info.lastInsertRowid), ...out });
  });

  // Manual studio WAV/MP3 upload with ffprobe validation & loudness normalization
  router.post('/voice/upload', upload.single('audio'), async (req: AuthedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Valid audio file (.wav, .mp3, .ogg, .m4a) is required.' });
      return;
    }
    const tmpUploadPath = req.file.path;
    try {
      const preCheck = await validateAudioFile(tmpUploadPath);
      if (!preCheck.valid) {
        res.status(400).json({ error: `Uploaded audio failed ffprobe validation: ${preCheck.errors.join('; ')}` });
        return;
      }

      fs.mkdirSync(config.audioDir, { recursive: true });
      const baseSafe = path.basename(req.file.originalname, path.extname(req.file.originalname)).replace(/[^a-zA-Z0-9._-]/g, '_');
      const finalName = `upload_${Date.now()}_${baseSafe}.wav`;
      const destPath = resolveConfinedPath(config.audioDir, path.join(config.audioDir, finalName));
      if (!destPath) {
        res.status(400).json({ error: 'Invalid upload destination filename.' });
        return;
      }

      const normReport = await normalizeAudioFile({
        inputPath: tmpUploadPath,
        outputPath: destPath,
      });

      const buf = fs.readFileSync(destPath);
      const fileHash = crypto.createHash('sha256').update(buf).digest('hex');

      const db = getAppDb();
      const info = await db.run(
        `INSERT INTO media_assets (asset_type, title, file_path, file_hash, metadata)
         VALUES ('voice_audio', ?, ?, ?, ?)`,
        req.body?.title || finalName,
        destPath,
        fileHash,
        JSON.stringify({
          trackRole: 'spoken_voiceover',
          providerUsed: 'manual_upload',
          voiceoverProduced: true,
          isSpeechSynthesis: false,
          normalized: true,
          durationSec: normReport.durationSec,
          codec: normReport.codec,
          sampleRate: normReport.sampleRate,
          sizeBytes: buf.length,
        })
      );
      await recordAuditLog(req.user!.id, 'VOICE_UPLOADED', 'media_asset', String(info.lastInsertRowid));
      res.status(201).json({
        id: Number(info.lastInsertRowid),
        fileName: finalName,
        sizeBytes: buf.length,
        validation: normReport,
        normalized: true,
        voiceoverProduced: true,
      });
    } finally {
      if (fs.existsSync(tmpUploadPath)) fs.unlinkSync(tmpUploadPath);
    }
  });

  router.get('/media/:id/playback-url', async (req, res) => {
    const assetId = Number(req.params.id);
    if (!Number.isInteger(assetId) || assetId < 1) {
      res.status(400).json({ error: 'Invalid media asset id.' });
      return;
    }
    const db = getAppDb();
    const asset = await db.get<{ file_path: string }>('SELECT file_path FROM media_assets WHERE id = ?', assetId);
    if (!asset) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const safePath = resolveConfinedPath(config.storageDir, asset.file_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Media asset file not accessible.' });
      return;
    }
    const exp = Math.floor(Date.now() / 1000) + 1800;
    const sig = signPublicAssetToken(`asset:${assetId}`, exp);
    res.json({
      url: `/api/v1/public-media/asset/${assetId}?exp=${exp}&sig=${sig}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });

  router.get('/media/:id/stream', async (req, res) => {
    const db = getAppDb();
    const asset = await db.get<{ file_path: string; asset_type: string }>(
      'SELECT file_path, asset_type FROM media_assets WHERE id = ?',
      Number(req.params.id)
    );
    if (!asset) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const safePath = resolveConfinedPath(config.storageDir, asset.file_path);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Media asset file not accessible.' });
      return;
    }
    if (asset.asset_type === 'video_mp4' || safePath.toLowerCase().endsWith('.mp4')) {
      streamVideoFile(req, res, safePath, req.query.download === '1');
      return;
    }
    const fileName = path.basename(safePath);
    res.setHeader('Cache-Control', 'private, max-age=300');
    if (req.query.download === '1') {
      res.download(safePath, fileName);
      return;
    }
    res.setHeader('Content-Disposition', `inline; filename="${fileName.replace(/[^\x20-\x7E]/g, '_')}"`);
    res.sendFile(safePath);
  });

  // ---------------- CREATIVE STUDIO ----------------
  router.get('/creatives', async (_req, res) => {
    const db = getAppDb();
    const items = await db.all(
      `SELECT * FROM media_assets WHERE asset_type = 'creative_png' ORDER BY created_at DESC LIMIT 36`
    );
    res.json({ items });
  });

  router.post('/creatives/generate', async (req: AuthedRequest, res) => {
    const schema = z.object({
      format: z.enum([
        'instagram_poster',
        'youtube_thumbnail',
        'facebook_creative',
        'carousel_slide',
        'zodiac_card',
        'numerology_card',
        'panchang_card',
      ]),
      themeName: z.string().optional(),
      templateId: z.enum(TEMPLATE_IDS).optional(),
      frameStyle: z
        .enum(['temple_toran', 'nakshatra_chakra', 'sacred_yantra', 'surya_chandra', 'navagraha_stars', 'editorial_luxe'])
        .optional(),
      date: z.string().optional(),
      locationId: z.string().optional(),
      signSlug: z.string().default('mesh'),
      mulank: z.number().int().min(1).max(9).optional(),
      language: z.enum(['hi', 'en']).default('hi'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid creative configuration.' });
      return;
    }
    const db = getAppDb();
    const d = parsed.data;
    const loc = await getLocationById(db, d.locationId);
    const dateStr = d.date || getTodayInTimezone(loc.timezone);
    const panchang = await getOrComputeDailyAstronomy(db, dateStr, loc.id);
    const signMeta = RASHIS.find((r) => r.slug === d.signSlug) || RASHIS[0];
    const rashi = generateDailyRashifalForSign(signMeta.index, panchang);
    const designPrefs = await getResolvedDesignPreferences(db);
    const resolvedTemplate = resolveVideoTemplate(d.templateId || d.themeName || designPrefs.currentTemplateId);
    const effectiveThemeName = resolvedTemplate.name;
    const brandCfg = await getBrandWatermarkConfig(db);
    const effectiveFrameStyle =
      (d.frameStyle as FrameStyleId | undefined) ?? resolvedTemplate.defaultFrameStyle ?? brandCfg.frameStyle;

    const kicker = `${dateStr} · ${loc.name}`;
    let headline = '';
    let bodyText = '';
    let metrics: Array<{ label: string; value: string }> = [];
    let crestTarget = d.signSlug;
    let heroNumber: string | undefined;
    let heroNumberLabel: string | undefined;

    if (d.format === 'panchang_card') {
      crestTarget = 'panchang';
      heroNumber = `${panchang.moonPhasePercent}%`;
      heroNumberLabel = d.language === 'hi' ? 'चंद्र कला' : 'Moon Phase';
      headline = d.language === 'hi' ? 'दैनिक वैदिक पंचांग' : 'Daily Vedic Panchang';
      bodyText =
        d.language === 'hi'
          ? `${panchang.vara.hindi}, ${panchang.tithi.pakshaHindi} ${panchang.tithi.hindi} तिथि, ${panchang.nakshatra.hindi} नक्षत्र एवं ${panchang.yoga.hindi} योग।`
          : `${panchang.vara.name}, ${panchang.tithi.paksha} ${panchang.tithi.name} Tithi, ${panchang.nakshatra.name} Nakshatra, ${panchang.yoga.name} Yoga.`;
      metrics = [
        { label: d.language === 'hi' ? 'सूर्योदय' : 'Sunrise', value: panchang.sunriseLocal.slice(0, 5) },
        { label: d.language === 'hi' ? 'राहुकाल' : 'Rahu Kaal', value: `${panchang.rahuKaal.startLocal.slice(0, 5)}-${panchang.rahuKaal.endLocal.slice(0, 5)}` },
      ];
    } else if (d.format === 'numerology_card') {
      const numAll = generateDailyNumerologyAll(dateStr);
      const mulankIdx = Math.max(0, Math.min(8, (d.mulank ?? 1) - 1));
      const n = numAll.numbers[mulankIdx];
      crestTarget = `mulank-${n.mulank}`;
      heroNumber = String(n.mulank);
      heroNumberLabel = d.language === 'hi' ? 'मूलांक' : 'Mulank';
      headline = d.language === 'hi' ? `अंक ज्योतिष · सार्वभौमिक अंक ${numAll.universalDayNumber}` : `Daily Numerology · Universal Day ${numAll.universalDayNumber}`;
      bodyText = d.language === 'hi' ? n.dailyFocusHi : n.dailyFocusEn;
      metrics = [
        { label: d.language === 'hi' ? 'शुभ अंक' : 'Lucky #', value: String(n.luckyNumber) },
        { label: d.language === 'hi' ? 'सामंजस्य' : 'Harmony', value: `${n.harmonyScore}/100` },
      ];
    } else {
      heroNumber = String(rashi.luckyAttributes.luckyNumber);
      heroNumberLabel = d.language === 'hi' ? 'शुभ अंक' : 'Lucky #';
      headline = d.language === 'hi' ? `${rashi.hindiName} राशिफल (${rashi.name})` : `${rashi.name} (${rashi.englishName}) Rashifal`;
      bodyText =
        d.language === 'hi'
          ? `शुभ अंक: ${rashi.luckyAttributes.luckyNumber} | रंग: ${rashi.luckyAttributes.luckyColorHi} | उपाय: ${rashi.remedy.remedyHi}`
          : `Lucky #${rashi.luckyAttributes.luckyNumber} | Color: ${rashi.luckyAttributes.luckyColorEn} | Remedy: ${rashi.remedy.remedyEn}`;
      metrics = [
        { label: d.language === 'hi' ? 'कुल स्कोर' : 'Overall', value: `${rashi.scores.overall.score}/100` },
        { label: d.language === 'hi' ? 'करियर' : 'Career', value: `${rashi.scores.career.score}/100` },
        { label: d.language === 'hi' ? 'वित्त' : 'Finance', value: `${rashi.scores.finance.score}/100` },
      ];
    }

    const rendered = await renderCreativeImage({
      format: d.format as CreativeFormat,
      themeName: effectiveThemeName,
      templateId: resolvedTemplate.id,
      frameStyle: effectiveFrameStyle,
      signOrNumber: crestTarget,
      heroNumber,
      heroNumberLabel,
      kicker,
      headline,
      bodyText,
      metrics,
    });

    const info = await db.run(
      `INSERT INTO media_assets (asset_type, title, file_path, file_hash, metadata)
       VALUES ('creative_png', ?, ?, ?, ?)`,
      `${d.format} (${headline})`,
      rendered.filePath,
      rendered.fileHash,
      JSON.stringify({
        date: dateStr,
        format: d.format,
        theme: effectiveThemeName,
        templateId: resolvedTemplate.id,
        frameStyle: effectiveFrameStyle,
        width: rendered.width,
        height: rendered.height,
        sizeBytes: rendered.sizeBytes,
      })
    );

    await recordAuditLog(req.user!.id, 'CREATIVE_GENERATED', 'media_asset', String(info.lastInsertRowid));
    res.status(201).json({ id: Number(info.lastInsertRowid), ...rendered });
  });

  // ---------------- PHRASE BANK MANAGER ----------------
  router.get('/phrases', async (req, res) => {
    const db = getAppDb();
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (typeof req.query.language === 'string' && req.query.language) {
      conditions.push('language = ?');
      params.push(req.query.language);
    }
    if (typeof req.query.category === 'string' && req.query.category) {
      conditions.push('category = ?');
      params.push(req.query.category);
    }
    if (typeof req.query.sentiment === 'string' && req.query.sentiment) {
      conditions.push('sentiment = ?');
      params.push(req.query.sentiment);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const phrases = await db.all(`SELECT * FROM phrases ${where} ORDER BY category ASC, id ASC`, ...params);
    res.json({ phrases });
  });

  router.post('/phrases', async (req: AuthedRequest, res) => {
    const schema = z.object({
      phraseKey: z.string().min(3).max(60),
      language: z.enum(['hi', 'en']),
      category: z.string().min(2).max(40),
      sentiment: z.enum(['positive', 'neutral', 'cautious']).default('neutral'),
      planet: z.string().nullable().optional(),
      house: z.number().int().min(1).max(12).nullable().optional(),
      text: z.string().min(6).max(600),
      tags: z.array(z.string()).default([]),
      cooldownDays: z.number().int().min(1).max(365).default(14),
      brandGroupId: z.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid phrase payload.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const d = parsed.data;
    try {
      const info = await db.run(
        `INSERT INTO phrases (phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, brand_group_id, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        d.phraseKey.trim(),
        d.language,
        d.category.trim(),
        d.sentiment,
        d.planet || null,
        d.house ?? null,
        d.text.trim(),
        JSON.stringify(d.tags),
        d.cooldownDays,
        d.brandGroupId ?? null
      );
      await recordAuditLog(req.user!.id, 'PHRASE_CREATED', 'phrase', String(info.lastInsertRowid));
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch (err) {
      res.status(409).json({
        error: isUniqueConstraintError(err) ? 'Phrase key already exists.' : err instanceof Error ? err.message : 'Phrase key already exists.',
      });
    }
  });

  router.patch('/phrases/:id', async (req: AuthedRequest, res) => {
    const schema = z.object({
      text: z.string().min(6).max(600).optional(),
      sentiment: z.enum(['positive', 'neutral', 'cautious']).optional(),
      cooldownDays: z.number().int().min(1).max(365).optional(),
      isActive: z.boolean().optional(),
      brandGroupId: z.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid phrase update.' });
      return;
    }
    const db = getAppDb();
    const id = Number(req.params.id);
    const existing = await db.get<Record<string, unknown>>('SELECT * FROM phrases WHERE id = ?', id);
    if (!existing) {
      res.status(404).json({ error: 'Phrase not found.' });
      return;
    }
    await db.run(
      `UPDATE phrases
       SET text = ?, sentiment = ?, cooldown_days = ?, is_active = ?, brand_group_id = ?
       WHERE id = ?`,
      parsed.data.text ?? existing.text,
      parsed.data.sentiment ?? existing.sentiment,
      parsed.data.cooldownDays ?? existing.cooldown_days,
      parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : existing.is_active,
      parsed.data.brandGroupId !== undefined ? parsed.data.brandGroupId : existing.brand_group_id,
      id
    );
    await recordAuditLog(req.user!.id, 'PHRASE_UPDATED', 'phrase', String(id));
    res.json({ ok: true });
  });

  router.delete('/phrases/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const id = Number(req.params.id);
    await db.run('DELETE FROM phrases WHERE id = ?', id);
    await recordAuditLog(req.user!.id, 'PHRASE_DELETED', 'phrase', String(id));
    res.json({ ok: true });
  });

  router.get('/phrases/history', async (_req, res) => {
    const db = getAppDb();
    const history = await db.all(
      `SELECT ph.*, p.phrase_key, p.language, p.category, p.text
       FROM phrase_history ph
       JOIN phrases p ON p.id = ph.phrase_id
       ORDER BY ph.used_at DESC LIMIT 100`
    );
    res.json({ history });
  });

  router.get('/phrases/cooldowns', async (_req, res) => {
    const db = getAppDb();
    res.json(await getUniquenessReport(db));
  });

  router.post('/phrases/import', async (req: AuthedRequest, res) => {
    const schema = z.array(
      z.object({
        phraseKey: z.string().min(3),
        language: z.enum(['hi', 'en']),
        category: z.string().min(2),
        sentiment: z.enum(['positive', 'neutral', 'cautious']).default('neutral'),
        planet: z.string().nullable().optional(),
        house: z.number().int().nullable().optional(),
        text: z.string().min(6),
        tags: z.array(z.string()).default([]),
        cooldownDays: z.number().int().min(1).default(14),
      })
    );
    const parsed = schema.safeParse(req.body?.phrases);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid JSON phrase array.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    let inserted = 0;
    await db.transaction(async (tx) => {
      for (const p of parsed.data) {
        const info = await tx.run(
          `INSERT OR IGNORE INTO phrases (phrase_key, language, category, sentiment, planet, house, text, tags, cooldown_days, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          p.phraseKey,
          p.language,
          p.category,
          p.sentiment,
          p.planet ?? null,
          p.house ?? null,
          p.text,
          JSON.stringify(p.tags),
          p.cooldownDays
        );
        inserted += info.changes;
      }
    });
    await recordAuditLog(req.user!.id, 'PHRASES_IMPORTED', 'phrase', null, { inserted });
    res.json({ inserted, totalSubmitted: parsed.data.length });
  });

  router.get('/phrases/export', async (_req, res) => {
    const db = getAppDb();
    const phrases = await db.all('SELECT * FROM phrases ORDER BY id ASC');
    res.setHeader('Content-Disposition', 'attachment; filename="dashamarg_phrases.json"');
    res.json({ phrases });
  });

  // ---------------- CALENDAR ----------------
  router.get('/calendar', async (_req, res) => {
    const db = getAppDb();
    const days = await db.all(
      `SELECT date,
              COUNT(*) as total_items,
              SUM(CASE WHEN approval_status = 'approved' THEN 1 ELSE 0 END) as approved_items,
              SUM(CASE WHEN approval_status = 'published' THEN 1 ELSE 0 END) as published_items,
              SUM(CASE WHEN approval_status = 'draft' THEN 1 ELSE 0 END) as draft_items
       FROM daily_content
       GROUP BY date
       ORDER BY date DESC LIMIT 30`
    );
    const jobs = await db.all(
      `SELECT job_id, job_type, status, progress, format, theme, input_manifest, error_message, created_at
       FROM render_jobs ORDER BY created_at DESC LIMIT 30`
    );
    res.json({ days, jobs });
  });

  // ---------------- EXPORTS (ZIP + CSV) ----------------
  router.post('/exports/daily', async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const loc = await getLocationById(db, req.body?.locationId);
    const dateStr = typeof req.body?.date === 'string' ? req.body.date : getTodayInTimezone(loc.timezone);
    const result = await buildDailyExportZip(db, { date: dateStr, locationId: loc.id });
    await recordAuditLog(req.user!.id, 'EXPORT_ZIP_CREATED', 'export', result.fileName, {
      includedFiles: result.includedFiles.length,
    });
    res.json({
      exportId: result.fileName,
      fileName: result.fileName,
      includedFiles: result.includedFiles,
      sizeBytes: result.sizeBytes,
    });
  });

  router.get('/exports', async (_req, res) => {
    const db = getAppDb();
    const exportsList = await db.all(
      `SELECT * FROM media_assets WHERE asset_type = 'export_zip' ORDER BY created_at DESC LIMIT 20`
    );
    res.json({ exports: exportsList });
  });

  router.get('/exports/:fileName/download', (req, res) => {
    const safeName = path.basename(req.params.fileName);
    const safePath = resolveConfinedPath(config.exportsDir, path.join(config.exportsDir, safeName));
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Export archive not found.' });
      return;
    }
    res.download(safePath, safeName);
  });

  // ---------------- SETTINGS, USERS & BACKUPS (ADMIN PROTECTED) ----------------
  router.get('/settings', async (_req, res) => {
    const db = getAppDb();
    const rows = await db.all<{
      key: string;
      value: string;
      updated_at: string;
    }>('SELECT key, value, updated_at FROM app_settings');
    const settings: Record<string, unknown> = {};
    for (const r of rows) {
      settings[r.key] = JSON.parse(r.value);
    }
    res.json({ settings });
  });

  router.patch('/settings/:key', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const key = req.params.key;
    const allowedKeys = new Set([
      'brand',
      'astronomy',
      'video',
      'videoDesign',
      'voice',
      'automation',
      'uniqueness',
      'scoringWeights',
    ]);
    if (!allowedKeys.has(key)) {
      res.status(400).json({ error: `Unsupported settings key: ${key}` });
      return;
    }
    await db.run(
      `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      key,
      JSON.stringify(req.body)
    );
    await recordAuditLog(req.user!.id, 'SETTINGS_UPDATED', 'app_setting', key);
    res.json({ ok: true, key, value: req.body });
  });

  router.get('/users', requireAdmin, async (_req, res) => {
    const db = getAppDb();
    const users = await db.all(
      'SELECT id, email, full_name, role, is_active, created_at, last_login FROM users ORDER BY id ASC'
    );
    res.json({ users });
  });

  router.post('/users', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      email: z.string().email(),
      fullName: z.string().min(2).max(80),
      password: z.string().min(8).max(128),
      role: z.enum(['admin', 'editor']).default('editor'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user payload.' });
      return;
    }
    const db = getAppDb();
    const hash = await hashPassword(parsed.data.password);
    try {
      const info = await db.run(
        `INSERT INTO users (email, full_name, password_hash, role) VALUES (?, ?, ?, ?)`,
        parsed.data.email.toLowerCase(),
        parsed.data.fullName,
        hash,
        parsed.data.role
      );
      await recordAuditLog(req.user!.id, 'USER_CREATED', 'user', String(info.lastInsertRowid), { role: parsed.data.role });
      res.status(201).json({ id: Number(info.lastInsertRowid) });
    } catch {
      res.status(409).json({ error: 'A user with that email already exists.' });
    }
  });

  router.patch('/users/:id/status', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (id === req.user!.id) {
      res.status(400).json({ error: 'Cannot deactivate your own active admin session.' });
      return;
    }
    const isActive = req.body?.isActive ? 1 : 0;
    const db = getAppDb();
    await db.run('UPDATE users SET is_active = ? WHERE id = ?', isActive, id);
    if (!isActive) await revokeAllUserRefreshTokens(id);
    await recordAuditLog(req.user!.id, 'USER_STATUS_CHANGED', 'user', String(id), { isActive });
    res.json({ ok: true });
  });

  router.post('/users/:id/reset-password', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({ newPassword: z.string().min(8).max(128) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const id = Number(req.params.id);
    const db = getAppDb();
    const target = await db.get('SELECT id FROM users WHERE id = ?', id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const nextHash = await hashPassword(parsed.data.newPassword);
    await db.run('UPDATE users SET password_hash = ? WHERE id = ?', nextHash, id);
    await revokeAllUserRefreshTokens(id);
    await recordAuditLog(req.user!.id, 'ADMIN_RESET_PASSWORD', 'user', String(id));
    res.json({ ok: true });
  });

  router.post('/users/:id/revoke-sessions', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    await revokeAllUserRefreshTokens(id);
    await recordAuditLog(req.user!.id, 'ADMIN_REVOKED_SESSIONS', 'user', String(id));
    res.json({ ok: true });
  });

  router.get('/audit-logs', requireAdmin, async (_req, res) => {
    const db = getAppDb();
    const logs = await db.all(
      `SELECT al.*, u.email as user_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.created_at DESC LIMIT 80`
    );
    res.json({ logs });
  });

  router.get('/system/backups', requireAdmin, (_req, res) => {
    res.json({ backups: listBackups() });
  });

  router.post('/system/backup', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const backup = await createPostgresBackup(db);
    await recordAuditLog(req.user!.id, 'SYSTEM_BACKUP_CREATED', 'database', backup.fileName, {
      sizeBytes: backup.sizeBytes,
      sha256: backup.sha256,
      integrityCheck: backup.integrityCheck,
    });
    res.status(201).json(backup);
  });

  router.get('/system/diagnostics', requireAdmin, async (req, res) => {
    try {
      const live = req.query.live === '1' || req.query.live === 'true';
      const report = await runSystemDiagnostics(getAppDb(), { live });
      res.json(report);
    } catch (err) {
      res.status(500).json({
        error: sanitizePgErrorMessage(err),
      });
    }
  });

  router.get('/system/database', requireAdmin, async (_req, res) => {
    try {
      const preference = await getDatabaseBackendPreference();
      const postgres = await probePostgresConnection();
      const effective = resolveEffectiveDatabaseStatus(preference, postgres);
      res.json({ preference, effective, postgres });
    } catch (err) {
      res.status(500).json({ error: sanitizePgErrorMessage(err) });
    }
  });

  router.post('/system/database/test-postgres', requireAdmin, async (_req, res) => {
    try {
      const postgres = await probePostgresConnection();
      res.json({ postgres });
    } catch (err) {
      res.status(500).json({ error: sanitizePgErrorMessage(err) });
    }
  });

  router.put('/system/database', requireAdmin, async (req: AuthedRequest, res) => {
    const parsed = z.object({ mode: z.string() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request body. Expected { mode: "postgres" }.' });
      return;
    }

    try {
      const db = getAppDb();
      const result = await setDatabaseBackendPreference(db, parsed.data.mode, req.user!.email);
      await recordAuditLog(req.user!.id, 'DATABASE_BACKEND_CHANGED', 'database', parsed.data.mode, {
        selectedMode: result.preference.mode,
        activeQueueDb: result.effective.activeQueueDb,
        pgHost: result.pgProbe.targetHost,
        pgDatabase: result.pgProbe.databaseName,
      });
      res.json({
        ok: true,
        preference: result.preference,
        effective: result.effective,
        postgres: result.pgProbe,
      });
    } catch (err) {
      if (err instanceof DatabaseSwitchError) {
        res.status(err.statusCode).json({ error: err.message, postgres: err.pgProbe });
        return;
      }
      res.status(500).json({ error: sanitizePgErrorMessage(err) });
    }
  });

  // ---------------- SOCIAL AUTOMATION & ENCRYPTED CREDENTIALS ----------------
  router.get('/social/accounts', async (_req, res) => {
    const db = getAppDb();
    res.json({ accounts: await listPublicSocialAccounts(db) });
  });

  router.post('/social/accounts/:platform', requireAdmin, async (req: AuthedRequest, res) => {
    const platformParsed = z.enum(['youtube', 'instagram', 'facebook', 'twitter']).safeParse(req.params.platform);
    if (!platformParsed.success) {
      res.status(400).json({ error: 'Unsupported social platform.' });
      return;
    }
    const schema = z.object({
      accountLabel: z.string().max(120).default(''),
      isEnabled: z.boolean().default(true),
      credentials: z.record(z.string(), z.string()).optional(),
      dailyCap: z.number().int().min(1).max(50).default(5),
      minIntervalMinutes: z.number().int().min(15).max(720).default(45),
      defaultFormat: z.enum(['vertical', 'landscape', 'square']).default('vertical'),
      tosComplianceAck: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid social account configuration.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    await saveSocialAccountConfig(db, {
      platform: platformParsed.data as SocialPlatform,
      ...parsed.data,
    });
    await recordAuditLog(req.user!.id, 'SOCIAL_ACCOUNT_UPDATED', 'social_account', platformParsed.data, {
      isEnabled: parsed.data.isEnabled,
      dailyCap: parsed.data.dailyCap,
      minIntervalMinutes: parsed.data.minIntervalMinutes,
    });
    res.json({ ok: true, accounts: await listPublicSocialAccounts(db) });
  });

  router.post('/social/accounts/:platform/test', requireAdmin, async (req: AuthedRequest, res) => {
    const platformParsed = z.enum(['youtube', 'instagram', 'facebook', 'twitter']).safeParse(req.params.platform);
    if (!platformParsed.success) {
      res.status(400).json({ error: 'Unsupported social platform.' });
      return;
    }
    const db = getAppDb();
    const result = await verifySocialAccountConnection(db, platformParsed.data as SocialPlatform);
    await recordAuditLog(req.user!.id, 'SOCIAL_CONNECTION_TESTED', 'social_account', platformParsed.data, {
      ok: result.ok,
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  router.get('/social/queue', async (req, res) => {
    const db = getAppDb();
    const rawBrandId = req.query.brandGroupId;
    const brandGroupId = rawBrandId ? Number(rawBrandId) : undefined;
    const rawLimit = Number(req.query.limit) || 100;
    const limit = Math.min(250, Math.max(10, rawLimit));
    const where: string[] = [];
    const args: unknown[] = [];
    if (brandGroupId && Number.isInteger(brandGroupId) && brandGroupId > 0) {
      where.push('q.brand_group_id = ?');
      args.push(brandGroupId);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const queue = await db.all(
      `SELECT q.*, bg.name AS brand_name, p.account_label, p.handle AS account_handle
       FROM social_publish_queue q
       LEFT JOIN brand_groups bg ON bg.id = q.brand_group_id
       LEFT JOIN social_account_profiles p ON p.id = q.account_id
       ${whereSql}
       ORDER BY q.created_at DESC, q.scheduled_for_utc ASC
       LIMIT ?`,
      ...args,
      limit
    );
    res.json({ queue });
  });

  router.post('/social/queue', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      jobId: z.string().min(3),
      platforms: z.array(z.enum(['youtube', 'instagram', 'facebook', 'twitter'])).optional(),
      startDelayMinutes: z.number().int().min(0).max(1440).default(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid schedule request.' });
      return;
    }
    const db = getAppDb();
    const out = await scheduleVideoToSocialQueue(db, {
      jobId: parsed.data.jobId,
      platforms: parsed.data.platforms as SocialPlatform[] | undefined,
      startDelayMinutes: parsed.data.startDelayMinutes,
    });
    await recordAuditLog(req.user!.id, 'SOCIAL_POSTS_SCHEDULED', 'social_publish_queue', parsed.data.jobId, out);
    res.json(out);
  });

  router.post('/social/queue/video', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      jobId: z.string().min(3),
      brandGroupId: z.number().int().positive().nullable().optional(),
      accountIds: z.array(z.number().int().positive()).optional(),
      dateIst: z.string().optional(),
      dryRun: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid video schedule request.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const job = await db.get<{
      job_id: string;
      status: string;
      format: string | null;
      output_path: string | null;
      input_manifest: string | null;
      brand_group_id: number | null;
    }>(
      `SELECT job_id, status, format, output_path, input_manifest, brand_group_id
       FROM render_jobs
       WHERE job_id = ? LIMIT 1`,
      parsed.data.jobId
    );
    if (!job) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }
    if (job.status !== 'COMPLETED' || !job.output_path) {
      res.status(409).json({ error: 'Video must finish rendering before it can be scheduled.' });
      return;
    }
    let manifest: Record<string, unknown> = {};
    try {
      manifest =
        typeof job.input_manifest === 'string'
          ? JSON.parse(job.input_manifest || '{}')
          : ((job.input_manifest as unknown as Record<string, unknown>) || {});
    } catch {
      manifest = {};
    }
    const contentTypeRaw = String(manifest.contentType || 'rashifal');
    const contentType = (['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry'].includes(contentTypeRaw)
      ? contentTypeRaw
      : 'rashifal') as 'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry';
    const langRaw = String(manifest.language || 'hi');
    const language = (['hi', 'en', 'common'].includes(langRaw) ? langRaw : 'hi') as 'hi' | 'en' | 'common';
    const formatRaw = String(job.format || 'vertical');
    const format = (['vertical', 'landscape', 'square'].includes(formatRaw) ? formatRaw : 'vertical') as 'vertical' | 'landscape' | 'square';
    const signOrNumber = String(manifest.signOrNumber || 'daily');
    const effectiveBrandGroupId = parsed.data.brandGroupId ?? job.brand_group_id ?? null;
    const title = `${contentType.replace(/_/g, ' ').toUpperCase()} — ${signOrNumber} (${language.toUpperCase()})`;
    const caption = `Daily ${contentType.replace(/_/g, ' ')} update for ${signOrNumber}.`;
    const hashtags = `#Dashamarg #${contentType.replace(/_/g, '')}`;

    const out = await queueVideoToMatchingAccounts(db, {
      jobId: job.job_id,
      contentType,
      signOrNumber,
      language,
      format,
      title,
      caption,
      hashtags,
      mediaPath: job.output_path,
      dateIst: parsed.data.dateIst || (typeof manifest.date === 'string' ? manifest.date : undefined),
      dryRun: parsed.data.dryRun,
      accountIds: parsed.data.accountIds,
      brandGroupId: effectiveBrandGroupId,
    });
    await recordAuditLog(req.user!.id, 'SOCIAL_VIDEO_SCHEDULED', 'social_publish_queue', job.job_id, {
      brandGroupId: effectiveBrandGroupId,
      scheduledCount: out.scheduledCount,
      skippedCount: out.skippedReasons?.length || 0,
    });
    res.json(out);
  });

  router.post('/social/queue/process', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getAppDb();
    const result = await processDueSocialQueue(db, 10);
    await recordAuditLog(req.user!.id, 'SOCIAL_QUEUE_PROCESSED', 'social_publish_queue', null, result);
    res.json(result);
  });

  router.post('/social/queue/:id/cancel', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid queue item ID.' });
      return;
    }
    const db = getAppDb();
    const existing = await db.get<{ id: number; status: string }>(
      `SELECT id, status FROM social_publish_queue WHERE id = ?`,
      id
    );
    if (!existing) {
      res.status(404).json({ error: 'Queue item not found.' });
      return;
    }
    if (existing.status !== 'SCHEDULED') {
      res.status(409).json({ error: `Cannot cancel item with status "${existing.status}".` });
      return;
    }
    const info = await db.run(
      `UPDATE social_publish_queue SET status = 'CANCELLED' WHERE id = ? AND status = 'SCHEDULED'`,
      id
    );
    await recordAuditLog(req.user!.id, 'SOCIAL_POST_CANCELLED', 'social_publish_queue', String(id));
    res.json({ ok: info.changes > 0 });
  });

  router.post('/social/queue/:id/publish-now', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid queue item ID.' });
      return;
    }
    try {
      const result = await publishSocialQueueItemNow(getAppDb(), id);
      if (!result.found) {
        res.status(404).json({ error: result.errorMessage || 'Queue item not found.' });
        return;
      }
      await recordAuditLog(req.user!.id, 'SOCIAL_POST_INSTANT_PUBLISHED', 'social_publish_queue', String(id), {
        ok: result.ok,
        status: result.status,
        outcome: result.outcome,
        dryRun: result.dryRun,
        remoteUrl: result.remoteUrl,
        errorMessage: result.errorMessage,
      });
      res.json(result);
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Instant publish failed.' });
    }
  });

  router.delete('/social/queue/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid queue item ID.' });
      return;
    }
    try {
      const result = await deleteSocialQueueItem(getAppDb(), id);
      if (!result.deleted) {
        res.status(404).json({ error: 'Queue item not found.' });
        return;
      }
      await recordAuditLog(req.user!.id, 'SOCIAL_QUEUE_ITEM_DELETED', 'social_publish_queue', String(id), {
        previousStatus: result.status,
      });
      res.json({ ok: true, id });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Cannot delete queue item.' });
    }
  });

  // ---------------- BRANDING & VIDEO WATERMARK ----------------
  router.get('/branding', async (_req, res) => {
    const db = getAppDb();
    res.json({
      config: await getBrandWatermarkConfig(db),
      logos: await listBrandLogos(db),
    });
  });

  router.post('/branding/logo', upload.single('logo'), async (req: AuthedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Valid logo image (.png, .jpg, .jpeg, .webp) is required.' });
      return;
    }
    const tmpPath = req.file.path;
    try {
      const db = getAppDb();
      const activateAsDefault = req.body?.activateAsDefault !== 'false';
      const saved = await saveUploadedBrandLogo(db, {
        tempFilePath: tmpPath,
        originalName: req.file.originalname,
        title: typeof req.body?.title === 'string' ? req.body.title : undefined,
        activateAsDefault,
      });
      await recordAuditLog(req.user!.id, 'BRAND_LOGO_UPLOADED', 'media_asset', String(saved.id), {
        width: saved.width,
        height: saved.height,
        activateAsDefault,
      });
      res.status(201).json({
        logo: saved,
        config: await getBrandWatermarkConfig(db),
        logos: await listBrandLogos(db),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Logo upload failed.' });
    } finally {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  });

  router.patch('/branding/settings', async (req: AuthedRequest, res) => {
    const schema = z.object({
      watermarkEnabled: z.boolean().optional(),
      watermarkPosition: z.enum(['top_left', 'top_right', 'bottom_left', 'bottom_right', 'center_subtle']).optional(),
      watermarkOpacity: z.number().min(0.1).max(1.0).optional(),
      watermarkScale: z.enum(['small', 'medium', 'large']).optional(),
      logoAssetId: z.number().int().nullable().optional(),
      frameStyle: z
        .enum(['temple_toran', 'nakshatra_chakra', 'sacred_yantra', 'surya_chandra', 'navagraha_stars', 'editorial_luxe'])
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid brand watermark configuration.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    if (parsed.data.logoAssetId) {
      const exists = await db.get(
        `SELECT id FROM media_assets WHERE id = ? AND asset_type = 'brand_logo'`,
        parsed.data.logoAssetId
      );
      if (!exists) {
        res.status(404).json({ error: 'Selected brand logo asset was not found.' });
        return;
      }
    }
    const updated = await updateBrandWatermarkConfig(db, parsed.data);
    await recordAuditLog(req.user!.id, 'BRAND_WATERMARK_UPDATED', 'app_setting', 'brand', parsed.data);
    res.json({ config: updated });
  });

  router.delete('/branding/logo/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid logo id.' });
      return;
    }
    const db = getAppDb();
    const row = await db.get<{ file_path: string }>(
      `SELECT file_path FROM media_assets WHERE id = ? AND asset_type = 'brand_logo'`,
      id
    );
    if (!row) {
      res.status(404).json({ error: 'Brand logo not found.' });
      return;
    }
    const safePath = resolveConfinedPath(config.brandingDir, row.file_path);
    if (safePath && fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
    await db.run(`DELETE FROM media_assets WHERE id = ? AND asset_type = 'brand_logo'`, id);
    const current = await getBrandWatermarkConfig(db);
    if (current.logoAssetId === id) {
      await updateBrandWatermarkConfig(db, { logoAssetId: null });
    }
    await recordAuditLog(req.user!.id, 'BRAND_LOGO_DELETED', 'media_asset', String(id));
    res.json({ ok: true, config: await getBrandWatermarkConfig(db), logos: await listBrandLogos(db) });
  });

  // ---------------- DATA BANK (CENTRALIZED MEDIA GALLERY & CLEANUP) ----------------
  router.get('/data-bank', async (req, res) => {
    const typeFilter = typeof req.query.type === 'string' ? req.query.type : 'all';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const allowedVisualTypes = ['video_mp4', 'creative_png', 'brand_logo'];

    const db = getAppDb();
    const targetTypes = allowedVisualTypes.includes(typeFilter) ? [typeFilter] : allowedVisualTypes;
    const placeholders = targetTypes.map(() => '?').join(', ');

    const assetRows = await db.all<{
      id: number;
      asset_type: 'video_mp4' | 'creative_png' | 'brand_logo';
      title: string;
      file_path: string;
      file_hash: string;
      metadata: string;
      created_at: string;
    }>(
      `SELECT id, asset_type, title, file_path, file_hash, metadata, created_at
       FROM media_assets
       WHERE asset_type IN (${placeholders})
       ORDER BY created_at DESC, id DESC
       LIMIT 250`,
      ...targetTypes
    );

    const queueStatsRows = await db.all<{ job_id: string; total_count: number; published_count: number }>(
      `SELECT job_id,
              COUNT(*) as total_count,
              SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END) as published_count
       FROM social_publish_queue
       GROUP BY job_id`
    );
    const queueMap = new Map(queueStatsRows.map((r) => [r.job_id, r]));

    const countsRows = await db.all<{ asset_type: string; c: number }>(
      `SELECT asset_type, COUNT(*) as c
       FROM media_assets
       WHERE asset_type IN ('video_mp4', 'creative_png', 'brand_logo')
       GROUP BY asset_type`
    );
    const countMap = new Map(countsRows.map((r) => [r.asset_type, Number(r.c ?? 0)]));

    const items = assetRows
      .map((row) => {
        let meta: Record<string, unknown> = {};
        try {
          meta = JSON.parse(row.metadata || '{}') as Record<string, unknown>;
        } catch {
          meta = {};
        }
        const safePath = resolveConfinedPath(config.storageDir, row.file_path);
        const fileExists = Boolean(safePath && fs.existsSync(safePath));
        const jobId = typeof meta.jobId === 'string' ? meta.jobId : null;
        const validation = (meta.validation || null) as Record<string, unknown> | null;
        const qStat = jobId ? queueMap.get(jobId) : undefined;

        const width =
          typeof meta.width === 'number'
            ? meta.width
            : typeof validation?.width === 'number'
              ? (validation.width as number)
              : null;
        const height =
          typeof meta.height === 'number'
            ? meta.height
            : typeof validation?.height === 'number'
              ? (validation.height as number)
              : null;
        const durationSec = typeof validation?.durationSec === 'number' ? (validation.durationSec as number) : null;
        const sizeBytes =
          typeof meta.sizeBytes === 'number'
            ? meta.sizeBytes
            : typeof validation?.fileSizeBytes === 'number'
              ? (validation.fileSizeBytes as number)
              : fileExists && safePath
                ? fs.statSync(safePath).size
                : 0;

        return {
          id: row.id,
          assetType: row.asset_type,
          title: row.title,
          fileName: path.basename(row.file_path),
          fileHash: row.file_hash,
          fileExists,
          createdAt: row.created_at,
          jobId,
          format: typeof meta.format === 'string' ? meta.format : null,
          theme: typeof meta.theme === 'string' ? meta.theme : null,
          frameStyle:
            typeof meta.frameStyle === 'string'
              ? meta.frameStyle
              : typeof validation?.frameStyle === 'string'
                ? (validation.frameStyle as string)
                : null,
          voiceSpeed:
            typeof meta.voiceSpeed === 'number'
              ? meta.voiceSpeed
              : typeof validation?.voiceSpeed === 'number'
                ? (validation.voiceSpeed as number)
                : null,
          width,
          height,
          durationSec,
          sizeBytes,
          socialQueueCount: Number(qStat?.total_count ?? 0),
          socialPublishedCount: Number(qStat?.published_count ?? 0),
          validation,
        };
      })
      .filter((item) => {
        if (!q) return true;
        const hay = [
          item.title,
          item.fileName,
          item.jobId || '',
          item.theme || '',
          item.format || '',
          item.frameStyle || '',
          item.assetType,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });

    const videos = countMap.get('video_mp4') || 0;
    const images = countMap.get('creative_png') || 0;
    const logos = countMap.get('brand_logo') || 0;

    res.json({
      items,
      summary: {
        total: videos + images + logos,
        videos,
        images,
        logos,
      },
    });
  });

  router.delete('/data-bank/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid media asset id.' });
      return;
    }
    const db = getAppDb();
    const row = await db.get<{ id: number; asset_type: string; file_path: string }>(
      `SELECT id, asset_type, file_path FROM media_assets WHERE id = ?`,
      id
    );
    if (!row) {
      res.status(404).json({ error: 'Media asset not found in Data Bank.' });
      return;
    }
    const safePath = resolveConfinedPath(config.storageDir, row.file_path);
    if (safePath && fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
    await db.run(`DELETE FROM media_assets WHERE id = ?`, id);
    if (row.asset_type === 'brand_logo') {
      const current = await getBrandWatermarkConfig(db);
      if (current.logoAssetId === id) {
        await updateBrandWatermarkConfig(db, { logoAssetId: null });
      }
    }
    await recordAuditLog(req.user!.id, 'DATA_BANK_ASSET_DELETED', 'media_asset', String(id), { assetType: row.asset_type });
    res.json({ ok: true, id });
  });

  // ---------------- ALL-IN-ONE SYSTEM TEST LAB ----------------
  router.post('/diagnostics/run', async (req: AuthedRequest, res) => {
    const schema = z.object({
      tests: z
        .array(
          z.enum([
            'astronomy',
            'uniqueness',
            'speech_tts',
            'bgm_audio',
            'video_pipeline',
            'database_vault',
            'social_channels',
          ])
        )
        .optional(),
      language: z.enum(['hi', 'en']).default('hi'),
      voiceProvider: z
        .enum(['mithi_v2_flash', 'edge_neural_swara', 'edge_neural_madhur', 'google_tts', 'piper_local', 'espeak_ng'])
        .default('edge_neural_swara'),
      voiceSpeed: z.number().min(0.7).max(1.4).default(1.15),
      sampleText: z.string().max(600).optional(),
      videoFormat: z.enum(['vertical', 'landscape', 'square']).default('vertical'),
      themeName: z.string().optional(),
      templateId: z.enum(TEMPLATE_IDS).optional(),
      animationPresetId: z.enum(ANIMATION_IDS).optional(),
      frameStyle: z
        .enum(['temple_toran', 'nakshatra_chakra', 'sacred_yantra', 'surya_chandra', 'navagraha_stars', 'editorial_luxe'])
        .optional(),
      watermarkEnabled: z.boolean().optional(),
      watermarkPosition: z.enum(['top_left', 'top_right', 'bottom_left', 'bottom_right', 'center_subtle']).optional(),
      watermarkOpacity: z.number().min(0.1).max(1.0).optional(),
      watermarkScale: z.enum(['small', 'medium', 'large']).optional(),
      logoAssetId: z.number().int().nullable().optional(),
      verifyLiveSocial: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid system diagnostic configuration.', details: parsed.error.flatten() });
      return;
    }

    const db = getAppDb();
    const designPrefs = await getResolvedDesignPreferences(db);
    const resolvedTemplate = resolveVideoTemplate(
      parsed.data.templateId || parsed.data.themeName || resolveDefaultTemplateForFormat(designPrefs, parsed.data.videoFormat)
    );
    const resolvedAnim = resolveAnimationPreset(parsed.data.animationPresetId || designPrefs.currentAnimationId);
    const report = await runDiagnosticSuite(db, {
      ...parsed.data,
      themeName: resolvedTemplate.name,
      templateId: resolvedTemplate.id,
      animationPresetId: resolvedAnim.id,
      frameStyle: parsed.data.frameStyle as FrameStyleId | undefined,
      voiceProvider: parsed.data.voiceProvider as VoiceProviderId,
    });
    await recordAuditLog(req.user!.id, 'SYSTEM_DIAGNOSTIC_RUN', 'diagnostics', 'suite', {
      overallOk: report.overallOk,
      testsCount: report.results.length,
    });
    res.json(report);
  });

  // ---------------- SEPARATE IMAGE & CAROUSEL STUDIO ----------------
  router.get('/carousels/themes', (_req, res) => {
    res.json({ themes: CAROUSEL_THEMES });
  });

  router.get('/carousels', async (req, res) => {
    const db = getAppDb();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    const rawBrandId = req.query.brandGroupId;
    const brandGroupId = rawBrandId ? Number(rawBrandId) : undefined;
    const items = await listCarouselDecks(db, {
      limit,
      brandGroupId: brandGroupId && Number.isInteger(brandGroupId) && brandGroupId > 0 ? brandGroupId : undefined,
      date: typeof req.query.date === 'string' ? req.query.date : undefined,
      language: typeof req.query.language === 'string' ? req.query.language : undefined,
      contentType: typeof req.query.contentType === 'string' ? req.query.contentType : undefined,
    });
    res.json({ items });
  });

  router.post('/carousels/generate', async (req: AuthedRequest, res) => {
    const schema = z.object({
      date: z.string().optional(),
      locationId: z.string().optional(),
      mediaType: z.enum(['image', 'carousel']).default('carousel'),
      contentType: z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry']),
      signOrNumber: z.string().optional(),
      language: z.enum(['hi', 'en', 'common']).default('hi'),
      format: z.enum(['4:5', '1:1', '16:9']).default('4:5'),
      themeId: z.string().min(2).max(64).default('vedic_broadcast_reel'),
      knowledgeEntryKey: z.string().optional(),
      brandGroupId: z.number().int().positive().nullable().optional(),
      generationReason: z.string().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid carousel configuration.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const loc = await getLocationById(db, parsed.data.locationId);
    const dateStr = parsed.data.date || getTodayInTimezone(loc.timezone);
    try {
      const deck = await generateCarouselOrImageDeck(db, {
        ...parsed.data,
        date: dateStr,
        locationId: loc.id,
        contentType: parsed.data.contentType as CarouselContentType,
        language: parsed.data.language as CarouselLanguage,
        format: parsed.data.format as CarouselFormatId,
        themeId: parsed.data.themeId as CarouselThemeId,
        brandGroupId: parsed.data.brandGroupId ?? null,
        generationSource: 'manual_studio',
        generationReason:
          parsed.data.generationReason ||
          `Manual generation in Carousel Studio (${parsed.data.mediaType} · ${parsed.data.contentType} · ${parsed.data.language.toUpperCase()})`,
      });
      await recordAuditLog(req.user!.id, 'CAROUSEL_GENERATED', 'image_carousels', String(deck.id), {
        mediaType: deck.mediaType,
        contentType: deck.contentType,
        language: deck.language,
        slideCount: deck.slideCount,
        brandGroupId: parsed.data.brandGroupId ?? null,
      });
      res.status(201).json({ deck });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Carousel generation failed.' });
    }
  });

  router.post('/carousels/batch', async (req: AuthedRequest, res) => {
    const schema = z.object({
      date: z.string().optional(),
      locationId: z.string().optional(),
      languages: z.array(z.enum(['hi', 'en', 'common'])).min(1).default(['hi', 'en', 'common']),
      themeId: z.string().min(2).max(64).optional(),
      includePanchang: z.boolean().default(true),
      includeRashifalDigest: z.boolean().default(true),
      includeNumerologyDigest: z.boolean().default(true),
      includeKnowledge: z.boolean().default(true),
      autoQueueMatching: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid carousel batch configuration.' });
      return;
    }
    const db = getAppDb();
    const loc = await getLocationById(db, parsed.data.locationId);
    const dateStr = parsed.data.date || getTodayInTimezone(loc.timezone);
    const decks = await generateDailyCarouselBatch(db, {
      ...parsed.data,
      date: dateStr,
      locationId: loc.id,
      languages: parsed.data.languages as CarouselLanguage[],
      themeId: parsed.data.themeId as CarouselThemeId | undefined,
    });
    let queuedCount = 0;
    if (parsed.data.autoQueueMatching) {
      for (const deck of decks) {
        const q = await queueDeckToMatchingAccounts(db, { deckId: deck.id, dateIst: dateStr });
        queuedCount += q.scheduledCount;
      }
    }
    res.status(201).json({ decksCount: decks.length, queuedCount, decks });
  });

  router.get('/carousels/:deckKey/slide/:slideIndex', async (req, res) => {
    const slideIndex = Number(req.params.slideIndex);
    if (!Number.isInteger(slideIndex) || slideIndex < 1) {
      res.status(400).json({ error: 'Invalid slide index.' });
      return;
    }
    const db = getAppDb();
    const safePath = await getCarouselSlidePath(db, req.params.deckKey, slideIndex);
    if (!safePath) {
      res.status(404).json({ error: 'Slide PNG not found.' });
      return;
    }
    res.sendFile(safePath);
  });

  router.post('/carousels/:id/approval', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid carousel ID.' });
      return;
    }
    const schema = z.object({ approvalStatus: z.enum(['pending_review', 'approved', 'rejected']) });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid approval status.' });
      return;
    }
    const db = getAppDb();
    const info = await db.run(`UPDATE image_carousels SET approval_status = ? WHERE id = ?`, parsed.data.approvalStatus, id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Carousel deck not found.' });
      return;
    }
    await recordAuditLog(req.user!.id, 'CAROUSEL_APPROVAL_UPDATED', 'image_carousels', String(id), {
      approvalStatus: parsed.data.approvalStatus,
    });
    res.json({ ok: true, id, approvalStatus: parsed.data.approvalStatus });
  });

  router.delete('/carousels/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid carousel ID.' });
      return;
    }
    const result = await deleteCarouselDeckById(getAppDb(), id);
    if (!result.deleted) {
      res.status(404).json({ error: 'Carousel deck not found.' });
      return;
    }
    await recordAuditLog(req.user!.id, 'CAROUSEL_DELETED', 'image_carousels', String(id), {
      brandGroupId: result.brandGroupId,
      deletedQueueItems: result.deletedQueueItems,
    });
    res.json({ ok: true, id, deletedQueueItems: result.deletedQueueItems });
  });

  // ---------------- KNOWLEDGE LIBRARY (CURATED, ZERO AI) ----------------
  router.get('/knowledge', async (_req, res) => {
    const db = getAppDb();
    const rows = await db.all<Record<string, unknown> & { slides_json: string; hashtags_json: string }>(
      `SELECT * FROM knowledge_entries ORDER BY topic_category ASC, language ASC, id ASC`
    );
    res.json({
      entries: rows.map((r) => ({
        ...r,
        slides: JSON.parse(r.slides_json || '[]'),
        hashtags: JSON.parse(r.hashtags_json || '[]'),
      })),
    });
  });

  router.post('/knowledge', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      entryKey: z.string().min(3).max(80),
      topicCategory: z.enum(['panchang', 'nakshatra', 'planets', 'houses', 'yoga', 'muhurat', 'remedy', 'numerology']),
      language: z.enum(['hi', 'en', 'common']),
      title: z.string().min(3).max(160),
      subtitle: z.string().max(180).optional().default(''),
      slides: z
        .array(
          z.object({
            badge: z.string().min(1).max(40),
            heading: z.string().min(2).max(120),
            body: z.string().min(5).max(500),
            keyPoint: z.string().max(120).optional(),
          })
        )
        .min(1)
        .max(10),
      caption: z.string().max(1000).optional().default(''),
      hashtags: z.array(z.string()).max(15).optional().default([]),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid knowledge entry.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const d = parsed.data;
    await db.run(
      `INSERT INTO knowledge_entries (entry_key, topic_category, language, title, subtitle, slides_json, caption, hashtags_json, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT(entry_key) DO UPDATE SET
         topic_category = excluded.topic_category,
         language = excluded.language,
         title = excluded.title,
         subtitle = excluded.subtitle,
         slides_json = excluded.slides_json,
         caption = excluded.caption,
         hashtags_json = excluded.hashtags_json`,
      d.entryKey.trim(),
      d.topicCategory,
      d.language,
      d.title.trim(),
      d.subtitle.trim(),
      JSON.stringify(d.slides),
      d.caption.trim(),
      JSON.stringify(d.hashtags)
    );
    res.status(201).json({ ok: true, entryKey: d.entryKey });
  });

  // ---------------- PER-BRAND ISOLATED STUDIO & ASSETS ----------------
  router.get('/social/brand-groups/:id/studio', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid Brand ID.' });
      return;
    }
    const db = getAppDb();
    const groups = await listBrandGroups(db);
    const brandGroup = groups.find((g) => g.id === id);
    if (!brandGroup) {
      res.status(404).json({ error: 'Brand not found.' });
      return;
    }
    const baseTemplates = TEMPLATE_LIST.filter((t) => KEPT_LORD_KEY_SET.has(t.deityKey)).map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      hindiName: t.hindiName,
      deityKey: t.deityKey,
      deityName: t.deityName,
      isLightTheme: t.colors.isLightTheme,
      palette: {
        bgPrimary: t.colors.bgPrimary,
        bgSecondary: t.colors.bgSecondary,
        surfaceCard: t.colors.surfaceCard,
        borderPrimary: t.colors.borderPrimary,
        accent: t.colors.accent,
        textHeading: t.colors.textHeading,
        textMuted: t.colors.textMuted,
      },
    }));
    const tplMap = new Map(baseTemplates.map((t) => [t.id, t]));
    const [rawDesigns, allProfiles, autoCfg, identity, readiness, hooks] = await Promise.all([
      listBrandDesigns(db, id),
      listSocialProfiles(db),
      getAutopilotConfig(db),
      getBrandIdentityForGroup(db, id),
      getBrandReadinessSummary(db, id),
      listBrandHooks(db, id, { limit: 2500 }),
    ]);
    const designs = rawDesigns.map((d) => {
      const base = tplMap.get(d.templateId as VideoTemplateId);
      const fallbackTpl = resolveVideoTemplate(d.templateId as VideoTemplateId);
      return {
        ...d,
        code: base?.code || fallbackTpl.code,
        deityName: base?.deityName || fallbackTpl.deityName,
        palette: base?.palette || {
          bgPrimary: fallbackTpl.colors.bgPrimary,
          bgSecondary: fallbackTpl.colors.bgSecondary,
          surfaceCard: fallbackTpl.colors.surfaceCard,
          borderPrimary: fallbackTpl.colors.borderPrimary,
          accent: fallbackTpl.colors.accent,
          textHeading: fallbackTpl.colors.textHeading,
          textMuted: fallbackTpl.colors.textMuted,
        },
      };
    });
    const linkedProfiles = allProfiles.filter((p) => p.brandGroupId === id);
    res.json({
      brandGroup,
      identity,
      readiness,
      designs,
      hooks,
      baseTemplates,
      linkedProfiles,
      autopilotSummary: {
        windowStartIst: autoCfg.windowStartIst,
        windowEndIst: autoCfg.windowEndIst,
        requireManualApproval: autoCfg.requireManualApproval,
      },
    });
  });

  router.post('/social/brand-groups/:id/test-generate', async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid Brand ID.' });
      return;
    }
    const schema = z.object({
      mediaType: z.enum(['video', 'carousel', 'image']).default('video'),
      contentType: z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry']).optional(),
      language: z.enum(['hi', 'en']).optional(),
      templateId: z.string().max(80).optional(),
      rashiMode: z.enum(['single', 'triple']).optional(),
      signOrNumber: z.string().max(64).optional(),
      tripleSigns: z.array(z.string().max(32)).max(3).optional(),
      batchIndex: z.number().int().min(0).max(3).optional(),
      videoFormat: z.enum(['vertical', 'landscape', 'square']).optional(),
      carouselFormat: z.enum(['4:5', '1:1', '16:9']).optional(),
      date: z.string().optional(),
      locationId: z.string().optional(),
      renderMp4: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Brand Test Lab parameters.', details: parsed.error.flatten() });
      return;
    }
    try {
      const result = await runBrandTestGeneration(getAppDb(), id, {
        ...parsed.data,
        userId: req.user?.id,
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Brand test generation failed.';
      res.status(400).json({ error: msg });
    }
  });

  router.post('/social/brand-groups/:id/designs', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      templateId: z.string().min(1),
      displayName: z.string().max(120).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid brand design payload.' });
      return;
    }
    try {
      const db = getAppDb();
      const design = await addBrandDesign(db, id, parsed.data);
      res.status(201).json({ design, readiness: await getBrandReadinessSummary(db, id) });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Could not add brand design.' });
    }
  });

  router.post('/social/brand-groups/:id/designs/import-pack', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      preset: z.enum(['all372', 'expansion300', 'all72', 'light36', 'dark36', 'lord']),
      lordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid starter design pack option.' });
      return;
    }
    try {
      const db = getAppDb();
      const result = await importBrandDesignPack(db, id, parsed.data.preset, parsed.data.lordKey as KeptLordKey | 'all' | undefined);
      await recordAuditLog(req.user!.id, 'BRAND_DESIGN_PACK_IMPORTED', 'brand_designs', String(id), {
        preset: parsed.data.preset,
        added: result.added,
      });
      res.json({
        ok: true,
        ...result,
        designs: await listBrandDesigns(db, id),
        readiness: await getBrandReadinessSummary(db, id),
      });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand not found.' });
    }
  });

  router.patch('/social/brand-groups/:id/designs/:designKey', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const designKey = decodeURIComponent(req.params.designKey);
    const schema = z.object({
      displayName: z.string().min(1).max(120).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid design update.' });
      return;
    }
    try {
      const db = getAppDb();
      const design = await updateBrandDesign(db, id, designKey, parsed.data);
      res.json({ design, readiness: await getBrandReadinessSummary(db, id) });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand design not found.' });
    }
  });

  router.delete('/social/brand-groups/:id/designs', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const db = getAppDb();
    const removed = await clearBrandDesigns(db, id);
    await recordAuditLog(req.user!.id, 'BRAND_DESIGNS_CLEARED', 'brand_designs', String(id), { removed });
    res.json({ ok: true, removed, readiness: await getBrandReadinessSummary(db, id) });
  });

  router.delete('/social/brand-groups/:id/designs/:designKey', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const designKey = decodeURIComponent(req.params.designKey);
    const db = getAppDb();
    await deleteBrandDesign(db, id, designKey);
    res.json({ ok: true, readiness: await getBrandReadinessSummary(db, id) });
  });

  router.get('/social/brand-groups/:id/hooks', async (req, res) => {
    const id = Number(req.params.id);
    const lang = req.query.language === 'hi' || req.query.language === 'en' ? req.query.language : undefined;
    const category =
      req.query.category === 'hook' ||
      req.query.category === 'reel_hook_3rashi' ||
      req.query.category === 'opening_hook'
        ? req.query.category
        : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(5000, Math.floor(rawLimit)) : 2500;
    const db = getAppDb();
    res.json({
      hooks: await listBrandHooks(db, id, { language: lang, category, search, limit }),
      readiness: await getBrandReadinessSummary(db, id),
    });
  });

  router.post('/social/brand-groups/:id/hooks', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      text: z.string().min(6).max(600),
      language: z.enum(['hi', 'en']).default('hi'),
      category: z.enum(['hook', 'reel_hook_3rashi', 'opening_hook']).default('hook'),
      sentiment: z.enum(['positive', 'neutral', 'cautious']).default('neutral'),
      cooldownDays: z.number().int().min(1).max(90).default(14),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid brand hook payload (minimum 6 characters).' });
      return;
    }
    try {
      const db = getAppDb();
      const hook = await createBrandHook(db, id, parsed.data);
      res.status(201).json({ hook, readiness: await getBrandReadinessSummary(db, id) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not create brand hook.' });
    }
  });

  router.post('/social/brand-groups/:id/hooks/import-starter', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      pack: z.enum(['rashifal', 'panchang', 'numerology', 'both', 'rashifal_3rashi', 'opening_hooks', 'all_starters']),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid starter hook pack.' });
      return;
    }
    try {
      const db = getAppDb();
      const result = await importStarterHooksForBrand(db, id, parsed.data.pack);
      await recordAuditLog(req.user!.id, 'BRAND_STARTER_HOOKS_IMPORTED', 'phrases', String(id), {
        pack: parsed.data.pack,
        added: result.added,
      });
      res.json({
        ok: true,
        ...result,
        hooks: await listBrandHooks(db, id, { limit: 600 }),
        readiness: await getBrandReadinessSummary(db, id),
      });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand not found.' });
    }
  });

  router.post('/social/brand-groups/:id/hooks/bulk', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      lines: z.array(z.string().min(1).max(600)).min(1).max(500),
      language: z.enum(['hi', 'en']).default('hi'),
      category: z.enum(['hook', 'reel_hook_3rashi']).default('hook'),
      sentiment: z.enum(['positive', 'neutral', 'cautious']).default('neutral'),
      cooldownDays: z.number().int().min(1).max(90).default(14),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide at least 1 hook line (max 500 per import).' });
      return;
    }
    try {
      const db = getAppDb();
      const result = await bulkImportBrandHooks(db, id, parsed.data);
      await recordAuditLog(req.user!.id, 'BRAND_HOOKS_BULK_IMPORTED', 'phrases', String(id), result);
      res.json({
        ok: true,
        ...result,
        hooks: await listBrandHooks(db, id, { limit: 600 }),
        readiness: await getBrandReadinessSummary(db, id),
      });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand not found.' });
    }
  });

  router.patch('/social/brand-groups/:id/hooks/:hookId', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const hookId = Number(req.params.hookId);
    const schema = z.object({
      text: z.string().min(6).max(600).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid brand hook update.' });
      return;
    }
    try {
      const db = getAppDb();
      const hook = await updateBrandHook(db, id, hookId, parsed.data);
      res.json({ hook, readiness: await getBrandReadinessSummary(db, id) });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand hook not found.' });
    }
  });

  router.delete('/social/brand-groups/:id/hooks', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const db = getAppDb();
    const removed = await clearBrandHooks(db, id);
    await recordAuditLog(req.user!.id, 'BRAND_HOOKS_CLEARED', 'phrases', String(id), { removed });
    res.json({ ok: true, removed, readiness: await getBrandReadinessSummary(db, id) });
  });

  router.delete('/social/brand-groups/:id/hooks/:hookId', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const hookId = Number(req.params.hookId);
    const db = getAppDb();
    await deleteBrandHook(db, id, hookId);
    res.json({ ok: true, readiness: await getBrandReadinessSummary(db, id) });
  });

  // ---------------- UNIFIED BRAND WORKSPACE APIS ----------------
  router.get('/brands/summary', async (_req, res) => {
    const db = getAppDb();
    res.json(await getBrandsSummary(db));
  });

  router.get('/brands/:id/dashboard', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid Brand ID.' });
      return;
    }
    const payload = await getBrandDashboard(getAppDb(), id);
    if (!payload) {
      res.status(404).json({ error: 'Brand not found.' });
      return;
    }
    res.json(payload);
  });

  router.get('/brands/:id/content', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid Brand ID.' });
      return;
    }
    const rawKind = typeof req.query.kind === 'string' ? req.query.kind : 'all';
    const kind = (['all', 'video', 'image', 'carousel', 'script'].includes(rawKind) ? rawKind : 'all') as
      | 'all'
      | 'video'
      | 'image'
      | 'carousel'
      | 'script';
    const limit = Math.min(120, Math.max(10, Number(req.query.limit) || 60));
    try {
      res.json(await getBrandUnifiedContent(getAppDb(), id, { kind, limit }));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand not found.' });
    }
  });

  router.post('/brands/:id/content/clear-failed', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid Brand ID.' });
      return;
    }
    const queueOnly = Boolean(req.body && typeof req.body === 'object' && req.body.queueOnly === true);
    try {
      const result = await clearBrandFailedItems(getAppDb(), id, { queueOnly });
      await recordAuditLog(req.user!.id, 'BRAND_FAILED_CONTENT_CLEARED', 'brand_groups', String(id), {
        ...result,
        queueOnly,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand not found.' });
    }
  });

  router.post('/brands/:id/logo', requireAdmin, upload.single('logo'), async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid Brand ID.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Valid logo image (.png, .jpg, .jpeg, .webp) is required.' });
      return;
    }
    const tmpPath = req.file.path;
    try {
      const db = getAppDb();
      const brand = await db.get<{ id: number; name: string }>(`SELECT id, name FROM brand_groups WHERE id = ?`, id);
      if (!brand) {
        res.status(404).json({ error: 'Brand not found.' });
        return;
      }
      const saved = await saveUploadedBrandLogo(db, {
        tempFilePath: tmpPath,
        originalName: req.file.originalname,
        title: `${brand.name} Logo`,
        activateAsDefault: false,
      });
      await db.run(`UPDATE brand_groups SET logo_asset_id = ? WHERE id = ?`, saved.id, id);
      await recordAuditLog(req.user!.id, 'BRAND_LOGO_UPLOADED', 'brand_groups', String(id), {
        logoAssetId: saved.id,
      });
      res.status(201).json({ ok: true, brandId: id, logoAssetId: saved.id, logo: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Brand logo upload failed.' });
    } finally {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  });

  // ---------------- BRAND SETS (MAIN IDs: dashamargrashifal, etc.) ----------------
  router.get('/social/brand-groups', async (_req, res) => {
    const db = getAppDb();
    res.json({ brandGroups: await listBrandGroups(db) });
  });

  router.post('/social/brand-groups', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      name: z.string().min(1).max(80),
      description: z.string().max(400).optional(),
      defaultSchedule: z
        .object({
          windowStartIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
          windowEndIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
          dailyPostTarget: z.number().int().min(1).max(20).optional(),
          timezone: z.string().max(64).optional(),
        })
        .optional(),
      languageScope: z.enum(['hi', 'en', 'common']).default('hi'),
      contentTypes: z.array(z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry'])).min(1).default(['panchang', 'rashifal', 'numerology', 'knowledge']),
      signMode: z.enum(['top3', 'all12', 'triple4', 'none']).default('triple4'),
      videoFormat: z.enum(['vertical', 'landscape', 'square']).default('vertical'),
      voiceProvider: z.string().max(64).optional(),
      includeVideos: z.boolean().default(true),
      includeCarousels: z.boolean().default(true),
      includeImages: z.boolean().default(true),
      isEnabled: z.boolean().default(true),
      autoGenerateEnabled: z.boolean().optional(),
      autoPostEnabled: z.boolean().optional(),
      brandWordmark: z.string().max(48).optional(),
      handleLabel: z.string().max(48).optional(),
      websiteLabel: z.string().max(64).optional(),
      ctaTagline: z.string().max(120).optional(),
      ctaSubscribeLabel: z.string().max(120).optional(),
      ctaSubscribeSub: z.string().max(120).optional(),
      hashtagBase: z.string().max(48).optional(),
      rotationPool: z.enum(['all', 'light', 'dark', 'lord']).optional(),
      rotationLordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
      avoidSameDayRepeats: z.boolean().optional(),
      avoidPrevDayStreak: z.boolean().optional(),
      starterDesignPreset: z.enum(['none', 'all72', 'light36', 'dark36', 'lord']).optional(),
      starterLordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
      starterHookPack: z
        .enum(['none', 'rashifal', 'panchang', 'numerology', 'both', 'rashifal_3rashi', 'opening_hooks', 'all_starters'])
        .optional(),
      notes: z.string().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Brand details.', details: parsed.error.flatten() });
      return;
    }
    try {
      const brandGroup = await upsertBrandGroup(getAppDb(), parsed.data);
      await recordAuditLog(req.user!.id, 'BRAND_GROUP_CREATED', 'brand_groups', String(brandGroup.id), {
        name: brandGroup.name,
        handleLabel: brandGroup.handleLabel,
      });
      res.status(201).json({ brandGroup });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Could not create Brand.' });
    }
  });

  router.put('/social/brand-groups/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      name: z.string().min(1).max(80),
      description: z.string().max(400).optional(),
      defaultSchedule: z
        .object({
          windowStartIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
          windowEndIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
          dailyPostTarget: z.number().int().min(1).max(20).optional(),
          timezone: z.string().max(64).optional(),
        })
        .optional(),
      languageScope: z.enum(['hi', 'en', 'common']).default('hi'),
      contentTypes: z.array(z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry'])).min(1).default(['panchang', 'rashifal', 'numerology', 'knowledge']),
      signMode: z.enum(['top3', 'all12', 'triple4', 'none']).default('triple4'),
      videoFormat: z.enum(['vertical', 'landscape', 'square']).default('vertical'),
      voiceProvider: z.string().max(64).optional(),
      includeVideos: z.boolean().default(true),
      includeCarousels: z.boolean().default(true),
      includeImages: z.boolean().default(true),
      isEnabled: z.boolean().default(true),
      autoGenerateEnabled: z.boolean().optional(),
      autoPostEnabled: z.boolean().optional(),
      brandWordmark: z.string().max(48).optional(),
      handleLabel: z.string().max(48).optional(),
      websiteLabel: z.string().max(64).optional(),
      ctaTagline: z.string().max(120).optional(),
      ctaSubscribeLabel: z.string().max(120).optional(),
      ctaSubscribeSub: z.string().max(120).optional(),
      hashtagBase: z.string().max(48).optional(),
      rotationPool: z.enum(['all', 'light', 'dark', 'lord']).optional(),
      rotationLordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
      avoidSameDayRepeats: z.boolean().optional(),
      avoidPrevDayStreak: z.boolean().optional(),
      notes: z.string().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Brand update.', details: parsed.error.flatten() });
      return;
    }
    try {
      const brandGroup = await upsertBrandGroup(getAppDb(), { ...parsed.data, id });
      res.json({ brandGroup });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Could not update Brand.' });
    }
  });

  router.patch('/social/brand-groups/:id/controls', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      autoGenerateEnabled: z.boolean().optional(),
      autoPostEnabled: z.boolean().optional(),
      pauseAll: z.boolean().optional(),
      cancelPendingRenders: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid control update.' });
      return;
    }
    try {
      const db = getAppDb();
      const brandGroup = await setBrandGroupControls(db, id, parsed.data);
      let cancelledRenders = 0;
      if (parsed.data.cancelPendingRenders || parsed.data.autoGenerateEnabled === false || parsed.data.pauseAll === true) {
        cancelledRenders = (await cancelBrandBatchJobs(db, id)).cancelledCount;
      }
      res.json({ brandGroup, cancelledRenders });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Brand not found.' });
    }
  });

  router.delete('/social/brand-groups/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    await deleteBrandGroup(getAppDb(), id);
    await recordAuditLog(req.user!.id, 'BRAND_GROUP_DELETED', 'brand_groups', String(id), {});
    res.json({ ok: true });
  });

  router.post('/social/brand-groups/:id/run-pack', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid Brand ID.' });
      return;
    }
    const forceDryRun = typeof req.body?.forceDryRun === 'boolean' ? req.body.forceDryRun : undefined;
    const out = await runDailyAutopilotGeneration(getAppDb(), {
      brandGroupId: id,
      forceDryRun,
      manualTrigger: true,
    });
    res.json(out);
  });

  // ---------------- UNLIMITED MULTI-ACCOUNT SOCIAL PROFILES ----------------
  router.get('/social/profiles', async (_req, res) => {
    const db = getAppDb();
    const [profiles, brandGroups, youtubeQuota] = await Promise.all([
      listSocialProfiles(db),
      listBrandGroups(db),
      getYouTubeDailyQuotaStatus(db),
    ]);
    res.json({
      profiles,
      brandGroups,
      youtubeQuota,
    });
  });

  router.post('/social/profiles', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      platform: z.enum(['youtube', 'instagram', 'facebook', 'twitter']),
      accountLabel: z.string().min(2).max(80),
      handle: z.string().max(80).optional(),
      languageScope: z.enum(['hi', 'en', 'common']).default('hi'),
      contentTypes: z.array(z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry'])).min(1).default(['panchang', 'rashifal', 'numerology', 'knowledge']),
      allowedFormats: z.array(z.enum(['video', 'carousel', 'image'])).min(1).default(['video', 'carousel', 'image']),
      credentials: z.record(z.string(), z.string()).optional(),
      dailyCap: z.number().int().min(1).max(25).default(5),
      minIntervalMinutes: z.number().int().min(15).max(720).default(60),
      windowStartIst: z.string().regex(/^\d{2}:\d{2}$/).default('06:00'),
      windowEndIst: z.string().regex(/^\d{2}:\d{2}$/).default('20:00'),
      jitterMinutes: z.number().int().min(0).max(20).default(8),
      defaultFormat: z.enum(['vertical', 'landscape', 'square']).default('vertical'),
      isEnabled: z.boolean().default(false),
      tosComplianceAck: z.boolean().default(true),
      tokenExpiresAt: z.string().nullable().optional(),
      gcpProjectId: z.string().max(64).optional(),
      warmupEnabled: z.boolean().optional(),
      accountNiche: z.string().max(120).optional(),
      watermarkLabel: z.string().max(48).optional(),
      restDays: z.array(z.string().max(16)).max(7).optional(),
      hashtagPack: z.array(z.string().max(40)).max(15).optional(),
      ctaVariant: z.string().max(200).optional(),
      brandGroupId: z.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid social account profile.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const profile = await upsertSocialProfile(db, parsed.data);
    await recordAuditLog(req.user!.id, 'SOCIAL_PROFILE_CREATED', 'social_account_profiles', String(profile.id), {
      platform: profile.platform,
      languageScope: profile.languageScope,
    });
    res.status(201).json({ profile });
  });

  router.post('/social/profiles/bulk', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      action: z.enum(['enable', 'pause', 'reset_health', 'set_cap', 'set_gap']),
      platform: z.enum(['youtube', 'instagram', 'facebook', 'twitter']).optional(),
      accountIds: z.array(z.number().int().positive()).max(200).optional(),
      value: z.number().int().min(1).max(720).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bulk action request.', details: parsed.error.flatten() });
      return;
    }
    const result = await bulkUpdateSocialProfiles(getAppDb(), parsed.data);
    await recordAuditLog(req.user!.id, 'SOCIAL_PROFILES_BULK_UPDATED', 'social_account_profiles', parsed.data.platform || 'all', {
      action: parsed.data.action,
      value: parsed.data.value,
      updatedCount: result.updatedCount,
    });
    res.json(result);
  });

  router.put('/social/profiles/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const schema = z.object({
      platform: z.enum(['youtube', 'instagram', 'facebook', 'twitter']),
      accountLabel: z.string().min(2).max(80),
      handle: z.string().max(80).optional(),
      languageScope: z.enum(['hi', 'en', 'common']).default('hi'),
      contentTypes: z.array(z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry'])).min(1),
      allowedFormats: z.array(z.enum(['video', 'carousel', 'image'])).min(1),
      credentials: z.record(z.string(), z.string()).optional(),
      dailyCap: z.number().int().min(1).max(25),
      minIntervalMinutes: z.number().int().min(15).max(720),
      windowStartIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      windowEndIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      jitterMinutes: z.number().int().min(0).max(20).optional(),
      defaultFormat: z.enum(['vertical', 'landscape', 'square']).optional(),
      isEnabled: z.boolean().optional(),
      tosComplianceAck: z.boolean().optional(),
      tokenExpiresAt: z.string().nullable().optional(),
      gcpProjectId: z.string().max(64).optional(),
      warmupEnabled: z.boolean().optional(),
      accountNiche: z.string().max(120).optional(),
      watermarkLabel: z.string().max(48).optional(),
      restDays: z.array(z.string().max(16)).max(7).optional(),
      hashtagPack: z.array(z.string().max(40)).max(15).optional(),
      ctaVariant: z.string().max(200).optional(),
      brandGroupId: z.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile update.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    try {
      const profile = await upsertSocialProfile(db, { ...parsed.data, id });
      res.json({ profile });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Profile not found.' });
    }
  });

  router.delete('/social/profiles/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    await deleteSocialProfile(getAppDb(), id);
    res.json({ ok: true });
  });

  router.post('/social/profiles/:id/test', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const out = await verifySocialProfileConnection(getAppDb(), id);
    res.json(out);
  });

  router.post('/social/profiles/:id/reset-health', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    await resetSocialProfileHealth(getAppDb(), id);
    res.json({ ok: true });
  });

  router.post('/social/profiles/:id/clear-policy-lock', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid profile ID.' });
      return;
    }
    await clearSocialProfilePolicyLock(getAppDb(), id);
    await recordAuditLog(req.user!.id, 'SOCIAL_PROFILE_POLICY_LOCK_CLEARED', 'social_account_profiles', String(id), {});
    res.json({ ok: true });
  });

  router.post('/social/queue/deck', requireAdmin, async (req, res) => {
    const schema = z.object({
      deckId: z.number().int().positive(),
      accountIds: z.array(z.number().int().positive()).optional(),
      dateIst: z.string().optional(),
      dryRun: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid queue request.' });
      return;
    }
    const out = await queueDeckToMatchingAccounts(getAppDb(), parsed.data);
    res.json(out);
  });

  router.post('/social/queue/:id/approval', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const schema = z.object({ approvalStatus: z.enum(['pending_review', 'approved', 'rejected']) });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid approval status.' });
      return;
    }
    const db = getAppDb();
    await db.run(`UPDATE social_publish_queue SET approval_status = ? WHERE id = ?`, parsed.data.approvalStatus, id);
    res.json({ ok: true, id, approvalStatus: parsed.data.approvalStatus });
  });

  router.post('/social/queue/bulk-approve', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      brandGroupId: z.number().int().positive().optional(),
      scope: z.enum(['brand', 'all']).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    const brandGroupId = parsed.success ? parsed.data.brandGroupId : undefined;
    const db = getAppDb();
    const info = brandGroupId
      ? await db.run(
          `UPDATE social_publish_queue SET approval_status = 'approved' WHERE status = 'SCHEDULED' AND approval_status = 'pending_review' AND brand_group_id = ?`,
          brandGroupId
        )
      : await db.run(
          `UPDATE social_publish_queue SET approval_status = 'approved' WHERE status = 'SCHEDULED' AND approval_status = 'pending_review'`
        );
    await recordAuditLog(req.user!.id, 'SOCIAL_QUEUE_BULK_APPROVED', 'social_publish_queue', brandGroupId ? String(brandGroupId) : 'all', {
      approvedCount: info.changes,
      brandGroupId: brandGroupId ?? null,
    });
    res.json({ ok: true, approvedCount: info.changes, brandGroupId: brandGroupId ?? null });
  });

  // ---------------- AUTO-PILOT CONTROLS, CALENDAR, LOGS & EPHEMERIS ----------------
  router.get('/autopilot/config', async (_req, res) => {
    const db = getAppDb();
    const [cfg, youtubeQuota] = await Promise.all([getAutopilotConfig(db), getYouTubeDailyQuotaStatus(db)]);
    res.json({
      config: cfg,
      youtubeQuota,
      ephemeris: getEphemerisBackendStatus(),
      encryptionKeyEphemeral: config.socialEncryptionKeyIsEphemeral,
      publicAppUrlConfigured: Boolean(config.appUrl && config.appUrl.startsWith('https://')),
      ttsModeEnv: config.ttsMode,
    });
  });

  router.patch('/autopilot/config', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      enabled: z.boolean().optional(),
      emergencyStop: z.boolean().optional(),
      dryRun: z.boolean().optional(),
      requireManualApproval: z.boolean().optional(),
      windowStartIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      windowEndIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      generationLeadTimeIst: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      autoGenerateVideos: z.boolean().optional(),
      autoGenerateCarousels: z.boolean().optional(),
      autoGenerateImages: z.boolean().optional(),
      enabledLanguages: z.array(z.enum(['hi', 'en', 'common'])).optional(),
      enabledContentTypes: z.array(z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry'])).optional(),
      signMode: z.enum(['top3', 'all12', 'triple4', 'none']).optional(),
      ttsMode: z.enum(['local_only', 'hybrid', 'cloud_allowed']).optional(),
      youtubeDailyQuotaLimit: z.number().int().min(1600).max(1000000).optional(),
      templateRotation: z
        .object({
          enabled: z.boolean().optional(),
          pool: z.enum(['all', 'light', 'dark', 'lord']).optional(),
          lordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
          avoidSameDayRepeats: z.boolean().optional(),
          avoidPreviousDayStreak: z.boolean().optional(),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid autopilot configuration.' });
      return;
    }
    const db = getAppDb();
    const currentCfg = parsed.data.templateRotation ? await getAutopilotConfig(db) : null;
    const patchPayload = {
      ...parsed.data,
      templateRotation: parsed.data.templateRotation
        ? normalizeTemplateRotationConfig({
            ...currentCfg!.templateRotation,
            ...parsed.data.templateRotation,
          })
        : undefined,
    };
    const next = await saveAutopilotConfig(db, patchPayload);
    let updatedPendingQueueCount = 0;
    if (parsed.data.dryRun === false) {
      const upd = await db.run(
        `UPDATE social_publish_queue SET dry_run = 0 WHERE status = 'SCHEDULED' AND dry_run = 1`
      );
      updatedPendingQueueCount = upd.changes || 0;
    }
    if (parsed.data.ttsMode) {
      config.ttsMode = next.ttsMode;
    }
    await recordAuditLog(req.user!.id, 'AUTOPILOT_CONFIG_UPDATED', 'app_settings', 'autopilot', {
      ...parsed.data,
      updatedPendingQueueCount,
    });
    res.json({ config: next, ttsModeEnv: config.ttsMode, updatedPendingQueueCount });
  });

  router.post('/autopilot/emergency-stop', requireAdmin, async (req: AuthedRequest, res) => {
    const active = Boolean(req.body?.active ?? true);
    const db = getAppDb();
    const currentCfg = await getAutopilotConfig(db);
    const next = await saveAutopilotConfig(db, {
      emergencyStop: active,
      enabled: active ? false : currentCfg.enabled,
    });
    await recordAuditLog(req.user!.id, active ? 'EMERGENCY_STOP_ON' : 'EMERGENCY_STOP_OFF', 'autopilot', 'global', { active });
    res.json({ config: next });
  });

  router.post('/autopilot/run-now', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({ dateIst: z.string().optional(), forceDryRun: z.boolean().optional(), brandGroupId: z.number().int().positive().optional() });
    const parsed = schema.safeParse(req.body || {});
    const out = await runDailyAutopilotGeneration(getAppDb(), {
      dateIst: parsed.success ? parsed.data.dateIst : undefined,
      forceDryRun: parsed.success ? parsed.data.forceDryRun : undefined,
      brandGroupId: parsed.success ? parsed.data.brandGroupId : undefined,
      manualTrigger: true,
    });
    res.json(out);
  });

  router.post('/autopilot/process-queue', requireAdmin, async (req, res) => {
    const ignoreWindow = Boolean(req.body?.ignoreWindowForManualTest);
    const out = await processAutopilotQueue(getAppDb(), { limit: 10, ignoreWindowForManualTest: ignoreWindow });
    res.json(out);
  });

  router.get('/autopilot/logs', async (req, res) => {
    const limit = Math.min(300, Math.max(10, Number(req.query.limit) || 100));
    const rawBrandId = req.query.brandGroupId;
    const brandGroupId = rawBrandId ? Number(rawBrandId) : undefined;
    const rawAccountId = req.query.accountId;
    const accountId = rawAccountId ? Number(rawAccountId) : undefined;
    res.json({
      logs: await listAutomationLogs(getAppDb(), limit, {
        brandGroupId: brandGroupId && Number.isInteger(brandGroupId) && brandGroupId > 0 ? brandGroupId : undefined,
        accountId: accountId && Number.isInteger(accountId) && accountId > 0 ? accountId : undefined,
        level: typeof req.query.level === 'string' && req.query.level ? req.query.level : undefined,
        category: typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined,
      }),
    });
  });

  router.get('/autopilot/runs', async (req, res) => {
    const rawBrandId = req.query.brandGroupId;
    const brandGroupId = rawBrandId ? Number(rawBrandId) : undefined;
    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 30));
    res.json({
      runs: await listAutomationRuns(
        getAppDb(),
        limit,
        brandGroupId && Number.isInteger(brandGroupId) && brandGroupId > 0 ? brandGroupId : undefined
      ),
    });
  });

  router.get('/autopilot/calendar', async (req, res) => {
    const rawBrandId = req.query.brandGroupId;
    const brandGroupId = rawBrandId ? Number(rawBrandId) : undefined;
    res.json({
      items: await getPublishingCalendarOverview(getAppDb(), {
        brandGroupId: brandGroupId && Number.isInteger(brandGroupId) && brandGroupId > 0 ? brandGroupId : undefined,
        status: typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined,
        platform: typeof req.query.platform === 'string' && req.query.platform ? req.query.platform : undefined,
      }),
    });
  });

  router.get('/autopilot/quota', async (_req, res) => {
    res.json({ youtubeQuota: await getYouTubeDailyQuotaStatus(getAppDb()) });
  });

  router.get('/autopilot/ephemeris-status', (_req, res) => {
    res.json({ ephemeris: getEphemerisBackendStatus() });
  });

  router.post('/autopilot/ephemeris-validate', (_req, res) => {
    res.json({ validation: runEphemerisCrossValidation(new Date()) });
  });

  // ---------------- AUTOMATION SIMULATOR (STRICT DRY RUN) ----------------
  router.get('/autopilot/simulator/latest', async (_req, res) => {
    const db = getAppDb();
    const [plan, autoCfg] = await Promise.all([getLatestSimulation(db), getAutopilotConfig(db)]);
    res.json({
      plan,
      productionRotation: autoCfg.templateRotation,
      poolSummary: getRotationPoolSummary(),
    });
  });

  router.post('/autopilot/simulator/run', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      dateIst: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      locationId: z.string().optional(),
      languages: z.array(z.enum(['hi', 'en', 'common'])).min(1).max(3).optional(),
      contentTypes: z.array(z.enum(['panchang', 'rashifal', 'numerology'])).min(1).max(3).optional(),
      includeCarousels: z.boolean().optional(),
      includeImages: z.boolean().optional(),
      includeVideos: z.boolean().optional(),
      renderRealVideos: z.boolean().optional(),
      signMode: z.enum(['top3', 'triple4', 'all12', 'none']).optional(),
      rotation: z
        .object({
          enabled: z.boolean().optional(),
          pool: z.enum(['all', 'light', 'dark', 'lord']).optional(),
          lordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
          avoidSameDayRepeats: z.boolean().optional(),
          avoidPreviousDayStreak: z.boolean().optional(),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid simulation parameters.' });
      return;
    }
    try {
      const plan = await runAutomationSimulation(getAppDb(), parsed.data);
      res.json({ plan, poolSummary: getRotationPoolSummary() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Simulation failed.' });
    }
  });

  router.post('/autopilot/simulator/reroll', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      itemId: z.string().min(1).max(64),
      rotation: z
        .object({
          enabled: z.boolean().optional(),
          pool: z.enum(['all', 'light', 'dark', 'lord']).optional(),
          lordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
          avoidSameDayRepeats: z.boolean().optional(),
          avoidPreviousDayStreak: z.boolean().optional(),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid re-roll request.' });
      return;
    }
    try {
      const plan = await rerollSimulationItem(getAppDb(), parsed.data);
      res.json({ plan });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Re-roll failed.' });
    }
  });

  router.post('/autopilot/simulator/save-rotation', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      enabled: z.boolean().optional(),
      pool: z.enum(['all', 'light', 'dark', 'lord']).optional(),
      lordKey: z.enum(['all', 'ganesh', 'laxmi', 'hanuman', 'vishnu', 'brahma', 'shera_wali']).optional(),
      avoidSameDayRepeats: z.boolean().optional(),
      avoidPreviousDayStreak: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid rotation configuration.' });
      return;
    }
    const db = getAppDb();
    const currentCfg = await getAutopilotConfig(db);
    const rotation = normalizeTemplateRotationConfig({
      ...currentCfg.templateRotation,
      ...parsed.data,
    });
    const nextConfig = await saveAutopilotConfig(db, { templateRotation: rotation });
    await recordAuditLog(req.user!.id, 'ROTATION_SAVED_TO_PRODUCTION', 'app_settings', 'autopilot', { ...rotation });
    res.json({ ok: true, config: nextConfig, rotation: nextConfig.templateRotation });
  });

  router.post('/autopilot/simulator/dry-run-publish', requireAdmin, async (_req: AuthedRequest, res) => {
    try {
      const result = await simulateDryRunPublish(getAppDb());
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Dry-run publish failed.' });
    }
  });

  router.post('/autopilot/simulator/stop', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({ jobId: z.string().min(1).max(120).optional() });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid stop request.' });
      return;
    }
    const result = await stopSimulationVideoGeneration(getAppDb(), parsed.data.jobId);
    await recordAuditLog(req.user!.id, 'SIMULATOR_VIDEO_STOPPED', 'autopilot_simulator', parsed.data.jobId || 'all', {
      cancelledCount: result.cancelledCount,
      killedActiveCount: result.killedActiveCount,
    });
    res.json(result);
  });

  router.post('/autopilot/simulator/render-item', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({ itemId: z.string().min(1).max(80) });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid render request.' });
      return;
    }
    try {
      const result = await renderSingleSimulationVideo(getAppDb(), { itemId: parsed.data.itemId });
      await recordAuditLog(req.user!.id, 'SIMULATOR_SINGLE_MP4_QUEUED', 'autopilot_simulator', parsed.data.itemId, {
        jobId: result.jobId,
      });
      res.status(202).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to queue MP4 render.' });
    }
  });

  // ---------------- PHASE 1: AUTOMATION CONSOLE, AUDIT LOGS & 1:1 60-ACCOUNT FLEET SIMULATOR ----------------
  router.get('/automation/console/health-matrix', async (_req, res) => {
    res.json(await getFleetHealthMatrix(getAppDb()));
  });

  router.get('/automation/console/quota-projects', async (_req, res) => {
    res.json({ youtubeQuota: await getYouTubeDailyQuotaStatus(getAppDb()) });
  });

  router.get('/automation/console/attempts', async (req, res) => {
    const db = getAppDb();
    const q = req.query;
    const out = await listPublishAttempts(db, {
      mode: typeof q.mode === 'string' ? q.mode : undefined,
      platform: typeof q.platform === 'string' ? q.platform : undefined,
      accountId: typeof q.accountId === 'string' && q.accountId ? Number(q.accountId) : undefined,
      brandGroupId: typeof q.brandGroupId === 'string' && q.brandGroupId ? Number(q.brandGroupId) : undefined,
      status: typeof q.status === 'string' ? q.status : undefined,
      errorClass: typeof q.errorClass === 'string' ? q.errorClass : undefined,
      runId: typeof q.runId === 'string' ? q.runId : undefined,
      search: typeof q.search === 'string' ? q.search : undefined,
      limit: typeof q.limit === 'string' ? Number(q.limit) : 150,
    });
    res.json(out);
  });

  router.get('/automation/console/attempts/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid attempt ID.' });
      return;
    }
    const detail = await getAttemptWithSteps(getAppDb(), id);
    if (!detail) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }
    res.json(detail);
  });

  router.get('/automation/console/attempts-export', async (req, res) => {
    const db = getAppDb();
    const q = req.query;
    const format = typeof q.format === 'string' && q.format === 'json' ? 'json' : 'csv';
    const filters = {
      mode: typeof q.mode === 'string' ? q.mode : undefined,
      platform: typeof q.platform === 'string' ? q.platform : undefined,
      status: typeof q.status === 'string' ? q.status : undefined,
      errorClass: typeof q.errorClass === 'string' ? q.errorClass : undefined,
      runId: typeof q.runId === 'string' ? q.runId : undefined,
      search: typeof q.search === 'string' ? q.search : undefined,
      limit: 500,
    };
    if (format === 'json') {
      const data = await listPublishAttempts(db, filters);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="dashamarg-automation-audit.json"');
      res.send(JSON.stringify(data, null, 2));
      return;
    }
    const csv = await exportPublishAttemptsCsv(db, filters);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="dashamarg-automation-audit.csv"');
    res.send(csv);
  });

  router.get('/automation/console/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);

    const onEvent = (evt: PublishAuditStreamEvent) => {
      res.write(`data: ${JSON.stringify(evt)}\n\n`);
    };
    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 20_000);

    publishAuditEvents.on('event', onEvent);
    req.on('close', () => {
      clearInterval(keepAlive);
      publishAuditEvents.off('event', onEvent);
    });
  });

  router.post('/automation/console/prune', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({ retentionDays: z.number().int().min(7).max(365).default(45) });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid retentionDays value (7-365).' });
      return;
    }
    const out = await pruneOldAuditLogs(getAppDb(), parsed.data.retentionDays);
    await recordAuditLog(req.user!.id, 'AUDIT_LOGS_PRUNED', 'publish_attempts', 'retention', {
      retentionDays: parsed.data.retentionDays,
      ...out,
    });
    res.json({ ok: true, ...out });
  });

  // ---------------- PHASE 2: WORKERS, LEASE RECOVERY & DEAD-LETTER QUEUE ----------------
  router.get('/automation/console/infrastructure', async (_req, res) => {
    res.json(await getInfrastructureStatus(getAppDb()));
  });

  router.get('/automation/console/dlq', async (req, res) => {
    const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 100;
    const limit = Number.isFinite(rawLimit) ? Math.min(250, Math.max(10, Math.floor(rawLimit))) : 100;
    const rawBrandId = typeof req.query.brandGroupId === 'string' && req.query.brandGroupId ? Number(req.query.brandGroupId) : undefined;
    const brandGroupId = rawBrandId && Number.isInteger(rawBrandId) && rawBrandId > 0 ? rawBrandId : undefined;
    res.json({ jobs: await listDeadLetterJobs(getAppDb(), limit, brandGroupId) });
  });

  router.post('/automation/console/dlq/:id/requeue', requireAdmin, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid queue job ID.' });
      return;
    }
    const ok = await requeueDeadLetterJob(getAppDb(), id);
    if (!ok) {
      res.status(404).json({ error: 'Failed job not found in dead-letter queue.' });
      return;
    }
    await recordAuditLog(req.user!.id, 'DLQ_JOB_REQUEUED', 'social_publish_queue', String(id), { queueId: id });
    res.json({ ok: true, queueId: id });
  });

  router.post('/automation/console/leases/recover', requireAdmin, async (req: AuthedRequest, res) => {
    const recovered = await recoverStaleQueueLeases(getAppDb());
    await recordAuditLog(req.user!.id, 'STALE_LEASES_RECOVERED', 'social_publish_queue', 'leases', { recovered });
    res.json({ ok: true, recovered });
  });

  // ---------------- LOCAL MEDIA RETENTION & AUTO-DELETE ----------------
  router.get('/automation/console/media-retention', async (req, res) => {
    const db = getAppDb();
    const rawDays = typeof req.query.days === 'string' && req.query.days ? Number(req.query.days) : undefined;
    const overrideDays = rawDays !== undefined && Number.isFinite(rawDays) ? rawDays : undefined;
    const [retentionCfg, usage] = await Promise.all([
      getMediaRetentionConfig(db),
      getMediaStorageUsageSummary(db, overrideDays),
    ]);
    res.json({
      config: retentionCfg,
      usage,
    });
  });

  router.put('/automation/console/media-retention', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      enabled: z.boolean().optional(),
      retentionDays: z.number().int().min(1).max(365).optional(),
      cleanGenerated: z.boolean().optional(),
      cleanCarousels: z.boolean().optional(),
      cleanAudio: z.boolean().optional(),
      cleanExports: z.boolean().optional(),
      cleanPreviews: z.boolean().optional(),
      cleanTemporary: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid media retention settings (retentionDays must be 1–365).' });
      return;
    }
    const db = getAppDb();
    const updated = await saveMediaRetentionConfig(db, parsed.data);
    await recordAuditLog(req.user!.id, 'MEDIA_RETENTION_UPDATED', 'app_settings', 'mediaRetention', { ...updated });
    res.json({
      ok: true,
      config: updated,
      usage: await getMediaStorageUsageSummary(db, updated.retentionDays),
    });
  });

  router.post('/automation/console/media-retention/cleanup', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      dryRun: z.boolean().default(false),
      overrideDays: z.number().int().min(1).max(365).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cleanup parameters.' });
      return;
    }
    const db = getAppDb();
    const result = await runMediaRetentionCleanup(db, {
      dryRun: parsed.data.dryRun,
      overrideDays: parsed.data.overrideDays,
      force: true,
    });
    if (!parsed.data.dryRun) {
      await recordAuditLog(req.user!.id, 'MEDIA_RETENTION_CLEANUP_RUN', 'storage', 'local', { ...result });
    }
    const [retentionCfg, usage] = await Promise.all([
      getMediaRetentionConfig(db),
      getMediaStorageUsageSummary(db),
    ]);
    res.json({
      ok: true,
      result,
      config: retentionCfg,
      usage,
    });
  });

  router.get('/autopilot/simulator/fleet-latest', async (_req, res) => {
    res.json({ summary: await getLatestFleetSimulation(getAppDb()) });
  });

  router.post('/autopilot/simulator/fleet-run', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      dateIst: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      fleetMode: z.enum(['virtual_80', 'virtual_60', 'real_accounts']).default('virtual_80'),
      faults: z
        .object({
          injectRateLimit429: z.boolean().optional(),
          injectMetaUsage90: z.boolean().optional(),
          injectExpiredToken: z.boolean().optional(),
          injectIgFetchTimeout: z.boolean().optional(),
          injectYoutubeQuota: z.boolean().optional(),
          injectPolicyStrike: z.boolean().optional(),
          injectCrashRecovery: z.boolean().optional(),
        })
        .optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid fleet simulation options.' });
      return;
    }
    const db = getAppDb();
    const dateIst = parsed.data.dateIst || getNowIstParts().dateIst;
    const realProfiles: EngineAccountProfile[] | undefined =
      parsed.data.fleetMode === 'real_accounts'
        ? (await listSocialProfiles(db)).map((p) => ({
            id: p.id,
            platform: p.platform,
            accountLabel: p.accountLabel,
            handle: p.handle,
            languageScope: p.languageScope,
            contentTypes: p.contentTypes,
            allowedFormats: p.allowedFormats,
            configured: p.configured,
            dailyCap: p.dailyCap,
            minIntervalMinutes: p.minIntervalMinutes,
            windowStartIst: p.windowStartIst,
            windowEndIst: p.windowEndIst,
            jitterMinutes: p.jitterMinutes,
            isEnabled: p.isEnabled,
            isPausedByHealth: p.isPausedByHealth,
            policyPaused: p.policyPaused,
            consecutiveFailures: p.consecutiveFailures,
            tosComplianceAck: p.tosComplianceAck,
            tokenExpiresAt: p.tokenExpiresAt,
            gcpProjectId: p.gcpProjectId,
            warmupEnabled: p.warmupEnabled,
            warmupStartedAt: p.warmupStartedAt,
            createdAt: p.createdAt ?? null,
            accountNiche: p.accountNiche,
            watermarkLabel: p.watermarkLabel,
            restDays: p.restDays,
            hashtagPack: p.hashtagPack,
            ctaVariant: p.ctaVariant,
            rateLimitUsagePct: p.rateLimitUsagePct,
            postsLast24h: p.postsLast24h,
            lastPublishedAt: p.lastPublishedAt,
          }))
        : undefined;

    try {
      const autoCfg = await getAutopilotConfig(db);
      const summary = await runFleetSimulation(db, {
        dateIst,
        fleetMode: parsed.data.fleetMode,
        realProfiles,
        faults: parsed.data.faults,
        templateRotation: autoCfg.templateRotation,
      });
      await recordAuditLog(req.user!.id, 'FLEET_SIMULATION_RUN', 'publish_attempts', summary.runId, {
        fleetMode: summary.fleetMode,
        totalAttempts: summary.totalAttempts,
        simulatedOk: summary.simulatedOk,
      });
      res.json({ summary });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Fleet simulation failed.' });
    }
  });

  // One-click safe Practice Mode sandbox (generates real PNG slides, zero live social API calls, zero fake DB accounts)
  router.post('/autopilot/test-run', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      contentType: z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry']).default('panchang'),
      mediaType: z.enum(['carousel', 'image']).default('carousel'),
      language: z.enum(['hi', 'en', 'common']).default('hi'),
      themeId: z.string().min(2).max(64).default('vedic_broadcast_reel'),
      date: z.string().optional(),
      locationId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Please choose valid test options.' });
      return;
    }

    const db = getAppDb();
    const d = parsed.data;
    const loc = await getLocationById(db, d.locationId);
    const istNow = getNowIstParts(new Date());
    const dateIst = d.date || istNow.dateIst;
    const auto = await getAutopilotConfig(db);

    try {
      const signOrNumber =
        d.contentType === 'rashifal'
          ? d.mediaType === 'carousel'
            ? 'all12'
            : 'mesh'
          : d.contentType === 'numerology'
            ? d.mediaType === 'carousel'
              ? 'all9'
              : 'mulank-1'
            : d.contentType === 'dosh_upay'
              ? 'dosh-auto'
              : d.contentType === 'vastu'
                ? 'vastu-auto'
                : d.contentType === 'palmistry'
                  ? 'palm-auto'
                  : undefined;

      const deck = await generateCarouselOrImageDeck(db, {
        date: dateIst,
        locationId: loc.id,
        mediaType: d.mediaType,
        contentType: d.contentType as CarouselContentType,
        signOrNumber,
        language: d.language as CarouselLanguage,
        format: '4:5',
        themeId: d.themeId as CarouselThemeId,
      });

      const realProfiles = await listSocialProfiles(db);
      const matchingReal = realProfiles.filter(
        (p) =>
          p.languageScope === d.language &&
          p.contentTypes.includes(d.contentType) &&
          p.allowedFormats.includes(d.mediaType)
      );

      const usedSamplePlan = realProfiles.length === 0;
      const simulatedTargets =
        matchingReal.length > 0
          ? matchingReal.map((p) => ({
              label: p.accountLabel,
              platform: p.platform,
              language: p.languageScope,
              dailyCap: p.dailyCap,
              postsLast24h: p.postsLast24h,
              isSample: false,
            }))
          : usedSamplePlan
            ? [
                {
                  label:
                    d.language === 'hi'
                      ? 'Instagram Hindi (Sample)'
                      : d.language === 'en'
                        ? 'Instagram English (Sample)'
                        : 'Instagram Common (Sample)',
                  platform: 'instagram',
                  language: d.language,
                  dailyCap: 5,
                  postsLast24h: 0,
                  isSample: true,
                },
                {
                  label: d.language === 'hi' ? 'Facebook Page Hindi (Sample)' : 'Facebook Page (Sample)',
                  platform: 'facebook',
                  language: d.language,
                  dailyCap: 6,
                  postsLast24h: 0,
                  isSample: true,
                },
                {
                  label: d.language === 'en' ? 'X / Twitter English (Sample)' : 'X / Twitter (Sample)',
                  platform: 'twitter',
                  language: d.language,
                  dailyCap: 6,
                  postsLast24h: 0,
                  isSample: true,
                },
              ]
            : [];

      const schedulePreview = simulatedTargets.map((target, idx) => {
        const slot = computeStaggeredIstSlot({
          dateIst,
          windowStartIst: auto.windowStartIst || '06:00',
          windowEndIst: auto.windowEndIst || '20:00',
          slotIndex: idx,
          totalSlots: Math.max(1, simulatedTargets.length),
          minIntervalMinutes: 60,
          jitterMinutes: 6,
          seedKey: `sandbox_${deck.deckKey}_${target.platform}_${idx}`,
        });
        const [hhStr, mmStr] = slot.istTime.split(':');
        const h = Number(hhStr);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return {
          ...target,
          istTime24: slot.istTime,
          istTimeDisplay: `${h12}:${mmStr} ${ampm} IST`,
          dateIst,
          withinWindow: isWithinIstWindow(new Date(slot.utcIso), auto.windowStartIst || '06:00', auto.windowEndIst || '20:00'),
        };
      });

      const duplicateFound = Boolean(
        await db.get(
          `SELECT id FROM social_publish_queue WHERE content_hash = ? AND status = 'PUBLISHED' AND dry_run = 0 LIMIT 1`,
          deck.contentHash
        )
      );

      const checks = [
        {
          id: 'window',
          title: 'Daily posting hours (India time)',
          ok: schedulePreview.length === 0 ? true : schedulePreview.every((s) => s.withinWindow),
          detail: `All planned times fall between ${auto.windowStartIst} and ${auto.windowEndIst} IST.`,
        },
        {
          id: 'duplicate',
          title: 'Fresh post check',
          ok: !duplicateFound,
          detail: duplicateFound
            ? 'This exact post was already published live before.'
            : 'Fresh content — no matching live post found.',
        },
        {
          id: 'cap',
          title: 'Daily limit safety',
          ok: schedulePreview.every((s) => s.postsLast24h < s.dailyCap),
          detail: 'Every planned account is safely under its daily limit.',
        },
        {
          id: 'practice',
          title: 'Practice Mode protection',
          ok: true,
          detail: 'Nothing was sent to Instagram, YouTube, Facebook, or X.',
        },
        {
          id: 'approval',
          title: 'Manual review setting',
          ok: true,
          detail: auto.requireManualApproval
            ? 'Review is turned ON — posts wait for your approval before publishing.'
            : 'Review is turned OFF — approved schedule posts automatically.',
        },
      ];

      await logAutomationEvent(db, {
        level: 'info',
        category: 'sandbox_test',
        message: `Test preview created: "${deck.title}" (${deck.slideCount} slide${deck.slideCount > 1 ? 's' : ''}) — zero real posts sent.`,
        details: { deckId: deck.id, usedSamplePlan, targets: schedulePreview.length },
      });

      res.status(201).json({
        deck,
        usedSamplePlan,
        hasRealAccounts: realProfiles.length > 0,
        schedulePreview,
        checks,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Test preview failed.' });
    }
  });

  // ---------------- TEST POSTING SANDBOX & LIVE VERIFICATION ----------------
  const testPostCredsSchema = z
    .object({
      igUserId: z.string().max(120).optional(),
      accessToken: z.string().max(1000).optional(),
      pageId: z.string().max(120).optional(),
      pageAccessToken: z.string().max(1000).optional(),
      clientId: z.string().max(300).optional(),
      clientSecret: z.string().max(300).optional(),
      refreshToken: z.string().max(1000).optional(),
      privacyStatus: z.enum(['unlisted', 'private', 'public']).optional(),
      apiKey: z.string().max(300).optional(),
      apiSecret: z.string().max(300).optional(),
      accessTokenSecret: z.string().max(300).optional(),
    })
    .optional();

  router.get('/test-posting/overview', async (_req, res) => {
    const db = getAppDb();
    res.json(await getTestPostingOverview(db));
  });

  router.post('/test-posting/verify', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      platform: z.enum(['instagram', 'facebook', 'youtube', 'twitter']),
      credentialSource: z.enum(['custom', 'saved']).default('custom'),
      credentials: testPostCredsSchema,
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid test verification input.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const result = await verifyTestPostingCredentials(db, parsed.data);
    await recordAuditLog(req.user!.id, 'TEST_POSTING_VERIFY', 'social_test', parsed.data.platform, {
      platform: parsed.data.platform,
      credentialSource: parsed.data.credentialSource,
      ok: result.ok,
      error: result.ok ? undefined : result.details.slice(0, 180),
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  router.post('/test-posting/meta-discover', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      userAccessToken: z.string().min(10).max(2048),
      appId: z.string().max(200).optional(),
      appSecret: z.string().max(512).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Please paste a valid Meta User Access Token.' });
      return;
    }
    const result = await discoverMetaAccounts(parsed.data);
    await recordAuditLog(req.user!.id, 'TEST_POSTING_META_DISCOVER', 'social_test', 'meta', {
      ok: result.ok,
      pagesFound: result.pages.length,
      igAccountsFound: result.pages.filter((p) => Boolean(p.instagramAccount)).length,
      upgradedToLongLived: result.upgradedToLongLived,
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  router.post('/test-posting/youtube/oauth-url', requireAdmin, (req: AuthedRequest, res) => {
    const schema = z.object({
      clientId: z.string().max(512).optional(),
      clientSecret: z.string().max(512).optional(),
      saveToVault: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid YouTube OAuth setup parameters.' });
      return;
    }
    const clientId = parsed.data.clientId?.trim() || process.env['YOUTUBE_CLIENT_ID']?.trim() || '';
    const clientSecret = parsed.data.clientSecret?.trim() || process.env['YOUTUBE_CLIENT_SECRET']?.trim() || '';
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'Enter your Google OAuth Client ID and Client Secret first (or configure YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET on the server).',
      });
      return;
    }
    const redirectUri = getRedirectUri('/auth/callback');
    const { state, nonce } = createOAuthState({
      provider: 'youtube',
      userId: req.user!.id,
      clientId,
      clientSecret,
      saveToVault: parsed.data.saveToVault,
    });
    setOAuthStateCookie(req, res, nonce);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
      access_type: 'offline',
      prompt: 'consent',
      state,
    });
    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      redirectUri,
    });
  });

  router.post('/test-posting/youtube/oauth-claim', requireAdmin, (req: AuthedRequest, res) => {
    const pending = claimPendingYouTubeResult(req.user!.id);
    if (!pending) {
      res.json({ claimed: false });
      return;
    }
    if (!pending.ok) {
      res.status(400).json({ claimed: true, ok: false, error: pending.error || 'Google authorization failed.' });
      return;
    }
    res.json({
      claimed: true,
      ok: true,
      refreshToken: pending.refreshToken,
      clientId: pending.clientId,
      clientSecret: pending.clientSecret,
      accountName: pending.accountName,
      handle: pending.handle,
      savedToVault: pending.savedToVault,
    });
  });

  router.post('/test-posting/generate', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      brandGroupId: z.number().int().positive(),
      mediaType: z.enum(['image', 'carousel', 'video']).default('carousel'),
      contentType: z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry']).optional(),
      language: z.enum(['hi', 'en']).default('hi'),
      signOrNumber: z.string().max(64).optional(),
      format: z.enum(['4:5', '1:1', '16:9', 'vertical', 'landscape', 'square']).optional(),
      date: z.string().optional(),
      locationId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid content generation input.', details: parsed.error.flatten() });
      return;
    }
    try {
      const videoFormat =
        parsed.data.format === 'landscape' || parsed.data.format === '16:9'
          ? 'landscape'
          : parsed.data.format === 'square' || parsed.data.format === '1:1'
            ? 'square'
            : 'vertical';
      const carouselFormat =
        parsed.data.format === '1:1' || parsed.data.format === 'square'
          ? '1:1'
          : parsed.data.format === '16:9' || parsed.data.format === 'landscape'
            ? '16:9'
            : '4:5';
      const generated = await runBrandTestGeneration(getAppDb(), parsed.data.brandGroupId, {
        mediaType: parsed.data.mediaType,
        contentType: parsed.data.contentType,
        language: parsed.data.language,
        signOrNumber: parsed.data.signOrNumber,
        videoFormat,
        carouselFormat,
        date: parsed.data.date,
        locationId: parsed.data.locationId,
        renderMp4: parsed.data.mediaType === 'video',
        userId: req.user?.id,
      });
      res.json(generated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Preview generation failed.' });
    }
  });

  router.post('/test-posting/run', requireAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      mode: z.enum(['dry_run', 'live_post']).default('dry_run'),
      platform: z.enum(['instagram', 'facebook', 'youtube', 'twitter']),
      credentialSource: z.enum(['custom', 'saved']).default('custom'),
      credentials: testPostCredsSchema,
      saveToVault: z.boolean().default(false),
      mediaType: z.enum(['image', 'carousel', 'video']).default('carousel'),
      brandGroupId: z.number().int().positive(),
      contentType: z.enum(['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry']).optional(),
      language: z.enum(['hi', 'en']).default('hi'),
      signOrNumber: z.string().max(64).optional(),
      format: z.enum(['4:5', '1:1', '16:9', 'vertical', 'landscape', 'square']).optional(),
      date: z.string().optional(),
      locationId: z.string().optional(),
      existingMedia: z
        .object({
          renderJobId: z.string().max(120).optional(),
          deckKey: z.string().max(160).optional(),
          slideCount: z.number().int().min(1).max(20).optional(),
          mediaType: z.enum(['image', 'carousel', 'video']),
        })
        .optional(),
      customTitle: z.string().max(200).optional(),
      customCaption: z.string().max(5000).optional(),
      customDescription: z.string().max(5000).optional(),
      customHashtags: z.string().max(1000).optional(),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid test posting request.', details: parsed.error.flatten() });
      return;
    }
    const db = getAppDb();
    const result = await runTestPostingFlow(db, {
      ...parsed.data,
      userId: req.user?.id,
    });
    await recordAuditLog(req.user!.id, 'TEST_POSTING_RUN', 'social_test', parsed.data.platform, {
      platform: parsed.data.platform,
      mode: parsed.data.mode,
      mediaType: parsed.data.mediaType,
      ok: result.ok,
      remotePostId: result.remotePostId,
      remoteUrl: result.remoteUrl,
      error: result.error?.slice(0, 180),
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  return router;
}
