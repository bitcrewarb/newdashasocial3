import React, { Suspense, lazy } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Activity, AlertTriangle, FlaskConical, Loader2, XCircle } from 'lucide-react';
import { apiFetch } from '../services/api';

const AutomationConsolePage = lazy(() =>
  import('./AutomationConsolePage').then((m) => ({ default: m.AutomationConsolePage }))
);
const AutomationSimulatorPage = lazy(() =>
  import('./AutomationSimulatorPage').then((m) => ({ default: m.AutomationSimulatorPage }))
);

type ActivityTab = 'health' | 'errors' | 'simulator';

const GlobalErrorsView: React.FC = () => {
  const logsQuery = useQuery<{ logs: Array<Record<string, unknown>> }>({
    queryKey: ['global-errors-logs'],
    queryFn: () => apiFetch('/autopilot/logs?limit=150'),
    refetchInterval: 15_000,
  });
  const dlqQuery = useQuery<{ jobs: Array<Record<string, unknown>> }>({
    queryKey: ['global-errors-dlq'],
    queryFn: () => apiFetch('/automation/console/dlq?limit=100'),
    refetchInterval: 15_000,
  });

  const errorLogs = (logsQuery.data?.logs || []).filter((l) => {
    const lvl = String(l.level || '').toLowerCase();
    const cat = String(l.category || '').toLowerCase();
    return lvl === 'error' || lvl === 'warn' || lvl === 'warning' || cat.includes('skip') || cat.includes('fail');
  });
  const dlqJobs = dlqQuery.data?.jobs || [];

  if (logsQuery.isLoading || dlqQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-16 text-xs text-[#4A4236]">
        <Loader2 className="h-4 w-4 animate-spin text-[#9A7225]" />
        Loading errors &amp; skipped events…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-5">
        <h2 className="font-serif text-base font-bold text-[#1C1915]">Failed Publishing Jobs ({dlqJobs.length})</h2>
        <p className="mt-0.5 text-xs text-[#4A4236]">Click a brand to inspect and retry its failed job inside that brand workspace.</p>
        {dlqJobs.length === 0 ? (
          <p className="mt-3 text-xs text-[#157A4B]">No permanently failed publishing jobs.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#C6A45B]/20 rounded-lg border border-red-200 bg-white">
            {dlqJobs.map((j) => (
              <div key={String(j.id)} className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center">
                <div>
                  <div className="font-semibold text-[#1C1915]">
                    {String(j.title || j.content_type || `Job #${j.id}`)} · {String(j.platform || '').toUpperCase()}
                  </div>
                  <div className="mt-0.5 text-red-700">{String(j.error_message || 'Failed')}</div>
                </div>
                {j.brand_group_id ? (
                  <Link
                    to={`/brands/${j.brand_group_id}?tab=logs`}
                    className="whitespace-nowrap font-semibold text-[#9A7225] hover:underline"
                  >
                    Open {String(j.brand_name || `Brand #${j.brand_group_id}`)}
                  </Link>
                ) : (
                  <span className="text-[#4A4236]">Unassigned</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-5">
        <h2 className="font-serif text-base font-bold text-[#1C1915]">Warnings, Skips &amp; Error Events ({errorLogs.length})</h2>
        {errorLogs.length === 0 ? (
          <p className="mt-3 text-xs text-[#157A4B]">No recent error or warning events.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#C6A45B]/20 rounded-lg border border-[#C6A45B]/25 bg-white">
            {errorLogs.map((l, i) => {
              const isErr = String(l.level || '').toLowerCase() === 'error';
              return (
                <div key={String(l.id ?? i)} className="px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold">
                      {isErr ? (
                        <XCircle className="h-3.5 w-3.5 text-red-700" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                      )}
                      <span className={isErr ? 'text-red-800' : 'text-amber-800'}>
                        {String(l.category || 'event').toUpperCase()}
                      </span>
                      {Boolean(l.brand_group_id) && (
                        <Link
                          to={`/brands/${String(l.brand_group_id)}?tab=logs`}
                          className="font-medium text-[#9A7225] hover:underline"
                        >
                          · {String(l.brand_name || `Brand #${String(l.brand_group_id)}`)}
                        </Link>
                      )}
                    </div>
                    <span className="text-[11px] tabular-nums text-[#4A4236]">
                      {l.created_at ? new Date(String(l.created_at)).toLocaleString() : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-[#4A4236]">{String(l.message || '')}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const ActivitySafetyPage: React.FC<{ selectedDate: string; selectedLocationId: string }> = ({
  selectedDate,
  selectedLocationId,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: ActivityTab =
    rawTab === 'simulator' ? 'simulator' : rawTab === 'errors' ? 'errors' : 'health';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#C6A45B]/35 pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Activity &amp; Errors</h1>
            <p className="mt-0.5 text-sm text-[#6E6557]">
              Global system activity, failed posts, skipped reasons, and safe practice testing.
            </p>
          </div>
          <Link
            to="/test-posting"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6A45B]/45 bg-[#F8F5EE] px-3 py-1.5 text-xs font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
          >
            <FlaskConical className="h-3.5 w-3.5 text-[#9A7225]" />
            Open Test Posting
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'health' })}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === 'health'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'border border-[#C6A45B]/35 bg-white text-[#4A4236] hover:bg-[#EFE9DC]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Activity &amp; Health</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'errors' })}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === 'errors'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'border border-[#C6A45B]/35 bg-white text-[#4A4236] hover:bg-[#EFE9DC]'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Errors &amp; Skipped</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'simulator' })}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === 'simulator'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'border border-[#C6A45B]/35 bg-white text-[#4A4236] hover:bg-[#EFE9DC]'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Safe Test Preview</span>
          </button>
        </div>
      </div>

      {activeTab === 'errors' ? (
        <GlobalErrorsView />
      ) : (
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-20">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#9A7225] border-t-transparent" />
              <div className="text-xs text-[#9A7225]">Loading activity view...</div>
            </div>
          }
        >
          {activeTab === 'health' ? (
            <AutomationConsolePage selectedDate={selectedDate} />
          ) : (
            <AutomationSimulatorPage selectedDate={selectedDate} selectedLocationId={selectedLocationId} />
          )}
        </Suspense>
      )}
    </div>
  );
};
