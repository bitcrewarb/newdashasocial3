import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

export interface QueueRow {
  id: number;
  job_id?: string;
  platform: string;
  account_label?: string | null;
  account_handle?: string | null;
  brand_name?: string | null;
  title?: string | null;
  content_type?: string | null;
  media_type?: string | null;
  status: string;
  approval_status?: string | null;
  dry_run?: number | boolean;
  scheduled_date_ist?: string | null;
  scheduled_time_ist?: string | null;
  error_message?: string | null;
  remote_url?: string | null;
}

interface BrandQueueTabProps {
  brandId: number;
  queue: QueueRow[];
  loading: boolean;
  isAdmin: boolean;
  onChanged: () => void;
}

export const BrandQueueTab: React.FC<BrandQueueTabProps> = ({
  brandId,
  queue,
  loading,
  isAdmin,
  onChanged,
}) => {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmClearFailed, setConfirmClearFailed] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const pendingCount = queue.filter((q) => q.status === 'SCHEDULED' && q.approval_status === 'pending_review').length;
  const failedCount = queue.filter((q) => q.status === 'FAILED' || q.status === 'CANCELLED').length;

  const handleBulkApprove = async () => {
    setBulkBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ approvedCount: number }>('/social/queue/bulk-approve', {
        method: 'POST',
        body: JSON.stringify({ brandGroupId: brandId, scope: 'brand' }),
      });
      setNotice(`Approved ${res.approvedCount} pending post${res.approvedCount === 1 ? '' : 's'} for this brand.`);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk approve failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleApproval = async (id: number, approvalStatus: 'approved' | 'rejected') => {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/social/queue/${id}/approval`, {
        method: 'POST',
        body: JSON.stringify({ approvalStatus }),
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/social/queue/${id}/cancel`, { method: 'POST' });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel scheduled post.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRequeue = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/automation/console/dlq/${id}/requeue`, { method: 'POST' });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not retry failed job.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishNow = async (id: number) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        status: string;
        dryRun?: boolean;
        errorMessage?: string | null;
      }>(`/social/queue/${id}/publish-now`, { method: 'POST', body: JSON.stringify({}) });
      if (res.ok) {
        setNotice(
          res.dryRun
            ? 'Posted in dry-run mode and removed from scheduled queue.'
            : 'Posted to social media and removed from scheduled queue.'
        );
      } else {
        setError(res.errorMessage || `Post could not be published right now (${res.status}).`);
      }
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Instant publish failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/social/queue/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete queue item.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearFailed = async () => {
    setBulkBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ deletedQueueItems: number }>(`/brands/${brandId}/content/clear-failed`, {
        method: 'POST',
        body: JSON.stringify({ queueOnly: true }),
      });
      setConfirmClearFailed(false);
      setNotice(`Cleared ${res.deletedQueueItems} failed/cancelled post${res.deletedQueueItems === 1 ? '' : 's'} from queue.`);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear failed posts.');
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1C1915]">Publishing Queue</h3>
          <p className="text-xs text-[#4A4236]">
            Scheduled, approved, published, and failed posts strictly for this brand.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && pendingCount > 0 && (
            <button
              type="button"
              onClick={handleBulkApprove}
              disabled={bulkBusy}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#157A4B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#11643D] disabled:opacity-60"
            >
              {bulkBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              Approve All Pending ({pendingCount})
            </button>
          )}
          {isAdmin && failedCount > 0 && (
            !confirmClearFailed ? (
              <button
                type="button"
                onClick={() => setConfirmClearFailed(true)}
                disabled={bulkBusy}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Failed ({failedCount})
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs">
                <span className="font-semibold text-red-900">Clear {failedCount} failed?</span>
                <button
                  type="button"
                  onClick={handleClearFailed}
                  disabled={bulkBusy}
                  className="rounded bg-red-700 px-2 py-0.5 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearFailed(false)}
                  disabled={bulkBusy}
                  className="rounded border border-red-200 bg-white px-2 py-0.5 font-medium text-red-800"
                >
                  Cancel
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</div>
      )}
      {notice && (
        <div className="rounded-lg border border-[#157A4B]/30 bg-[#157A4B]/10 px-3 py-2 text-xs text-[#157A4B]">{notice}</div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-14 text-sm text-[#4A4236]">
          <Loader2 className="h-5 w-5 animate-spin text-[#9A7225]" />
          Loading queue…
        </div>
      ) : queue.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#F8F5EE] px-6 py-12 text-center text-sm text-[#4A4236]">
          No posts in this brand&apos;s publishing queue yet.
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#C6A45B]/25 bg-[#EFE9DC] text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">
                <tr>
                  <th className="px-4 py-3">Post</th>
                  <th className="px-4 py-3">Destination Account</th>
                  <th className="px-4 py-3">Scheduled (IST)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6A45B]/20 bg-white">
                {queue.map((q) => (
                  <tr key={q.id} className="align-top">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#1C1915]">{q.title || q.content_type || 'Post'}</div>
                      <div className="mt-0.5 text-[11px] text-[#4A4236]">
                        {q.media_type || 'media'} · {q.content_type || 'content'}
                        {q.dry_run ? ' · dry-run' : ''}
                      </div>
                      {q.error_message && (
                        <div className="mt-1 text-[11px] text-red-700">{q.error_message}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#4A4236]">
                      <div className="font-medium text-[#1C1915]">{q.account_label || 'Auto-matched'}</div>
                      <div className="text-[11px]">{q.platform.toUpperCase()}{q.account_handle ? ` · ${q.account_handle}` : ''}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#4A4236]">
                      {q.scheduled_date_ist || '—'} {q.scheduled_time_ist || ''}
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className={`font-semibold ${
                          q.status === 'PUBLISHED'
                            ? 'text-[#157A4B]'
                            : q.status === 'FAILED'
                              ? 'text-red-700'
                              : q.status === 'CANCELLED'
                                ? 'text-[#4A4236]'
                                : 'text-[#9A7225]'
                        }`}
                      >
                        {q.status}
                      </div>
                      <div className="text-[11px] text-[#4A4236]">{q.approval_status || 'approved'}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {q.remote_url && (
                          <a
                            href={q.remote_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[#C6A45B]/40 px-2 py-1 text-[11px] font-medium text-[#9A7225] hover:bg-[#EFE9DC]"
                          >
                            Live <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {isAdmin && q.status === 'SCHEDULED' && (
                          <button
                            type="button"
                            onClick={() => handlePublishNow(q.id)}
                            disabled={busyId === q.id}
                            className="inline-flex items-center gap-1 rounded bg-[#157A4B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#11643D] disabled:opacity-60"
                          >
                            {busyId === q.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                            Post Now
                          </button>
                        )}
                        {isAdmin && q.status === 'SCHEDULED' && q.approval_status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleApproval(q.id, 'approved')}
                            disabled={busyId === q.id}
                            className="rounded border border-[#157A4B]/40 px-2 py-1 text-[11px] font-medium text-[#157A4B] hover:bg-[#157A4B]/10"
                          >
                            Approve
                          </button>
                        )}
                        {isAdmin && q.status === 'SCHEDULED' && (
                          <button
                            type="button"
                            onClick={() => handleCancel(q.id)}
                            disabled={busyId === q.id}
                            className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                          >
                            Cancel
                          </button>
                        )}
                        {isAdmin && q.status === 'FAILED' && (
                          <button
                            type="button"
                            onClick={() => handleRequeue(q.id)}
                            disabled={busyId === q.id}
                            className="inline-flex items-center gap-1 rounded border border-[#9A7225]/50 px-2 py-1 text-[11px] font-medium text-[#9A7225] hover:bg-[#EFE9DC]"
                          >
                            <RotateCcw className="h-3 w-3" /> Retry
                          </button>
                        )}
                        {isAdmin && q.status !== 'UPLOADING' && (
                          confirmDeleteId === q.id ? (
                            <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-1 text-[11px]">
                              <button
                                type="button"
                                onClick={() => handleDelete(q.id)}
                                disabled={busyId === q.id}
                                className="font-bold text-red-800 hover:underline"
                              >
                                Confirm
                              </button>
                              <span className="text-red-300">|</span>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-[#4A4236] hover:underline"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(q.id)}
                              disabled={busyId === q.id}
                              className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                              aria-label={`Delete queue post ${q.id}`}
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {queue.map((q) => (
              <div key={q.id} className="space-y-2 rounded-xl border border-[#C6A45B]/30 bg-white p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#1C1915]">{q.title || q.content_type || 'Post'}</div>
                    <div className="text-[11px] text-[#4A4236]">
                      {q.platform.toUpperCase()} · {q.account_label || 'Auto-matched'}
                    </div>
                  </div>
                  <span
                    className={`font-semibold ${
                      q.status === 'PUBLISHED' ? 'text-[#157A4B]' : q.status === 'FAILED' ? 'text-red-700' : 'text-[#9A7225]'
                    }`}
                  >
                    {q.status}
                  </span>
                </div>
                <div className="text-[11px] text-[#4A4236] tabular-nums">
                  Scheduled: {q.scheduled_date_ist || '—'} {q.scheduled_time_ist || ''} · {q.approval_status || 'approved'}
                </div>
                {q.error_message && (
                  <div className="flex items-start gap-1 text-[11px] text-red-700">
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{q.error_message}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {isAdmin && q.status === 'SCHEDULED' && (
                    <button
                      type="button"
                      onClick={() => handlePublishNow(q.id)}
                      disabled={busyId === q.id}
                      className="inline-flex items-center gap-1 rounded bg-[#157A4B] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                    >
                      <Send className="h-3 w-3" /> Post Now
                    </button>
                  )}
                  {isAdmin && q.status === 'SCHEDULED' && q.approval_status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => handleApproval(q.id, 'approved')}
                      className="rounded border border-[#157A4B]/40 px-2.5 py-1 text-[11px] font-medium text-[#157A4B]"
                    >
                      Approve
                    </button>
                  )}
                  {isAdmin && q.status === 'SCHEDULED' && (
                    <button
                      type="button"
                      onClick={() => handleCancel(q.id)}
                      className="rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700"
                    >
                      Cancel
                    </button>
                  )}
                  {isAdmin && q.status === 'FAILED' && (
                    <button
                      type="button"
                      onClick={() => handleRequeue(q.id)}
                      className="rounded border border-[#9A7225]/50 px-2.5 py-1 text-[11px] font-medium text-[#9A7225]"
                    >
                      Retry
                    </button>
                  )}
                  {isAdmin && q.status !== 'UPLOADING' && (
                    confirmDeleteId === q.id ? (
                      <span className="inline-flex items-center gap-1.5 rounded border border-red-300 bg-red-50 px-2.5 py-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleDelete(q.id)}
                          disabled={busyId === q.id}
                          className="font-bold text-red-800"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[#4A4236]"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(q.id)}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
