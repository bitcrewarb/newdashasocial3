import 'dotenv/config';
import { getAppDb, initAppDatabase } from '../db/database';
import { closePgPool, getPgPool, isPostgresConfigured } from '../../db/index.ts';
import {
  claimDuePublishJobs,
  markPublishJobFailedPg,
  markPublishJobPublishedPg,
  markPublishJobUploadingPg,
  recordPublishAttemptPg,
  recoverExpiredPgLeases,
  releasePublishLeasePg,
  reschedulePublishJobPg,
} from '../../db/pg_queue.ts';
import { publishVideoToPlatform, validatePublishCompliance } from '../engines/social_publisher';
import {
  executeClaimedAutopilotJob,
  getAutopilotConfig,
  getFreshSocialProfileById,
  isWithinIstWindow,
} from '../services/autopilot_service';
import { classifyPublishError } from '../services/publish_audit_service';
import { workerPool } from '../services/worker_pool_service';

/**
 * Dedicated standalone worker entrypoint for decoupled PostgreSQL deployments.
 * Uses PostgreSQL `FOR UPDATE SKIP LOCKED` leasing (zero Redis).
 * Usage:
 *   WORKER_ROLE=publish npx tsx src/server/workers/entrypoint.ts
 *   WORKER_ROLE=render  npx tsx src/server/workers/entrypoint.ts
 *   WORKER_ROLE=all     npx tsx src/server/workers/entrypoint.ts
 */
const role = (process.env.WORKER_ROLE || 'publish').toLowerCase();
const pollMs = Math.max(5_000, Number(process.env.WORKER_POLL_MS || 20_000));
const workerId = `${role}_${process.pid}_${Math.random().toString(36).slice(2, 6)}`;

let shuttingDown = false;
let publishBusy = false;
let renderBusy = false;

