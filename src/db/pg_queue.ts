import type { Pool } from 'pg';
import { getPgPool } from './index.ts';

export type QueuePlatform = 'youtube' | 'instagram' | 'facebook' | 'twitter';

export interface ClaimedPublishJob {
  id: number;
  job_id: string;
  account_id: number | null;
  brand_group_id: number | null;
  platform: QueuePlatform;
  content_type: string;
  language_scope: string;
  media_type: 'video' | 'carousel' | 'image';
  media_path: string;
  media_paths_json: string[];
  title: string;
  caption: string;
  hashtags: string;
  format: string;
  dry_run: boolean;
  attempts: number;
  content_hash: string;
  scheduled_date_ist: string;
  locked_by: string;
  locked_until: string;
}

export interface ClaimedRenderJob {
  id: number;
  job_id: string;
  job_type: string;
  format: string;
  theme: string;
  input_manifest: Record<string, unknown>;
  retry_count: number;
  locked_by: string;
  locked_until: string;
}

/**
 * Atomically claims due social publish jobs using PostgreSQL `FOR UPDATE SKIP LOCKED`.
 * Safe to run across multiple parallel `publish-worker` containers with zero Redis.
 */
export async function claimDuePublishJobs(params: {
  workerId: string;
  platform?: QueuePlatform;
  limit?: number;
  leaseSeconds?: number;
  pool?: Pool;
}): Promise<ClaimedPublishJob[]> {
  const pool = params.pool ?? getPgPool();
  const limit = Math.min(50, Math.max(1, Math.round(params.limit ?? 12)));
  const leaseSeconds = Math.min(900, Math.max(60, Math.round(params.leaseSeconds ?? 300)));

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query<ClaimedPublishJob>(
      `WITH candidate AS (
         SELECT id
         FROM social_publish_queue
         WHERE status = 'SCHEDULED'
           AND approval_status = 'approved'
           AND scheduled_for_utc <= NOW()
           AND (next_retry_at IS NULL OR next_retry_at <= NOW())
           AND (locked_until IS NULL OR locked_until < NOW())
           AND ($1::text IS NULL OR platform = $1)
         ORDER BY scheduled_for_utc ASC, id ASC
         LIMIT $2
         FOR UPDATE SKIP LOCKED
       )
       UPDATE social_publish_queue q
       SET locked_by = $3,
           locked_until = NOW() + make_interval(secs => $4)
       FROM candidate c
       WHERE q.id = c.id
       RETURNING
         q.id, q.job_id, q.account_id, q.brand_group_id, q.platform, q.content_type, q.language_scope,
         q.media_type, q.media_path, q.media_paths_json, q.title, q.caption,
         q.hashtags, q.format, q.dry_run, q.attempts, q.content_hash,
         q.scheduled_date_ist, q.locked_by, q.locked_until`,
      [params.platform ?? null, limit, params.workerId, leaseSeconds]
    );
    await client.query('COMMIT');
    return res.rows;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[pg_queue] claimDuePublishJobs failed:', err instanceof Error ? err.message : String(err));
    throw new Error('Failed to claim scheduled publish jobs from PostgreSQL.', { cause: err });
  } finally {
    client.release();
  }
}

/**
 * Atomically claims queued video/carousel render jobs using PostgreSQL `FOR UPDATE SKIP LOCKED`.
 * Safe to run across multiple `render-worker` containers with zero Redis.
 */
export async function claimPendingRenderJobs(params: {
  workerId: string;
  limit?: number;
  leaseSeconds?: number;
  pool?: Pool;
}): Promise<ClaimedRenderJob[]> {
  const pool = params.pool ?? getPgPool();
  const limit = Math.min(10, Math.max(1, Math.round(params.limit ?? 1)));
  const leaseSeconds = Math.min(1800, Math.max(120, Math.round(params.leaseSeconds ?? 600)));

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query<ClaimedRenderJob>(
      `WITH candidate AS (
         SELECT id
         FROM render_jobs
         WHERE status IN ('PENDING', 'QUEUED', 'RETRYING')
           AND (next_retry_at IS NULL OR next_retry_at <= NOW())
           AND (locked_until IS NULL OR locked_until < NOW())
         ORDER BY created_at ASC, id ASC
         LIMIT $1
         FOR UPDATE SKIP LOCKED
       )
       UPDATE render_jobs r
       SET status = 'RUNNING',
           locked_by = $2,
           locked_until = NOW() + make_interval(secs => $3),
           started_at = COALESCE(r.started_at, NOW())
       FROM candidate c
       WHERE r.id = c.id
       RETURNING
         r.id, r.job_id, r.job_type, r.format, r.theme, r.input_manifest,
         r.retry_count, r.locked_by, r.locked_until`,
      [limit, params.workerId, leaseSeconds]
    );
    await client.query('COMMIT');
    return res.rows;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[pg_queue] claimPendingRenderJobs failed:', err instanceof Error ? err.message : String(err));
    throw new Error('Failed to claim pending render jobs from PostgreSQL.', { cause: err });
  } finally {
    client.release();
  }
}

