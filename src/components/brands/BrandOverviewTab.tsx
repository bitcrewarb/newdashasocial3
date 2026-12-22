import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  Play,
  Send,
  Sparkles,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import type { BrandDashboardPayload } from '../../shared/brandWorkspaceTypes';

interface BrandOverviewTabProps {
  dashboard: BrandDashboardPayload;
  isAdmin: boolean;
  onNavigateTab: (tab: 'accounts' | 'content' | 'queue' | 'logs' | 'studio') => void;
  onOpenStudio: (path: string) => void;
  onRunPack: () => void;
  runningPack: boolean;
  onToggleControl: (patch: { autoGenerateEnabled?: boolean; autoPostEnabled?: boolean }) => void;
  togglingControl: boolean;
}

export const BrandOverviewTab: React.FC<BrandOverviewTabProps> = ({
  dashboard,
  isAdmin,
  onNavigateTab,
  onOpenStudio,
  onRunPack,
  runningPack,
  onToggleControl,
  togglingControl,
}) => {
  const { brand, accounts, upcomingQueue, generatingQueue = [], recentErrors } = dashboard;
  const activeGenerating = generatingQueue.filter((g) => ['PENDING', 'QUEUED', 'RUNNING', 'RETRYING'].includes(g.status));
  const failedRenders = generatingQueue.filter((g) => g.status === 'FAILED');
  const runningGenCount = activeGenerating.filter((g) => g.status === 'RUNNING').length;

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A4236]">
            <span>Generated Today</span>
            <Sparkles className="h-4 w-4 text-[#9A7225]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#1C1915]">{brand.generatedToday}</div>
          <div className="mt-1 text-[11px] text-[#4A4236]">
            {dashboard.todayContentCount} total items created today
          </div>
        </div>

        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A4236]">
            <span>Published Total</span>
            <CheckCircle2 className="h-4 w-4 text-[#157A4B]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#157A4B]">{brand.publishedTotal}</div>
          <div className="mt-1 text-[11px] text-[#4A4236]">{brand.publishedToday} published today</div>
        </div>

        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A4236]">
            <span>Upcoming Queue</span>
            <CalendarClock className="h-4 w-4 text-[#9A7225]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#1C1915]">{brand.upcomingScheduled}</div>
          <div className="mt-1 text-[11px] text-[#4A4236]">
            {brand.connectedAccounts}/{brand.totalAccounts} accounts connected
          </div>
        </div>

        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#4A4236]">
            <span>Failed / Skipped</span>
            {brand.failedCount > 0 ? (
              <XCircle className="h-4 w-4 text-red-700" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#9A7225]" />
            )}
          </div>
          <div className={`mt-2 text-2xl font-bold tabular-nums ${brand.failedCount > 0 ? 'text-red-800' : 'text-[#1C1915]'}`}>
            {brand.failedCount}
          </div>
          <div className="mt-1 text-[11px] text-[#4A4236]">{brand.skippedCount} skipped</div>
        </div>
      </div>

      {/* Automation Controls & Quick Actions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-5">
          <h3 className="font-serif text-base font-bold text-[#1C1915]">Automation Controls</h3>
          <p className="mt-1 text-xs text-[#4A4236]">
            Toggle automatic daily generation and publishing strictly for <strong>{brand.name}</strong>.
          </p>

          <div className="mt-4 space-y-3">
            <label className="flex items-center justify-between rounded-lg border border-[#C6A45B]/25 bg-white px-3.5 py-2.5 text-sm">
              <div>
                <div className="font-medium text-[#1C1915]">Auto-Generate Daily Content</div>
                <div className="text-[11px] text-[#4A4236]">
                  Topics: {brand.contentTypes.map((t) => t.replace(/_/g, ' ')).join(' · ')}
                </div>
              </div>
              <input
                type="checkbox"
                checked={brand.autoGenerateEnabled}
                disabled={!isAdmin || togglingControl}
                onChange={(e) => onToggleControl({ autoGenerateEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#9A7225]"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg border border-[#C6A45B]/25 bg-white px-3.5 py-2.5 text-sm">
              <div>
                <div className="font-medium text-[#1C1915]">Auto-Post Approved Queue</div>
                <div className="text-[11px] text-[#4A4236]">
                  Window: {brand.defaultSchedule?.windowStartIst || '06:00'} – {brand.defaultSchedule?.windowEndIst || '21:30'} IST
                </div>
              </div>
              <input
                type="checkbox"
                checked={brand.autoPostEnabled}
                disabled={!isAdmin || togglingControl}
                onChange={(e) => onToggleControl({ autoPostEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#9A7225]"
              />
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-5">
          <h3 className="font-serif text-base font-bold text-[#1C1915]">Quick Create & Test</h3>
          <p className="mt-1 text-xs text-[#4A4236]">
            Every file created from here is tagged exclusively to this brand.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {isAdmin && (
              <button
                type="button"
                onClick={onRunPack}
                disabled={runningPack}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9A7225] px-3 py-2 text-xs font-semibold text-white hover:bg-[#825F1C] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                {runningPack ? 'Running Pack…' : 'Run Today Pack'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenStudio(`/videos?brandGroupId=${brand.id}`)}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6A45B]/45 bg-white px-3 py-2 text-xs font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
            >
              <Video className="h-3.5 w-3.5 text-[#9A7225]" />
              New Video
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio(`/carousel-studio?brandGroupId=${brand.id}`)}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6A45B]/45 bg-white px-3 py-2 text-xs font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#9A7225]" />
              New Carousel / Image
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio(`/test-posting?brandGroupId=${brand.id}`)}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6A45B]/45 bg-white px-3 py-2 text-xs font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[#9A7225]" />
              Open Test Posting
            </button>
          </div>
        </div>
      </div>

      {/* Active Video Render Queue */}
      {activeGenerating.length > 0 && (
        <div className="rounded-xl border border-[#C6A45B]/30 bg-[#F8F5EE] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#1C1915]">
              <Loader2 className="h-4 w-4 animate-spin text-[#9A7225]" />
              Generating Content Queue ({activeGenerating.length} · {runningGenCount} rendering,{' '}
              {activeGenerating.length - runningGenCount} waiting)
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('content')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#9A7225] hover:underline"
            >
              Open Generated Content <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {activeGenerating.slice(0, 6).map((job) => (
              <div
                key={job.jobId}
                className="rounded-lg border border-amber-300 bg-amber-50/60 px-3.5 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#1C1915]">{job.title}</span>
                  <span className="font-semibold tabular-nums text-amber-800">
                    {job.status === 'QUEUED' || job.status === 'PENDING'
                      ? 'QUEUED · Waiting for render slot'
                      : `${job.status} · ${job.progress}%`}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#4A4236]">
                  {job.contentType.replace(/_/g, ' ')} · {job.language.toUpperCase()} · {job.format} · {job.generationReason}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-200">
                  <div
                    className="h-full bg-[#9A7225] transition-all"
                    style={{ width: `${Math.max(5, Math.min(100, job.progress))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Connected Accounts snapshot */}
      <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#1C1915]">
            <Users className="h-4 w-4 text-[#9A7225]" />
            Connected Social Accounts ({accounts.length})
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('accounts')}
            className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#9A7225] hover:underline"
          >
            Manage Accounts <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {accounts.length === 0 ? (
          <p className="mt-3 text-xs text-[#4A4236]">
            No social accounts are linked to this brand yet. Go to Social Accounts to connect YouTube, Instagram, Facebook, or X.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#C6A45B]/20 rounded-lg border border-[#C6A45B]/25 bg-white">
            {accounts.map((acc) => {
              const status = acc.lastDiagnostics?.status || (acc.isPausedByHealth || acc.policyPaused ? 'error' : acc.configured ? 'connected' : 'unconfigured');
              return (
                <div key={acc.id} className="flex flex-col justify-between gap-1 px-4 py-2.5 text-xs sm:flex-row sm:items-center">
                  <div>
                    <span className="font-semibold text-[#1C1915]">{acc.accountLabel}</span>
                    <span className="text-[#4A4236]">
                      {' '}· {acc.platform.toUpperCase()}
                      {acc.handle ? ` · ${acc.handle}` : ''}
                      {' '}· Formats: {acc.allowedFormats.join(', ')}
                    </span>
                  </div>
                  <span
                    className={`font-semibold ${
                      status === 'connected'
                        ? 'text-[#157A4B]'
                        : status === 'warning'
                          ? 'text-amber-700'
                          : status === 'error'
                            ? 'text-red-700'
                            : 'text-[#4A4236]'
                    }`}
                  >
                    {status.toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upcoming + Recent Errors */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#1C1915]">
              <Send className="h-4 w-4 text-[#9A7225]" />
              Upcoming Posts
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('queue')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#9A7225] hover:underline"
            >
              View Queue <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {upcomingQueue.length === 0 ? (
            <p className="mt-3 text-xs text-[#4A4236]">No posts currently scheduled for this brand.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#C6A45B]/20 rounded-lg border border-[#C6A45B]/25 bg-white">
              {upcomingQueue.slice(0, 6).map((row, idx) => (
                <div key={String(row.id ?? idx)} className="px-3.5 py-2.5 text-xs">
                  <div className="font-semibold text-[#1C1915]">{String(row.title || row.content_type || 'Scheduled Post')}</div>
                  <div className="mt-0.5 text-[#4A4236]">
                    {String(row.platform || '').toUpperCase()} · {String(row.account_label || 'Auto-matched')} · {String(row.scheduled_date_ist || '')} {String(row.scheduled_time_ist || '')} · {String(row.approval_status || '')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#1C1915]">
              <AlertTriangle className="h-4 w-4 text-red-700" />
              Recent Errors & Skipped
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('logs')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#9A7225] hover:underline"
            >
              View Logs <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {recentErrors.length === 0 && failedRenders.length === 0 ? (
            <p className="mt-3 text-xs text-[#157A4B]">No recent errors or skipped posts for this brand.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#C6A45B]/20 rounded-lg border border-red-200 bg-white">
              {failedRenders.slice(0, 4).map((job) => (
                <div key={job.jobId} className="px-3.5 py-2.5 text-xs">
                  <div className="font-semibold text-red-800">Render Failed · {job.title}</div>
                  <div className="mt-0.5 text-[#4A4236]">
                    {job.errorMessage || 'Video render failed before completion.'}
                  </div>
                </div>
              ))}
              {recentErrors.slice(0, 6).map((errRow, idx) => (
                <div key={String(errRow.id ?? idx)} className="px-3.5 py-2.5 text-xs">
                  <div className="font-semibold text-red-800">
                    {String(errRow.category || errRow.level || 'Error')}
                  </div>
                  <div className="mt-0.5 text-[#4A4236]">{String(errRow.message || '')}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
