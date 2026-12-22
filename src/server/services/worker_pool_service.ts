import type { AppDb } from '../db/app_db';
import { getMediaRetentionConfig, getMediaStorageUsageSummary } from './media_retention_service';

export type WorkerLaneName = 'render' | 'youtube' | 'facebook' | 'instagram' | 'twitter';

interface LaneState {
  lane: WorkerLaneName;
  concurrency: number;
  active: number;
  queued: number;
  completed: number;
  failed: number;
  totalLatencyMs: number;
  lastHeartbeatAt: string;
  queue: Array<() => void>;
}

export interface WorkerLaneSnapshot {
  lane: WorkerLaneName;
  concurrency: number;
  active: number;
  queued: number;
  completed: number;
  failed: number;
  avgLatencyMs: number;
  lastHeartbeatAt: string;
}

export interface DeadLetterJobRow {
  id: number;
  job_id: string;
  account_id: number | null;
  brand_group_id?: number | null;
  brand_name?: string | null;
  account_label: string | null;
  platform: string;
  media_type: string;
  title: string;
  attempts: number;
  error_class: string;
  error_message: string | null;
  scheduled_date_ist: string;
  created_at: string;
}

export interface InfrastructureSnapshot {
  workerRole: string;
  queueEngine: 'in_process_lanes' | 'postgres_skip_locked';
  databaseBackend: 'postgres_configured';
  redisConfigured: boolean;
  postgresConfigured: boolean;
  storage: {
    backend: 'local';
    autoDeleteEnabled: boolean;
    retentionDays: number;
    totalFiles: number;
    totalBytes: number;
    eligibleFiles: number;
    eligibleBytes: number;
  };
  lanes: WorkerLaneSnapshot[];
  dlqCount: number;
  leasedCount: number;
  scheduledCount: number;
}

function parseConcurrency(envKey: string, fallback: number, max = 12): number {
  const n = Number(process.env[envKey]);
  if (Number.isFinite(n) && n >= 1) {
    return Math.min(max, Math.floor(n));
  }
  return fallback;
}

class MultiLaneWorkerPool {
  private readonly lanes = new Map<WorkerLaneName, LaneState>();

  constructor() {
    const defs: Array<{ lane: WorkerLaneName; fallback: number; envKey: string; max?: number }> = [
      { lane: 'render', fallback: 1, envKey: 'RENDER_WORKER_CONCURRENCY', max: 2 },
      { lane: 'youtube', fallback: 3, envKey: 'YT_WORKER_CONCURRENCY' },
      { lane: 'facebook', fallback: 4, envKey: 'FB_WORKER_CONCURRENCY' },
      { lane: 'instagram', fallback: 3, envKey: 'IG_WORKER_CONCURRENCY' },
      { lane: 'twitter', fallback: 2, envKey: 'X_WORKER_CONCURRENCY' },
    ];
    for (const def of defs) {
      this.lanes.set(def.lane, {
        lane: def.lane,
        concurrency: parseConcurrency(def.envKey, def.fallback, def.max ?? 12),
        active: 0,
        queued: 0,
        completed: 0,
        failed: 0,
        totalLatencyMs: 0,
        lastHeartbeatAt: new Date().toISOString(),
        queue: [],
      });
    }
  }

  private pump(state: LaneState): void {
    while (state.active < state.concurrency && state.queue.length > 0) {
      const next = state.queue.shift();
      if (!next) break;
      state.queued = state.queue.length;
      state.active++;
      state.lastHeartbeatAt = new Date().toISOString();
      next();
    }
  }

  runInLane<T>(lane: WorkerLaneName, task: () => Promise<T>): Promise<T> {
    const state = this.lanes.get(lane);
    if (!state) return task();

    return new Promise<T>((resolve, reject) => {
      const runner = () => {
        const start = Date.now();
        task()
          .then((result) => {
            state.completed++;
            state.totalLatencyMs += Date.now() - start;
            resolve(result);
          })
          .catch((err) => {
            state.failed++;
            state.totalLatencyMs += Date.now() - start;
            reject(err);
          })
          .finally(() => {
            state.active = Math.max(0, state.active - 1);
            state.lastHeartbeatAt = new Date().toISOString();
            this.pump(state);
          });
      };

      state.queue.push(runner);
      state.queued = state.queue.length;
      this.pump(state);
    });
  }

  getSnapshots(): WorkerLaneSnapshot[] {
    return Array.from(this.lanes.values()).map((s) => {
      const totalDone = s.completed + s.failed;
      return {
        lane: s.lane,
        concurrency: s.concurrency,
        active: s.active,
        queued: s.queued,
        completed: s.completed,
        failed: s.failed,
        avgLatencyMs: totalDone > 0 ? Math.round(s.totalLatencyMs / totalDone) : 0,
        lastHeartbeatAt: s.lastHeartbeatAt,
      };
    });
  }
}