async function runPublishCycle(): Promise<void> {
  if (publishBusy || shuttingDown) return;
  publishBusy = true;
  try {
    if (true) {
      const appDb = getAppDb();
      const recovered = await recoverExpiredPgLeases();
      if (recovered.publishRecovered > 0) {
        console.log(`[worker:${workerId}] recovered ${recovered.publishRecovered} stale Postgres publish lease(s)`);
      }

      const auto = await getAutopilotConfig(appDb);
      if (auto.emergencyStop) {
        return;
      }
      if (!isWithinIstWindow(new Date(), auto.windowStartIst, auto.windowEndIst)) {
        return;
      }

      const claimed = await claimDuePublishJobs({
        workerId,
        limit: Math.min(40, Math.max(4, Number(process.env.PUBLISH_BATCH_LIMIT || 20))),
        leaseSeconds: 300,
      });
      if (claimed.length > 0) {
        console.log(`[worker:${workerId}] claimed ${claimed.length} due publish job(s) via SKIP LOCKED`);
        const pgPool = getPgPool();
        const serialChains = new Map<string, Promise<void>>();
        const tasks: Promise<void>[] = [];

        for (const job of claimed) {
          // Multi-account jobs execute through the exact same 9-step pipeline as the main scheduler
          // (supports video, carousel, and image with caps, warmup, cooldown, rest days, similarity,
          // Meta throttle, YouTube quota, brand pause, dry-run, and DUPLICATE_RISK protection).
          if (job.account_id != null) {
            const prof = await getFreshSocialProfileById(appDb, job.account_id).catch(() => null);
            const chainKey =
              prof && prof.platform === 'youtube'
                ? `yt_proj:${prof.gcpProjectId || 'default'}`
                : `acc:${job.account_id}`;
            const prev = serialChains.get(chainKey) || Promise.resolve();
            const next = prev
              .catch(() => undefined)
              .then(() =>
                workerPool.runInLane(job.platform, async () => {
                  const outcome = await executeClaimedAutopilotJob(appDb, job, { workerId });
                  console.log(`[worker:${workerId}] job=${job.id} account=${job.account_id} outcome=${outcome}`);
                })
              );
            serialChains.set(chainKey, next);
            tasks.push(next);
            continue;
          }

          // Legacy single-account jobs (account_id IS NULL)
          const chainKey = `legacy:${job.platform}`;
          const prev = serialChains.get(chainKey) || Promise.resolve();
          const next = prev
            .catch(() => undefined)
            .then(() =>
              workerPool.runInLane(job.platform, async () => {
                const correlationId = `pgw_${job.id}_${Date.now()}`;
                try {
                  if (job.dry_run || auto.dryRun) {
                    await recordPublishAttemptPg({
                      correlationId,
                      mode: 'dry_run',
                      queueId: job.id,
                      jobId: job.job_id,
                      accountId: null,
                      platform: job.platform,
                      mediaType: job.media_type,
                      contentType: job.content_type,
                      language: job.language_scope,
                      contentHash: job.content_hash,
                      title: job.title,
                      status: 'SIMULATED_OK',
                      retryNumber: job.attempts,
                      errorMessage: 'Dry-run verified by PostgreSQL worker.',
                    });
                    await releasePublishLeasePg(job.id);
                    return;
                  }

                  const dupCheck = await pgPool.query<{ id: string }>(
                    `SELECT id::text FROM social_publish_queue
                     WHERE platform = $1 AND job_id = $2 AND status = 'PUBLISHED' AND account_id IS NULL
                     LIMIT 1`,
                    [job.platform, job.job_id]
                  );
                  if (dupCheck.rows.length > 0) {
                    const reason = 'Duplicate blocked: matching job_id is already PUBLISHED on this platform.';
                    await markPublishJobFailedPg({ queueId: job.id, errorClass: 'DUPLICATE_RISK', errorMessage: reason });
                    await recordPublishAttemptPg({
                      correlationId,
                      mode: 'live',
                      queueId: job.id,
                      jobId: job.job_id,
                      accountId: null,
                      platform: job.platform,
                      mediaType: job.media_type,
                      contentType: job.content_type,
                      language: job.language_scope,
                      contentHash: job.content_hash,
                      title: job.title,
                      status: 'SKIPPED',
                      retryNumber: job.attempts,
                      errorClass: 'DUPLICATE_RISK',
                      errorMessage: reason,
                    });
                    return;
                  }

                  const check = await validatePublishCompliance(appDb, {
                    platform: job.platform,
                    accountId: null,
                    jobId: job.job_id,
                    mediaPath: job.media_path,
                    format: job.format,
                  });
                  if (!check.allowed) {
                    if (check.retryAfterMinutes && check.retryAfterMinutes > 0) {
                      await reschedulePublishJobPg({
                        queueId: job.id,
                        delaySeconds: check.retryAfterMinutes * 60,
                        errorClass: 'RATE_LIMIT',
                        errorMessage: check.reason || 'Deferred by compliance rule.',
                      });
                    } else {
                      await pgPool.query(
                        `UPDATE social_publish_queue
                         SET status = 'SKIPPED_CAP', error_message = $2, locked_by = NULL, locked_until = NULL
                         WHERE id = $1`,
                        [job.id, (check.reason || 'Skipped by compliance rule.').slice(0, 1000)]
                      );
                    }
                    return;
                  }

                  const marked = await markPublishJobUploadingPg({ queueId: job.id, workerId });
                  if (!marked) {
                    await releasePublishLeasePg(job.id);
                    return;
                  }

                  const result = await publishVideoToPlatform(appDb, {
                    platform: job.platform,
                    accountId: null,
                    jobId: job.job_id,
                    title: job.title,
                    caption: job.caption,
                    hashtags: job.hashtags,
                    mediaPath: job.media_path,
                    format: job.format,
                  });
                  await markPublishJobPublishedPg({
                    queueId: job.id,
                    remotePostId: result.remotePostId,
                    remoteUrl: result.remoteUrl,
                  });
                  await recordPublishAttemptPg({
                    correlationId,
                    mode: 'live',
                    queueId: job.id,
                    jobId: job.job_id,
                    accountId: null,
                    platform: job.platform,
                    mediaType: job.media_type,
                    contentType: job.content_type,
                    language: job.language_scope,
                    contentHash: job.content_hash,
                    title: job.title,
                    status: 'PUBLISHED',
                    retryNumber: job.attempts + 1,
                    remotePostId: result.remotePostId,
                    remoteUrl: result.remoteUrl,
                  });
                } catch (jobErr) {
                  const msg = jobErr instanceof Error ? jobErr.message : String(jobErr);
                  const httpStatus = (jobErr as { httpStatus?: number }).httpStatus ?? null;
                  const isAmbiguousUpload =
                    (httpStatus !== null && httpStatus >= 500 && httpStatus !== 501) ||
                    /timeout|timed? out|econnreset|socket hang up|fetch failed|502|503|504/i.test(msg);

                  let attemptStatus: 'FAILED' | 'RETRYING' = 'FAILED';
                  let attemptErrorClass = 'DUPLICATE_RISK';
                  if (isAmbiguousUpload) {
                    await markPublishJobFailedPg({
                      queueId: job.id,
                      errorClass: 'DUPLICATE_RISK',
                      errorMessage: `Ambiguous upload error — verify on ${job.platform} before retrying: ${msg}`,
                    });
                  } else {
                    const classified = classifyPublishError(msg, httpStatus);
                    attemptErrorClass = classified.errorClass;
                    const nextAttempt = job.attempts + 1;
                    if (classified.retryable && nextAttempt < 3) {
                      attemptStatus = 'RETRYING';
                      await reschedulePublishJobPg({
                        queueId: job.id,
                        delaySeconds: (classified.errorClass === 'RATE_LIMIT' ? 1800 : 900) * nextAttempt,
                        errorClass: classified.errorClass,
                        errorMessage: msg,
                      });
                    } else {
                      await markPublishJobFailedPg({
                        queueId: job.id,
                        errorClass: classified.errorClass,
                        errorMessage: msg,
                      });
                    }
                  }
                  await recordPublishAttemptPg({
                    correlationId,
                    mode: job.dry_run ? 'dry_run' : 'live',
                    queueId: job.id,
                    jobId: job.job_id,
                    accountId: null,
                    platform: job.platform,
                    mediaType: job.media_type,
                    contentType: job.content_type,
                    language: job.language_scope,
                    contentHash: job.content_hash,
                    title: job.title,
                    status: attemptStatus,
                    retryNumber: job.attempts + 1,
                    errorClass: attemptErrorClass,
                    errorMessage: msg,
                  }).catch(() => undefined);
                }
              })
            );
          serialChains.set(chainKey, next);
          tasks.push(next);
        }

        await Promise.allSettled(tasks);
      }
      return;
    }
  } catch (err) {
    console.error(`[worker:${workerId}] publish cycle error:`, err instanceof Error ? err.message : String(err));
  } finally {
    publishBusy = false;
  }
}

