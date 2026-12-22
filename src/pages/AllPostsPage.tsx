import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  List,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import type { BrandSummaryItem } from '../shared/brandWorkspaceTypes';

interface GlobalQueueItem {
  id: number;
  brand_group_id?: number | null;
  brand_name?: string | null;
  account_label?: string | null;
  account_handle?: string | null;
  platform: string;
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

export const AllPostsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const tab = searchParams.get('tab') === 'calendar' ? 'calendar' : 'queue';
  const [brandFilter, setBrandFilter] = useState<string>('');
  const [platformFilter, setPlatformFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const brandsQuery = useQuery<{ brands: BrandSummaryItem[] }>({
    queryKey: ['brands-summary'],
    queryFn: () => apiFetch('/brands/summary'),
  });

  const queryStr = useMemo(() => {
    const p = new URLSearchParams();
    if (brandFilter) p.set('brandGroupId', brandFilter);
    if (platformFilter) p.set('platform', platformFilter);
    if (statusFilter) p.set('status', statusFilter);
    return p.toString();
  }, [brandFilter, platformFilter, statusFilter]);

  const queueQuery = useQuery<{ queue: GlobalQueueItem[] }>({
    queryKey: ['all-posts-queue', brandFilter],
    enabled: tab === 'queue',
    queryFn: () => apiFetch(`/social/queue${brandFilter ? `?brandGroupId=${brandFilter}&limit=200` : '?limit=200'}`),
    refetchInterval: 15_000,
  });

  const calendarQuery = useQuery<{ items: GlobalQueueItem[] }>({
    queryKey: ['all-posts-calendar', queryStr],
    enabled: tab === 'calendar',
    queryFn: () => apiFetch(`/autopilot/calendar${queryStr ? `?${queryStr}` : ''}`),
    refetchInterval: 20_000,
  });

  const rawItems = tab === 'queue' ? queueQuery.data?.queue || [] : calendarQuery.data?.items || [];
  const items = useMemo(
    () =>
      rawItems.filter((item) => {
        if (platformFilter && item.platform !== platformFilter) return false;
        if (statusFilter && item.status !== statusFilter) return false;
        return true;
      }),
    [rawItems, platformFilter, statusFilter]
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, GlobalQueueItem[]>();
    for (const item of items) {
      const key = item.scheduled_date_ist || 'Unscheduled';
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['all-posts-queue'] });
    queryClient.invalidateQueries({ queryKey: ['all-posts-calendar'] });
    queryClient.invalidateQueries({ queryKey: ['brands-summary'] });
  };