export const workerPool = new MultiLaneWorkerPool();

/**
 * Releases expired queue leases left behind if a worker crashed or restarted mid-job.
 */
export async function recoverStaleQueueLeases(db: AppDb): Promise<number> {
  const nowIso = new Date().toISOString();
  const info = await db.run(
    `UPDATE social_publish_queue
     SET locked_by = NULL,
         locked_until = NULL,
         status = CASE WHEN status = 'UPLOADING' THEN 'FAILED' ELSE status END,
         error_class = CASE WHEN status = 'UPLOADING' THEN 'DUPLICATE_RISK' ELSE error_class END,
         error_message = CASE
           WHEN status = 'UPLOADING'
           THEN 'Lease expired mid-upload — marked FAILED to prevent duplicate posting. Verify on the platform before retrying.'
           ELSE error_message
         END
     WHERE locked_until IS NOT NULL AND locked_until < ?`,
    nowIso
  );
  return info.changes;
}

export async function listDeadLetterJobs(db: AppDb, limit = 100, brandGroupId?: number): Promise<DeadLetterJobRow[]> {
  const safeLimit = Math.min(250, Math.max(10, Math.round(limit)));
  const where = [`q.status = 'FAILED'`];
  const args: unknown[] = [];
  if (typeof brandGroupId === 'number' && Number.isInteger(brandGroupId) && brandGroupId > 0) {
    where.push('q.brand_group_id = ?');
    args.push(brandGroupId);
  }
  return db.all<DeadLetterJobRow>(
    `SELECT q.id, q.job_id, q.account_id, q.brand_group_id, bg.name AS brand_name, p.account_label, q.platform, q.media_type,
            q.title, q.attempts, COALESCE(q.error_class, 'NONE') AS error_class,
            q.error_message, q.scheduled_date_ist, q.created_at
     FROM social_publish_queue q
     LEFT JOIN social_account_profiles p ON p.id = q.account_id
     LEFT JOIN brand_groups bg ON bg.id = q.brand_group_id
     WHERE ${where.join(' AND ')}
     ORDER BY q.id DESC
     LIMIT ?`,
    ...args,
    safeLimit
  );
}

export async function requeueDeadLetterJob(db: AppDb, queueId: number): Promise<boolean> {
  const info = await db.run(
    `UPDATE social_publish_queue
     SET status = 'SCHEDULED', attempts = 0, next_retry_at = NULL,
         locked_by = NULL, locked_until = NULL, error_message = NULL, error_class = 'NONE'
     WHERE id = ? AND status = 'FAILED'`,
    queueId
  );
  return info.changes > 0;
}

export async function getInfrastructureStatus(db: AppDb): Promise<InfrastructureSnapshot> {
  const postgresConfigured = Boolean(
    (process.env.SQL_HOST && process.env.SQL_DB_NAME) ||
      (process.env.POSTGRES_HOST && process.env.POSTGRES_DB) ||
      (process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('postgres'))
  );
  const usingPg = true;
  const nowIso = new Date().toISOString();

  const dlqCount = (
    (await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM social_publish_queue WHERE status = 'FAILED'`))?.c ?? 0
  );
  const leasedCount = (
    (
      await db.get<{ c: number }>(
        `SELECT COUNT(*) AS c FROM social_publish_queue WHERE locked_until IS NOT NULL AND locked_until >= ?`,
        nowIso
      )
    )?.c ?? 0
  );
  const scheduledCount = (
    (await db.get<{ c: number }>(`SELECT COUNT(*) AS c FROM social_publish_queue WHERE status = 'SCHEDULED'`))?.c ?? 0
  );

  const retention = await getMediaRetentionConfig(db);
  const usage = await getMediaStorageUsageSummary(db, retention.retentionDays);

  return {
    workerRole: (process.env.WORKER_ROLE || 'all').toLowerCase(),
    queueEngine: usingPg ? 'postgres_skip_locked' : 'in_process_lanes',
    databaseBackend: 'postgres_configured',
    redisConfigured: false,
    postgresConfigured,
    storage: {
      backend: 'local',
      autoDeleteEnabled: retention.enabled,
      retentionDays: retention.retentionDays,
      totalFiles: usage.totalFiles,
      totalBytes: usage.totalBytes,
      eligibleFiles: usage.eligibleFiles,
      eligibleBytes: usage.eligibleBytes,
    },
    lanes: workerPool.getSnapshots(),
    dlqCount,
    leasedCount,
    scheduledCount,
  };
}
