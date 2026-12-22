import 'dotenv/config';

import express from 'express';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { createServer as createViteServer } from 'vite';
import { config, ensureStorageDirectories } from './src/server/config';
import { logStructured } from './src/server/core/logger';

// Tune libvips memory usage for 4GB containers and prevent sharp thread explosion
sharp.cache({ memory: 24, files: 8, items: 16 });
sharp.concurrency(1);

// Prevent stray EventEmitter errors (e.g. from external TTS WebSockets) from crashing the HTTP server (502)
process.on('uncaughtException', (err) => {
  logStructured('error', 'uncaught_exception_guarded', {
    error: err instanceof Error ? err.message : String(err),
  });
});

process.on('unhandledRejection', (reason) => {
  logStructured('error', 'unhandled_rejection_guarded', {
    error: reason instanceof Error ? reason.message : String(reason),
  });
});
import { parseCookies, recordAuditLog, securityHeadersMiddleware } from './src/server/core/security';
import {
  STATE_COOKIE_NAME,
  clearOAuthStateCookie,
  consumeOAuthState,
  getRedirectUri,
  renderOAuthCallbackHtml,
  savePendingYouTubeResult,
} from './src/server/core/oauth_helpers';
import { PLATFORM_POLICIES, saveSocialAccountConfig } from './src/server/engines/social_publisher';
import { recoverExpiredPgLeases } from './src/db/pg_queue.ts';
import { closePgPool } from './src/db/index.ts';
import {
  getActiveAppDbKind,
  getAppDb,
  initAppDatabase,
  isExternalPostgresActive,
} from './src/server/db/database';
import { createApiRouter } from './src/server/api/routes';
import { recoverQueuedRenderJobs } from './src/server/services/auto_pipeline_service';
import { getAutopilotConfig } from './src/server/services/autopilot_service';
import { startAutomationScheduler } from './src/server/services/factory_service';
import { detectVoiceProviders } from './src/server/engines/voice_engine';