  const handleAction = async (id: number, action: 'approve' | 'cancel' | 'requeue' | 'delete' | 'publish-now') => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      if (action === 'approve') {
        await apiFetch(`/social/queue/${id}/approval`, {
          method: 'POST',
          body: JSON.stringify({ approvalStatus: 'approved' }),
        });
      } else if (action === 'cancel') {
        await apiFetch(`/social/queue/${id}/cancel`, { method: 'POST' });
      } else if (action === 'delete') {
        await apiFetch(`/social/queue/${id}`, { method: 'DELETE' });
        setConfirmDeleteId(null);
      } else if (action === 'publish-now') {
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
          setError(res.errorMessage || `Could not publish right now (${res.status}).`);
        }
      } else {
        await apiFetch(`/automation/console/dlq/${id}/requeue`, { method: 'POST' });
      }
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const isLoading = tab === 'queue' ? queueQuery.isLoading : calendarQuery.isLoading;
  const brands = brandsQuery.data?.brands || [];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#C6A45B]/25 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#1C1915]">All Posts</h1>
          <p className="mt-0.5 text-sm text-[#4A4236]">
            Global publishing queue and schedule calendar across all brands.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#C6A45B]/35 bg-[#EFE9DC] p-1">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'queue' })}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'queue' ? 'bg-white text-[#1C1915] shadow-sm' : 'text-[#4A4236] hover:text-[#1C1915]'
            }`}
          >
            <List className="h-3.5 w-3.5" /> Queue
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'calendar' })}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'calendar' ? 'bg-white text-[#1C1915] shadow-sm' : 'text-[#4A4236] hover:text-[#1C1915]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" /> Calendar
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
          className="rounded-lg border border-[#C6A45B]/35 bg-[#F8F5EE] px-3 py-2 text-xs text-[#1C1915]"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={String(b.id)}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          className="rounded-lg border border-[#C6A45B]/35 bg-[#F8F5EE] px-3 py-2 text-xs text-[#1C1915]"
        >
          <option value="">All Platforms</option>
          <option value="youtube">YouTube</option>
          <option value="instagram">Instagram</option>
          <option value="facebook">Facebook</option>
          <option value="twitter">X / Twitter</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#C6A45B]/35 bg-[#F8F5EE] px-3 py-2 text-xs text-[#1C1915]"
        >
          <option value="">All Statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="PUBLISHED">Published</option>
          <option value="FAILED">Failed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-[#157A4B]/30 bg-[#157A4B]/10 px-3 py-2 text-xs text-[#157A4B]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-16 text-sm text-[#4A4236]">
          <Loader2 className="h-5 w-5 animate-spin text-[#9A7225]" />
          Loading posts…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#F8F5EE] px-6 py-14 text-center text-sm text-[#4A4236]">
          No posts match the current filters.
        </div>
      ) : tab === 'queue' ? (
        <div className="overflow-x-auto rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#C6A45B]/25 bg-[#EFE9DC] text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">
              <tr>
                <th className="px-4 py-3">Post</th>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Scheduled (IST)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C6A45B]/20 bg-white">
              {items.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#1C1915]">{item.title || item.content_type || 'Post'}</div>
                    <div className="text-[11px] text-[#4A4236]">
                      {item.media_type || 'media'} · {item.content_type || 'content'}
                      {item.dry_run ? ' · dry-run' : ''}
                    </div>
                    {item.error_message && <div className="mt-1 text-[11px] text-red-700">{item.error_message}</div>}
                  </td>
                  <td className="px-4 py-3">
                    {item.brand_group_id ? (
                      <Link
                        to={`/brands/${item.brand_group_id}`}
                        className="font-medium text-[#9A7225] hover:underline"
                      >
                        {item.brand_name || `Brand #${item.brand_group_id}`}
                      </Link>
                    ) : (
                      <span className="text-[#4A4236]">Unassigned</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[#4A4236]">
                    <div className="font-medium text-[#1C1915]">{item.account_label || 'Auto-matched'}</div>
                    <div className="text-[11px]">{item.platform.toUpperCase()}</div>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[#4A4236]">
                    {item.scheduled_date_ist || '—'} {item.scheduled_time_ist || ''}
                  </td>
                  <td className="px-4 py-3">
                    <div
                      className={`font-semibold ${
                        item.status === 'PUBLISHED'
                          ? 'text-[#157A4B]'
                          : item.status === 'FAILED'
                            ? 'text-red-700'
                            : item.status === 'CANCELLED'
                              ? 'text-[#4A4236]'
                              : 'text-[#9A7225]'
                      }`}
                    >
                      {item.status}
                    </div>
                    <div className="text-[11px] text-[#4A4236]">{item.approval_status || 'approved'}</div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {item.remote_url && (
                        <a
                          href={item.remote_url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded border border-[#C6A45B]/40 p-1 text-[#9A7225] hover:bg-[#EFE9DC]"
                          aria-label="Open live link"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {isAdmin && item.status === 'SCHEDULED' && (
                        <button
                          type="button"
                          onClick={() => handleAction(item.id, 'publish-now')}
                          disabled={busyId === item.id}
                          className="inline-flex items-center gap-1 rounded bg-[#157A4B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#11643D] disabled:opacity-60"
                        >
                          {busyId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                          Post Now
                        </button>
                      )}
                      {isAdmin && item.status === 'SCHEDULED' && item.approval_status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleAction(item.id, 'approve')}
                          disabled={busyId === item.id}
                          className="inline-flex items-center gap-1 rounded border border-[#157A4B]/40 px-2 py-1 text-[11px] font-medium text-[#157A4B] hover:bg-[#157A4B]/10"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Approve
                        </button>
                      )}
                      {isAdmin && item.status === 'SCHEDULED' && (
                        <button
                          type="button"
                          onClick={() => handleAction(item.id, 'cancel')}
                          disabled={busyId === item.id}
                          className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                        >
                          Cancel
                        </button>
                      )}
                      {isAdmin && item.status === 'FAILED' && (
                        <button
                          type="button"
                          onClick={() => handleAction(item.id, 'requeue')}
                          disabled={busyId === item.id}
                          className="inline-flex items-center gap-1 rounded border border-[#9A7225]/50 px-2 py-1 text-[11px] font-medium text-[#9A7225] hover:bg-[#EFE9DC]"
                        >
                          <RotateCcw className="h-3 w-3" /> Retry
                        </button>
                      )}
                      {isAdmin && item.status !== 'UPLOADING' && (
                        confirmDeleteId === item.id ? (
                          <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-1 text-[11px]">
                            <button
                              type="button"
                              onClick={() => handleAction(item.id, 'delete')}
                              disabled={busyId === item.id}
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
                            onClick={() => setConfirmDeleteId(item.id)}
                            disabled={busyId === item.id}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                            aria-label={`Delete post ${item.id}`}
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
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([dateKey, dayItems]) => (
            <div key={dateKey} className="overflow-hidden rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE]">
              <div className="flex items-center justify-between border-b border-[#C6A45B]/20 bg-[#EFE9DC] px-4 py-2.5 text-xs font-semibold text-[#1C1915]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <CalendarClock className="h-4 w-4 text-[#9A7225]" />
                  {dateKey}
                </span>
                <span className="tabular-nums text-[#4A4236]">{dayItems.length} post{dayItems.length === 1 ? '' : 's'}</span>
              </div>
              <div className="divide-y divide-[#C6A45B]/15 bg-white">
                {dayItems.map((item) => (
                  <div key={item.id} className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center">
                    <div>
                      <div className="font-semibold text-[#1C1915]">
                        {item.scheduled_time_ist ? `${item.scheduled_time_ist} IST · ` : ''}
                        {item.title || item.content_type || 'Post'}
                      </div>
                      <div className="mt-0.5 text-[#4A4236]">
                        {item.brand_group_id ? (
                          <Link to={`/brands/${item.brand_group_id}`} className="font-medium text-[#9A7225] hover:underline">
                            {item.brand_name || `Brand #${item.brand_group_id}`}
                          </Link>
                        ) : (
                          <span>Unassigned</span>
                        )}
                        {' · '}
                        {item.platform.toUpperCase()}
                        {item.account_label ? ` (${item.account_label})` : ''}
                      </div>
                    </div>
                    <span
                      className={`font-semibold ${
                        item.status === 'PUBLISHED' ? 'text-[#157A4B]' : item.status === 'FAILED' ? 'text-red-700' : 'text-[#9A7225]'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
