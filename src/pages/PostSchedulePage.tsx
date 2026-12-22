import React, { Suspense, lazy, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Calendar, CheckCircle2, Clock, Loader2, RotateCcw } from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const CalendarPage = lazy(() => import('./CalendarPage').then((m) => ({ default: m.CalendarPage })));

type ScheduleTab = 'calendar' | 'upcoming' | 'failed';

interface CalendarQueueItem {
  id: number;
  account_label: string | null;
  platform: string;
  media_type: string | null;
  title: string;
  status: string;
  approval_status: string | null;
  dry_run: number | null;
  scheduledDateIstResolved: string;
  scheduledTimeIst: string;
  remote_url: string | null;
  error_message: string | null;
}

interface FailedPostRow {
  id: number;
  account_id: number | null;
  account_label: string | null;
  platform: string;
  media_type: string;
  title: string;
  attempts: number;
  error_class: string | null;
  error_message: string | null;
  scheduled_date_ist: string;
}

const STATUS_LABEL: Record<string, string> = {
  SCHEDULED: 'Waiting to Post',
  UPLOADING: 'Posting Right Now',
  PUBLISHED: 'Posted',
  FAILED: 'Failed',
  SKIPPED: 'Skipped',
};

const PLATFORM_NAME: Record<string, string> = {
  youtube: 'YouTube',
  facebook: 'Facebook',
  instagram: 'Instagram',
  twitter: 'X (Twitter)',
};