async function runRenderCycle(): Promise<void> {
  if (renderBusy || shuttingDown) return;
  renderBusy = true;
  try {
    const recovered = await recoverExpiredPgLeases();
    if (recovered.renderRecovered > 0) {
      console.log(`[worker:${workerId}] recovered ${recovered.renderRecovered} stale Postgres render lease(s)`);
    }
    const pgPool = getPgPool();
    const pendingRes = await pgPool.query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM render_jobs WHERE status IN ('PENDING', 'QUEUED', 'RETRYING')`
    );
    const pendingCount = Number(pendingRes.rows[0]?.c || 0);
    if (pendingCount > 0) {
      // Standalone PG FFmpeg execution is intentionally not claimed here so jobs are never destroyed;
      // leave them queued for the main web app render worker.
      console.log(`[worker:${workerId}] ${pendingCount} render job(s) queued in Postgres (handled by web app render worker)`);
    }
  } catch (err) {
    console.error(`[worker:${workerId}] render cycle error:`, err instanceof Error ? err.message : String(err));
  } finally {
    renderBusy = false;
  }
}

const tick = () => {
  if (role === 'publish' || role === 'all') {
    void runPublishCycle();
  }
  if (role === 'render' || role === 'all') {
    void runRenderCycle();
  }
};

let timer: ReturnType<typeof setInterval> | null = null;
(async () => {
  if (!isPostgresConfigured()) {
    throw new Error('Standalone worker requires PostgreSQL. Set DATABASE_URL or POSTGRES_* env vars.');
  }
  await initAppDatabase();
  console.log(`[worker:${workerId}] started (role=${role}, queue=postgres_skip_locked, poll=${pollMs}ms)`);
  timer = setInterval(tick, pollMs);
  tick();
})().catch((err) => {
  console.error(`[worker:${workerId}] bootstrap error:`, err instanceof Error ? err.message : String(err));
  process.exit(1);
});

const shutdown = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  if (timer) clearInterval(timer);
  console.log(`[worker:${workerId}] shutting down gracefully`);
  try {
    await closePgPool();
  } catch {
    // ignore pool close error on exit
  }
  process.exit(0);
};

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});