/**
 * Releases expired leases left behind after a crashed publish or render worker.
 */
export async function recoverExpiredPgLeases(poolOverride?: Pool): Promise<{
  publishRecovered: number;
  renderRecovered: number;
}> {
  const pool = poolOverride ?? getPgPool();
  try {
    const pubUploading = await pool.query(
      `UPDATE social_publish_queue
       SET locked_by = NULL,
           locked_until = NULL,
           status = 'FAILED',
           error_class = 'DUPLICATE_RISK',
           error_message = 'Upload worker lease expired mid-upload — marked FAILED to prevent duplicate posting. Verify on the platform before retrying.'
       WHERE status = 'UPLOADING' AND locked_until IS NOT NULL AND locked_until < NOW()`
    );
    const pubScheduled = await pool.query(
      `UPDATE social_publish_queue
       SET locked_by = NULL,
           locked_until = NULL
       WHERE status != 'UPLOADING' AND locked_until IS NOT NULL AND locked_until < NOW()`
    );
    const ren = await pool.query(
      `UPDATE render_jobs
       SET locked_by = NULL,
           locked_until = NULL,
           status = CASE WHEN retry_count < 2 THEN 'RETRYING' ELSE 'FAILED' END,
           retry_count = retry_count + 1,
           error_message = 'Recovered after render worker lease expired.'
       WHERE status = 'RUNNING' AND locked_until IS NOT NULL AND locked_until < NOW()`
    );
    return {
      publishRecovered: (pubUploading.rowCount ?? 0) + (pubScheduled.rowCount ?? 0),
      renderRecovered: ren.rowCount ?? 0,
    };
  } catch (err) {
    console.error('[pg_queue] recoverExpiredPgLeases failed:', err instanceof Error ? err.message : String(err));
    throw new Error('Failed to recover expired PostgreSQL job leases.', { cause: err });
  }
}