export const PostSchedulePage: React.FC<{
  onSelectDate: (date: string) => void;
  selectedLocationId: string;
}> = ({ onSelectDate, selectedLocationId }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as ScheduleTab | null;
  const activeTab: ScheduleTab =
    rawTab === 'upcoming' || rawTab === 'failed' ? rawTab : 'calendar';
  const [toast, setToast] = useState<string | null>(null);

  const { data: queueData, isLoading: queueLoading } = useQuery({
    queryKey: ['autopilot-calendar'],
    queryFn: () => apiFetch<{ items: CalendarQueueItem[] }>('/autopilot/calendar'),
    refetchInterval: 20_000,
    enabled: activeTab === 'upcoming',
  });

  const { data: failedData, isLoading: failedLoading } = useQuery({
    queryKey: ['console-dlq'],
    queryFn: () => apiFetch<{ jobs: FailedPostRow[] }>('/automation/console/dlq?limit=100'),
    refetchInterval: 20_000,
  });

  const retryMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ ok: boolean; queueId: number }>(`/automation/console/dlq/${id}/requeue`, {
        method: 'POST',
      }),
    onSuccess: (_res, id) => {
      setToast(`Post #${id} has been put back in line to try again.`);
      queryClient.invalidateQueries({ queryKey: ['console-dlq'] });
      queryClient.invalidateQueries({ queryKey: ['autopilot-calendar'] });
    },
    onError: (err) => {
      setToast(err instanceof Error ? err.message : 'Could not retry this post.');
    },
  });

  const failedCount = failedData?.jobs?.length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#C6A45B]/35 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Post Schedule</h1>
          <p className="text-sm text-[#6E6557] mt-0.5">
            Check your content calendar, see upcoming scheduled posts, and retry any failed posts in one click.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'calendar' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'calendar'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'bg-white text-[#4A4236] border border-[#C6A45B]/35 hover:bg-[#EFE9DC]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Calendar</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'upcoming' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'upcoming'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'bg-white text-[#4A4236] border border-[#C6A45B]/35 hover:bg-[#EFE9DC]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Upcoming &amp; Sent Posts</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'failed' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'failed'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'bg-white text-[#4A4236] border border-[#C6A45B]/35 hover:bg-[#EFE9DC]'
            }`}
          >
            <AlertCircle className={`h-3.5 w-3.5 ${failedCount > 0 ? 'text-rose-600' : ''}`} />
            <span>Failed Posts ({failedCount})</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-3 rounded-xl bg-white border border-[#C6A45B]/45 text-xs text-[#1C1915] flex items-center justify-between gap-3">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#6E6557] hover:text-[#1C1915] underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'calendar' && (
        <Suspense
          fallback={
            <div className="py-20 flex flex-col items-center justify-center gap-3 bg-[#F8F5EE] rounded-xl border border-[#C6A45B]/25">
              <div className="h-6 w-6 rounded-full border-2 border-[#9A7225] border-t-transparent animate-spin" />
              <div className="text-xs text-[#9A7225]">Loading calendar...</div>
            </div>
          }
        >
          <CalendarPage onSelectDate={onSelectDate} selectedLocationId={selectedLocationId} />
        </Suspense>
      )}

      {activeTab === 'upcoming' && (
        <div className="bg-white border border-[#C6A45B]/35 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#C6A45B]/25 bg-[#F8F5EE] flex items-center justify-between">
            <h2 className="font-semibold text-sm text-[#1C1915]">Post Queue</h2>
            <span className="text-xs text-[#6E6557]">Showing recent and upcoming posts</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FBF9F4] border-b border-[#C6A45B]/20 text-[#6E6557]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">When (IST)</th>
                  <th className="py-2.5 px-3 font-medium">Account</th>
                  <th className="py-2.5 px-3 font-medium">Post Title</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6A45B]/15">
                {queueLoading && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-[#9A7225]">
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                      Loading scheduled posts...
                    </td>
                  </tr>
                )}
                {!queueLoading && (queueData?.items || []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-[#6E6557]">
                      No scheduled posts yet. Create content or turn on daily auto-posting in Social Accounts.
                    </td>
                  </tr>
                )}
                {(queueData?.items || []).map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8F5EE]">
                    <td className="py-2.5 px-3 font-mono text-[#4A4236] whitespace-nowrap">
                      {item.scheduledDateIstResolved} {item.scheduledTimeIst}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#1C1915]">{item.account_label || 'Account'}</div>
                      <div className="text-[11px] text-[#6E6557]">{PLATFORM_NAME[item.platform] || item.platform}</div>
                    </td>
                    <td className="py-2.5 px-3 max-w-[300px]">
                      <div className="text-[#1C1915] truncate">{item.title}</div>
                      {item.dry_run ? (
                        <div className="text-[11px] text-[#9A7225]">Test Mode (Won&apos;t Post Live)</div>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EFE9DC] text-[#1C1915] text-[11px] font-medium">
                        {STATUS_LABEL[item.status] || item.status}
                      </span>
                      {item.error_message && (
                        <div className="text-[11px] text-rose-700 mt-1 max-w-[240px] truncate" title={item.error_message}>
                          {item.error_message}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'failed' && (
        <div className="bg-white border border-[#C6A45B]/35 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#C6A45B]/25 bg-[#F8F5EE] flex items-center justify-between">
            <h2 className="font-semibold text-sm text-[#1C1915]">Failed Posts</h2>
            <span className="text-xs text-[#6E6557]">Click Retry to try sending a post again</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FBF9F4] border-b border-[#C6A45B]/20 text-[#6E6557]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Post ID</th>
                  <th className="py-2.5 px-3 font-medium">Account</th>
                  <th className="py-2.5 px-3 font-medium">Post</th>
                  <th className="py-2.5 px-3 font-medium">Reason</th>
                  <th className="py-2.5 px-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6A45B]/15">
                {failedLoading && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#9A7225]">
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                      Checking for failed posts...
                    </td>
                  </tr>
                )}
                {!failedLoading && failedCount === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-emerald-700">
                      <CheckCircle2 className="h-5 w-5 inline mr-2" />
                      All clear! No failed posts need attention.
                    </td>
                  </tr>
                )}
                {(failedData?.jobs || []).map((job) => (
                  <tr key={job.id} className="hover:bg-[#F8F5EE]">
                    <td className="py-2.5 px-3 font-mono text-[#4A4236]">#{job.id}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#1C1915]">
                        {job.account_label || `Account #${job.account_id ?? '—'}`}
                      </div>
                      <div className="text-[11px] text-[#6E6557]">{PLATFORM_NAME[job.platform] || job.platform}</div>
                    </td>
                    <td className="py-2.5 px-3 max-w-[240px]">
                      <div className="text-[#1C1915] truncate">{job.title}</div>
                      <div className="text-[11px] text-[#6E6557]">{job.scheduled_date_ist}</div>
                    </td>
                    <td className="py-2.5 px-3 max-w-[260px]">
                      <div className="text-rose-700 truncate" title={job.error_message || ''}>
                        {job.error_message || job.error_class || 'Could not post'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => retryMutation.mutate(job.id)}
                          disabled={retryMutation.isPending}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-medium disabled:opacity-60"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Retry Post</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