async function bootstrap() {
  ensureStorageDirectories();
  const db = await initAppDatabase();
  logStructured('info', 'database_engine_active', {
    engine: getActiveAppDbKind(),
    mode: isExternalPostgresActive() ? 'external_postgres' : 'embedded_dev_postgres16',
  });
  if (config.socialEncryptionKeyIsEphemeral) {
    logStructured('warn', 'ephemeral_encryption_key', {
      message: 'SOCIAL_CREDENTIALS_ENCRYPTION_KEY is not set; stored social tokens may become unreadable after restart. Set a persistent key in .env on your VPS.',
    });
  }
  if (config.ttsMode === 'local_only') {
    const providers = await detectVoiceProviders();
    const hasLocalSpeech = providers.some(
      (p) => (p.id === 'piper_local' || p.id === 'espeak_ng') && p.available
    );
    if (!hasLocalSpeech) {
      const savedTtsMode = (await getAutopilotConfig(db)).ttsMode;
      const effectiveMode = savedTtsMode === 'local_only' ? 'hybrid' : savedTtsMode;
      config.ttsMode = effectiveMode;
      logStructured('warn', 'tts_mode_fallback_no_local_binary', {
        envMode: 'local_only',
        effectiveMode,
        message: 'No local TTS binary (piper/espeak-ng) found; using hybrid TTS mode so video narration remains functional.',
      });
    }
  }
  startAutomationScheduler(() => getAppDb());

  // PostgreSQL-only worker recovery:
  // ONLY recover expired leases so active worker containers are never disrupted.
  if (isExternalPostgresActive()) {
    const recoveredPg = await recoverExpiredPgLeases();
    if (recoveredPg.publishRecovered > 0 || recoveredPg.renderRecovered > 0) {
      logStructured('warn', 'postgres_expired_leases_recovered', recoveredPg);
    }
  } else {
    // Embedded dev PostgreSQL 16 (single process): clear expired leases directly on active connection
    await db.run(
      `UPDATE social_publish_queue
       SET status = 'FAILED',
           error_class = 'DUPLICATE_RISK',
           locked_by = NULL,
           locked_until = NULL,
           error_message = 'Server restarted mid-upload — marked FAILED to prevent duplicate posting. Verify on the platform before retrying.'
       WHERE status = 'UPLOADING' AND (locked_until IS NULL OR locked_until < NOW())`
    );
    await db.run(
      `UPDATE social_publish_queue
       SET locked_by = NULL, locked_until = NULL
       WHERE status = 'SCHEDULED' AND locked_until IS NOT NULL AND locked_until < NOW()`
    );
    await db.run(
      `UPDATE render_jobs
       SET status = 'FAILED', error_message = 'Recovered stale job after server restart.', completed_at = NOW()
       WHERE status IN ('RUNNING', 'PENDING')`
    );
  }
  const orphanedTestQueued = await db.run(
    `UPDATE render_jobs
     SET status = 'FAILED', error_message = 'Server restarted before MP4 render started — please re-run Render Real MP4.', completed_at = NOW()
     WHERE status = 'QUEUED' AND job_type != 'daily_auto_video' AND (locked_until IS NULL OR locked_until < NOW())`
  );
  if (orphanedTestQueued.changes > 0) {
    logStructured('warn', 'orphaned_queued_renders_failed', { count: orphanedTestQueued.changes });
  }
  if (process.env.DISABLE_IN_PROCESS_QUEUE !== 'true') {
    const recoveredAutoRenders = await recoverQueuedRenderJobs(db);
    if (recoveredAutoRenders > 0) {
      logStructured('info', 'resumed_queued_renders_on_boot', { count: recoveredAutoRenders });
    }
  }

  const app = express();
  app.set('trust proxy', 1);
  app.use(securityHeadersMiddleware);

  // Explicit CORS allowlist (never wildcard * with credentials)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && config.allowedOrigins.length > 0 && config.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Structured HTTP request timing log
  app.use((req, res, next) => {
    if (!req.path.startsWith('/api/')) {
      next();
      return;
    }
    const start = Date.now();
    res.on('finish', () => {
      logStructured('info', 'http_request', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Versioned REST API
  app.use('/api/v1', createApiRouter());

  // Structured JSON error handler for API requests so throws never drop connections (502)
  app.use('/api/v1', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    logStructured('error', 'api_unhandled_error', { error: message });
    if (res.headersSent) return;
    res.status(500).json({ error: message });
  });

  // Root health aliases required by spec
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'dashamarg-content-factory', runtimeLlmCalls: 0 });
  });
  app.get('/ready', async (_req, res) => {
    try {
      await getAppDb().get('SELECT 1 AS ok');
      res.json({ ready: true, database: 'connected', engine: getActiveAppDbKind() });
    } catch (err) {
      res.status(503).json({ ready: false, error: err instanceof Error ? err.message : 'unavailable' });
    }
  });

  // Google YouTube OAuth 2.0 callback handler (registered both with and without trailing slash)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const cookies = parseCookies(req);
    const stateNonce = cookies[STATE_COOKIE_NAME];

    clearOAuthStateCookie(req, res);

    const pending = consumeOAuthState(state, stateNonce);
    if (error || !code || !pending) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state. Please try connecting again.'));
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: pending.clientId,
          client_secret: pending.clientSecret,
          code,
          redirect_uri: getRedirectUri('/auth/callback'),
        }),
      });
      const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
        access_token?: string;
        refresh_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(tokenJson.error_description || tokenJson.error || 'Google token exchange failed.');
      }
      if (!tokenJson.refresh_token) {
        throw new Error(
          'Google did not return a refresh token. Remove prior app access in your Google Account permissions and try again.'
        );
      }

      let accountName = 'YouTube Channel';
      let handle = '';
      try {
        const chanRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        });
        const chanJson = (await chanRes.json().catch(() => ({}))) as {
          items?: Array<{ snippet?: { title?: string; customUrl?: string } }>;
        };
        if (chanRes.ok && chanJson.items?.length) {
          accountName = chanJson.items[0].snippet?.title || accountName;
          handle = chanJson.items[0].snippet?.customUrl || accountName;
        }
      } catch {
        // Non-fatal: still return the refresh token
      }

      let savedToVault = false;
      if (pending.saveToVault) {
        const ytPolicy = PLATFORM_POLICIES.youtube;
        await saveSocialAccountConfig(getAppDb(), {
          platform: 'youtube',
          accountLabel: accountName,
          isEnabled: true,
          credentials: {
            clientId: pending.clientId,
            clientSecret: pending.clientSecret,
            refreshToken: tokenJson.refresh_token,
            privacyStatus: 'unlisted',
          },
          dailyCap: ytPolicy.recommendedDailyCap,
          minIntervalMinutes: ytPolicy.recommendedIntervalMinutes,
          defaultFormat: 'vertical',
          tosComplianceAck: true,
        });
        savedToVault = true;
      }

      savePendingYouTubeResult(pending.userId, {
        ok: true,
        refreshToken: tokenJson.refresh_token,
        clientId: pending.clientId,
        clientSecret: pending.clientSecret,
        accountName,
        handle: handle || accountName,
        savedToVault,
      });

      await recordAuditLog(pending.userId, 'TEST_POSTING_YOUTUBE_OAUTH', 'social_test', 'youtube', {
        platform: 'youtube',
        ok: true,
        savedToVault,
      });

      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'YouTube OAuth token exchange failed.';
      logStructured('error', 'youtube_oauth_callback_failed', { error: msg.slice(0, 180) });
      savePendingYouTubeResult(pending.userId, {
        ok: false,
        savedToVault: false,
        error: msg,
      });
      // Avoid 502/503/504 (intercepted by preview proxy)
      res.status(500).type('html').send(renderOAuthCallbackHtml(false, msg));
    }
  });

  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // HMR/WebSockets are disabled in middleware mode behind the preview proxy;
    // serve a minimal no-WS /@vite/client shim so CSS injection works without
    // hanging on `[vite] connecting...` or failing WebSocket reconnect loops.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const hashIdx = url.indexOf('#');
  const searchIdx = url.indexOf('?');
  const search = searchIdx >= 0 ? url.slice(searchIdx + 1, hashIdx >= 0 ? hashIdx : undefined) : '';
  const hash = hashIdx >= 0 ? url.slice(hashIdx) : '';
  return pathname + '?' + queryToInject + (search ? '&' + search : '') + hash;
}
export class ErrorOverlay extends HTMLElement {
  close() { this.remove(); }
}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const httpServer = app.listen(config.port, '0.0.0.0', () => {
    logStructured('info', 'server_started', {
      port: config.port,
      nodeEnv: config.nodeEnv,
      runtimeLlmCalls: 0,
    });
  });

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logStructured('info', 'server_shutdown_started', { signal });
    const forceExitTimer = setTimeout(() => process.exit(0), 4000);
    forceExitTimer.unref();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
    try {
      if (isExternalPostgresActive()) {
        await closePgPool();
      } else {
        await getAppDb().close();
      }
    } catch {
      // ignore close errors during teardown
    }
    clearTimeout(forceExitTimer);
    process.exit(0);
  };

  process.on('SIGTERM', () => {
    void gracefulShutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void gracefulShutdown('SIGINT');
  });
}

bootstrap().catch((err) => {
  logStructured('error', 'server_boot_failed', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