export async function requeueFailedPublishJobPg(queueId: number, poolOverride?: Pool): Promise<boolean> {
  const pool = poolOverride ?? getPgPool();
  const res = await pool.query(
    `UPDATE social_publish_queue
     SET status = 'SCHEDULED',
         attempts = 0,
         next_retry_at = NULL,
         locked_by = NULL,
         locked_until = NULL,
         error_message = NULL,
         error_class = 'NONE'
     WHERE id = $1 AND status = 'FAILED'`,
    [queueId]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function releasePublishLeasePg(queueId: number, poolOverride?: Pool): Promise<void> {
  const pool = poolOverride ?? getPgPool();
  await pool.query(
    `UPDATE social_publish_queue SET locked_by = NULL, locked_until = NULL WHERE id = $1`,
    [queueId]
  );
}

export async function markPublishJobUploadingPg(params: {
  queueId: number;
  workerId: string;
  pool?: Pool;
}): Promise<boolean> {
  const pool = params.pool ?? getPgPool();
  const res = await pool.query(
    `UPDATE social_publish_queue
     SET status = 'UPLOADING', attempts = attempts + 1
     WHERE id = $1 AND status = 'SCHEDULED' AND locked_by = $2`,
    [params.queueId, params.workerId]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function markPublishJobPublishedPg(params: {
  queueId: number;
  remotePostId?: string | null;
  remoteUrl?: string | null;
  pool?: Pool;
}): Promise<void> {
  const pool = params.pool ?? getPgPool();
  await pool.query(
    `UPDATE social_publish_queue
     SET status = 'PUBLISHED',
         published_at = NOW(),
         remote_post_id = $2,
         remote_url = $3,
         locked_by = NULL,
         locked_until = NULL,
         error_class = 'NONE',
         error_message = NULL
     WHERE id = $1`,
    [params.queueId, params.remotePostId ?? null, params.remoteUrl ?? null]
  );
}

export async function markPublishJobFailedPg(params: {
  queueId: number;
  errorClass: string;
  errorMessage: string;
  pool?: Pool;
}): Promise<void> {
  const pool = params.pool ?? getPgPool();
  await pool.query(
    `UPDATE social_publish_queue
     SET status = 'FAILED',
         error_class = $2,
         error_message = $3,
         locked_by = NULL,
         locked_until = NULL
     WHERE id = $1`,
    [params.queueId, params.errorClass, params.errorMessage.slice(0, 1000)]
  );
}

export async function reschedulePublishJobPg(params: {
  queueId: number;
  delaySeconds: number;
  errorClass: string;
  errorMessage: string;
  pool?: Pool;
}): Promise<void> {
  const pool = params.pool ?? getPgPool();
  const safeDelay = Math.max(60, Math.min(86400, Math.round(params.delaySeconds)));
  await pool.query(
    `UPDATE social_publish_queue
     SET status = 'SCHEDULED',
         error_class = $2,
         error_message = $3,
         next_retry_at = NOW() + make_interval(secs => $4),
         locked_by = NULL,
         locked_until = NULL
     WHERE id = $1 AND status != 'PUBLISHED'`,
    [params.queueId, params.errorClass, params.errorMessage.slice(0, 1000), safeDelay]
  );
}

export async function recordPublishAttemptPg(params: {
  correlationId: string;
  mode: 'live' | 'dry_run' | 'simulation';
  queueId: number;
  jobId: string;
  accountId: number | null;
  platform: QueuePlatform;
  mediaType?: string;
  contentType?: string;
  language?: string;
  contentHash?: string;
  title?: string;
  status: 'RUNNING' | 'PUBLISHED' | 'SIMULATED_OK' | 'SKIPPED' | 'RETRYING' | 'FAILED' | 'POLICY_STOPPED';
  retryNumber: number;
  errorClass?: string;
  errorMessage?: string | null;
  remotePostId?: string | null;
  remoteUrl?: string | null;
  pool?: Pool;
}): Promise<void> {
  const pool = params.pool ?? getPgPool();
  await pool.query(
    `INSERT INTO publish_attempts (
       correlation_id, mode, queue_id, job_id, account_id, platform,
       media_type, content_type, language, content_hash, title,
       status, retry_number, error_class, error_message, remote_post_id, remote_url,
       created_at, completed_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW())`,
    [
      params.correlationId,
      params.mode,
      params.queueId,
      params.jobId,
      params.accountId,
      params.platform,
      params.mediaType || 'video',
      params.contentType || 'panchang',
      params.language || 'hi',
      params.contentHash || '',
      params.title || '',
      params.status,
      params.retryNumber,
      params.errorClass || 'NONE',
      params.errorMessage ? params.errorMessage.slice(0, 1000) : null,
      params.remotePostId ?? null,
      params.remoteUrl ?? null,
    ]
  );
}

export async function markRenderJobCompletedPg(params: {
  renderJobId: number;
  outputPath: string;
  validationReport?: Record<string, unknown> | null;
  pool?: Pool;
}): Promise<void> {
  const pool = params.pool ?? getPgPool();
  await pool.query(
    `UPDATE render_jobs
     SET status = 'COMPLETED',
         progress = 100,
         output_path = $2,
         validation_report = COALESCE($3::jsonb, validation_report),
         locked_by = NULL,
         locked_until = NULL,
         error_message = NULL,
         completed_at = NOW()
     WHERE id = $1`,
    [params.renderJobId, params.outputPath, params.validationReport ? JSON.stringify(params.validationReport) : null]
  );
}

export async function markRenderJobFailedPg(params: {
  renderJobId: number;
  errorMessage: string;
  retryable?: boolean;
  pool?: Pool;
}): Promise<void> {
  const pool = params.pool ?? getPgPool();
  await pool.query(
    `UPDATE render_jobs
     SET status = CASE WHEN $3 AND retry_count < 2 THEN 'RETRYING' ELSE 'FAILED' END,
         retry_count = retry_count + 1,
         next_retry_at = CASE WHEN $3 AND retry_count < 2 THEN NOW() + interval '120 seconds' ELSE NULL END,
         locked_by = NULL,
         locked_until = NULL,
         error_message = $2,
         completed_at = CASE WHEN $3 AND retry_count < 2 THEN NULL ELSE NOW() END
     WHERE id = $1`,
    [params.renderJobId, params.errorMessage.slice(0, 1000), Boolean(params.retryable)]
  );
}

