import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

interface BrandLogsTabProps {
  brandId: number;
  isAdmin: boolean;
}

export const BrandLogsTab: React.FC<BrandLogsTabProps> = ({ brandId, isAdmin }) => {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<'events' | 'attempts' | 'dlq'>('events');
  const [expandedAttemptId, setExpandedAttemptId] = useState<number | null>(null);
  const [attemptSteps, setAttemptSteps] = useState<Record<number, Array<{ step_name: string; status: string; detail?: string }>>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const logsQuery = useQuery<{ logs: Array<Record<string, unknown>> }>({
    queryKey: ['brand-logs', brandId],
    queryFn: () => apiFetch(`/autopilot/logs?brandGroupId=${brandId}&limit=120`),
    refetchInterval: 10_000,
  });

  const attemptsQuery = useQuery<{ attempts: Array<Record<string, unknown>> }>({
    queryKey: ['brand-attempts', brandId],
    queryFn: () => apiFetch(`/automation/console/attempts?brandGroupId=${brandId}&limit=100`),
    refetchInterval: 10_000,
  });

  const dlqQuery = useQuery<{ jobs: Array<Record<string, unknown>> }>({
    queryKey: ['brand-dlq', brandId],
    queryFn: () => apiFetch(`/automation/console/dlq?brandGroupId=${brandId}&limit=100`),
    refetchInterval: 10_000,
  });

  const toggleAttemptDetail = async (id: number) => {
    if (expandedAttemptId === id) {
      setExpandedAttemptId(null);
      return;
    }
    setExpandedAttemptId(id);
    if (!attemptSteps[id]) {
      try {
        const res = await apiFetch<{ steps?: Array<{ step_name: string; status: string; detail?: string }> }>(
          `/automation/console/attempts/${id}`
        );
        setAttemptSteps((prev) => ({ ...prev, [id]: res.steps || [] }));
      } catch {
        setAttemptSteps((prev) => ({ ...prev, [id]: [] }));
      }
    }
  };

  const handleRequeue = async (queueId: number) => {
    setBusyId(queueId);
    try {
      await apiFetch(`/automation/console/dlq/${queueId}/requeue`, { method: 'POST' });
      queryClient.invalidateQueries({ queryKey: ['brand-dlq', brandId] });
      queryClient.invalidateQueries({ queryKey: ['brand-queue', brandId] });
      queryClient.invalidateQueries({ queryKey: ['brand-dashboard', brandId] });
      queryClient.invalidateQueries({ queryKey: ['brand-content', brandId] });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDlq = async (queueId: number) => {
    setBusyId(queueId);
    try {
      await apiFetch(`/social/queue/${queueId}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ['brand-dlq', brandId] });
      queryClient.invalidateQueries({ queryKey: ['brand-queue', brandId] });
      queryClient.invalidateQueries({ queryKey: ['brand-dashboard', brandId] });
      queryClient.invalidateQueries({ queryKey: ['brand-content', brandId] });
    } finally {
      setBusyId(null);
    }
  };

  const logs = logsQuery.data?.logs || [];
  const attempts = attemptsQuery.data?.attempts || [];
  const dlqJobs = dlqQuery.data?.jobs || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1C1915]">Logs & Errors</h3>
          <p className="text-xs text-[#4A4236]">
            Exact failure reasons, skipped posts, publishing attempts, and dead-letter retries isolated to this brand.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#C6A45B]/30 bg-[#EFE9DC] p-1">
          {([
            { id: 'events', label: `Events (${logs.length})` },
            { id: 'attempts', label: `Attempts (${attempts.length})` },
            { id: 'dlq', label: `Failed DLQ (${dlqJobs.length})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
                subTab === t.id ? 'bg-white text-[#1C1915] shadow-sm' : 'text-[#4A4236] hover:text-[#1C1915]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'events' && (
        logsQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-12 text-xs text-[#4A4236]">
            <Loader2 className="h-4 w-4 animate-spin text-[#9A7225]" /> Loading events…
          </div>
        ) : logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#F8F5EE] px-6 py-12 text-center text-xs text-[#4A4236]">
            No activity logs recorded for this brand yet.
          </div>
        ) : (
          <div className="divide-y divide-[#C6A45B]/20 overflow-hidden rounded-xl border border-[#C6A45B]/25 bg-white">
            {logs.map((row, idx) => {
              const level = String(row.level || 'info').toLowerCase();
              const isErr = level === 'error';
              const isWarn = level === 'warn' || level === 'warning';
              return (
                <div key={String(row.id ?? idx)} className="px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {isErr ? (
                        <XCircle className="h-3.5 w-3.5 text-red-700" />
                      ) : isWarn ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                      ) : null}
                      <span className={isErr ? 'text-red-800' : isWarn ? 'text-amber-800' : 'text-[#1C1915]'}>
                        {String(row.category || 'event').toUpperCase()}
                      </span>
                      {Boolean(row.account_label) && (
                        <span className="font-normal text-[#4A4236]">· {String(row.account_label)}</span>
                      )}
                    </div>
                    <span className="text-[11px] tabular-nums text-[#4A4236]">
                      {row.created_at ? new Date(String(row.created_at)).toLocaleString() : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-[#4A4236]">{String(row.message || '')}</p>
                </div>
              );
            })}
          </div>
        )
      )}

      {subTab === 'attempts' && (
        attemptsQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-12 text-xs text-[#4A4236]">
            <Loader2 className="h-4 w-4 animate-spin text-[#9A7225]" /> Loading attempts…
          </div>
        ) : attempts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#F8F5EE] px-6 py-12 text-center text-xs text-[#4A4236]">
            No publish attempts recorded for this brand yet.
          </div>
        ) : (
          <div className="divide-y divide-[#C6A45B]/20 overflow-hidden rounded-xl border border-[#C6A45B]/25 bg-white">
            {attempts.map((a) => {
              const id = Number(a.id);
              const expanded = expandedAttemptId === id;
              const status = String(a.status || '');
              const steps = attemptSteps[id];
              return (
                <div key={id} className="px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#1C1915]">{String(a.account_label || a.platform || 'Attempt')}</span>
                      <span className="text-[#4A4236]">
                        {' '}· {String(a.platform || '').toUpperCase()} · {String(a.mode || 'live')} · {status}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleAttemptDetail(id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A7225] hover:underline"
                    >
                      Steps {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  </div>
                  {Boolean(a.error_message) && (
                    <div className="mt-1 text-red-700">{String(a.error_message)}</div>
                  )}
                  {expanded && (
                    <div className="mt-2 space-y-1 rounded-lg border border-[#C6A45B]/20 bg-[#F8F5EE] p-2.5 text-[11px]">
                      {!steps ? (
                        <div className="text-[#4A4236]">Loading steps…</div>
                      ) : steps.length === 0 ? (
                        <div className="text-[#4A4236]">No detailed steps recorded.</div>
                      ) : (
                        steps.map((s, i) => (
                          <div key={i} className="flex items-start justify-between gap-2">
                            <span className="font-medium text-[#1C1915]">{s.step_name}</span>
                            <span className={s.status === 'error' ? 'text-red-700' : 'text-[#4A4236]'}>
                              {s.detail || s.status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {subTab === 'dlq' && (
        dlqQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-12 text-xs text-[#4A4236]">
            <Loader2 className="h-4 w-4 animate-spin text-[#9A7225]" /> Loading failed jobs…
          </div>
        ) : dlqJobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#F8F5EE] px-6 py-12 text-center text-xs text-[#157A4B]">
            No failed jobs in this brand&apos;s dead-letter queue.
          </div>
        ) : (
          <div className="divide-y divide-[#C6A45B]/20 overflow-hidden rounded-xl border border-red-200 bg-white">
            {dlqJobs.map((job) => {
              const id = Number(job.id);
              return (
                <div key={id} className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center">
                  <div>
                    <div className="font-semibold text-[#1C1915]">
                      {String(job.title || job.content_type || `Job #${id}`)} · {String(job.platform || '').toUpperCase()}
                    </div>
                    <div className="mt-0.5 text-red-700">{String(job.error_message || 'Failed permanently')}</div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRequeue(id)}
                        disabled={busyId === id}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#9A7225]/50 bg-[#F8F5EE] px-3 py-1.5 text-xs font-semibold text-[#9A7225] hover:bg-[#EFE9DC]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Requeue
                      </button>
                      {confirmDeleteId === id ? (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-xs">
                          <button
                            type="button"
                            onClick={() => handleDeleteDlq(id)}
                            disabled={busyId === id}
                            className="font-bold text-red-800 hover:underline"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[#4A4236] hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(id)}
                          disabled={busyId === id}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
};
