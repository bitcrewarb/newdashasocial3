import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiFetch, buildMediaUrl } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import type { BrandSummaryItem } from '../shared/brandWorkspaceTypes';
import { AddBrandWizardModal } from '../components/brands/AddBrandWizardModal';

interface BrandsSummaryResponse {
  brands: BrandSummaryItem[];
  totals: {
    totalBrands: number;
    totalAccounts: number;
    connectedAccounts: number;
    generatedToday: number;
    upcomingScheduled: number;
    failedCount: number;
  };
  legacyUnassignedCounts: {
    videos: number;
    carousels: number;
    accounts: number;
    queue: number;
  };
}

export const BrandsDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [search, setSearch] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);

  const { data, isLoading, error, refetch } = useQuery<BrandsSummaryResponse>({
    queryKey: ['brands-summary'],
    queryFn: () => apiFetch<BrandsSummaryResponse>('/brands/summary'),
    refetchInterval: 30_000,
  });

  const brands = data?.brands || [];
  const totals = data?.totals;
  const legacy = data?.legacyUnassignedCounts;

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.handleLabel.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.contentTypes.some((c) => c.toLowerCase().includes(q))
    );
  }, [brands, search]);

  const legacyTotal = (legacy?.videos || 0) + (legacy?.carousels || 0) + (legacy?.accounts || 0) + (legacy?.queue || 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#C6A45B]/25 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[#1C1915] sm:text-3xl">Brands</h1>
          <p className="mt-1 text-sm text-[#4A4236]">
            Select a brand to manage its social accounts, generated files, publishing queue, and error logs in one isolated workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/test-posting')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#C6A45B]/45 bg-[#F8F5EE] px-3.5 py-2 text-xs font-semibold text-[#1C1915] transition hover:bg-[#EFE9DC]"
          >
            <FlaskConical className="h-4 w-4 text-[#9A7225]" />
            Test Posting
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#9A7225] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#825F1C]"
            >
              <Plus className="h-4 w-4" />
              Add New Brand
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Active Brands', value: totals?.totalBrands ?? 0, sub: `${totals?.connectedAccounts ?? 0} of ${totals?.totalAccounts ?? 0} accounts connected`, icon: Layers },
          { label: 'Generated Today', value: totals?.generatedToday ?? 0, sub: 'Videos, carousels & images', icon: Sparkles },
          { label: 'Upcoming Posts', value: totals?.upcomingScheduled ?? 0, sub: 'Scheduled across all brands', icon: CalendarClock },
          { label: 'Errors & Failed', value: totals?.failedCount ?? 0, sub: (totals?.failedCount ?? 0) > 0 ? 'Needs review inside brand logs' : 'No active failures', icon: (totals?.failedCount ?? 0) > 0 ? AlertTriangle : CheckCircle2, danger: (totals?.failedCount ?? 0) > 0 },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] p-4"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#4A4236]">
                <span>{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.danger ? 'text-red-700' : 'text-[#9A7225]'}`} />
              </div>
              <div className={`mt-2 text-2xl font-bold tabular-nums ${kpi.danger ? 'text-red-800' : 'text-[#1C1915]'}`}>
                {kpi.value}
              </div>
              <div className="mt-1 text-[11px] text-[#4A4236]">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Legacy unassigned notice */}
      {legacyTotal > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>Legacy unassigned records found:</strong>{' '}
              {legacy?.videos || 0} videos · {legacy?.carousels || 0} carousels · {legacy?.accounts || 0} social accounts · {legacy?.queue || 0} queue items are not yet assigned to a brand.
              {(legacy?.videos || 0) + (legacy?.carousels || 0) > 0
                ? ' Unqueued videos and carousels appear in Saved Files.'
                : ''}
              {(legacy?.queue || 0) > 0 ? ' Unassigned scheduled posts appear in All Posts.' : ''}
              {(legacy?.accounts || 0) > 0 ? ' Link unassigned accounts inside any brand’s Social Accounts tab.' : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {(legacy?.videos || 0) + (legacy?.carousels || 0) > 0 && (
              <button
                type="button"
                onClick={() => navigate('/settings?tab=files')}
                className="whitespace-nowrap font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
              >
                Open Saved Files
              </button>
            )}
            {(legacy?.queue || 0) > 0 && (
              <button
                type="button"
                onClick={() => navigate('/posts')}
                className="whitespace-nowrap font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
              >
                Open All Posts
              </button>
            )}
          </div>
        </div>
      )}

      {/* Search bar */}
      {brands.length > 0 && (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4A4236]/70" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brands, handles, or topics..."
            className="w-full rounded-lg border border-[#C6A45B]/35 bg-[#F8F5EE] py-2 pl-9 pr-3 text-sm text-[#1C1915] outline-none focus:border-[#9A7225]"
          />
        </div>
      )}

      {/* Main Content */}
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-16 text-sm text-[#4A4236]">
          <Loader2 className="h-5 w-5 animate-spin text-[#9A7225]" />
          Loading brands…
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-6 text-sm text-red-800">
          <p className="font-semibold">Could not load brands summary.</p>
          <p className="mt-1 text-xs">{error instanceof Error ? error.message : 'Unknown error'}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      ) : brands.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C6A45B]/50 bg-[#F8F5EE] px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFE9DC] text-[#9A7225]">
            <Layers className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-serif text-xl font-bold text-[#1C1915]">Create your first brand</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4A4236]">
            Each brand has completely isolated social accounts, daily content generation, publishing queues, and error logs so posts never cross-publish between brands.
          </p>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#9A7225] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#825F1C]"
            >
              <Plus className="h-4 w-4" />
              Add New Brand
            </button>
          ) : (
            <p className="mt-4 text-xs text-[#4A4236]">Ask an administrator to create a brand workspace.</p>
          )}
        </div>
      ) : filteredBrands.length === 0 ? (
        <div className="rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] px-6 py-12 text-center text-sm text-[#4A4236]">
          No brands match “{search}”.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBrands.map((brand) => {
            const hasErrors = brand.failedCount > 0 || brand.errorAccounts > 0;
            const hasWarnings = !hasErrors && brand.warningAccounts > 0;
            const healthLabel = hasErrors ? 'Needs Attention' : hasWarnings ? 'Warning' : brand.connectedAccounts > 0 ? 'Connected' : 'Setup Needed';
            const healthColor = hasErrors
              ? 'text-red-800'
              : hasWarnings
                ? 'text-amber-800'
                : brand.connectedAccounts > 0
                  ? 'text-[#157A4B]'
                  : 'text-[#4A4236]';

            const HealthIcon = hasErrors ? XCircle : hasWarnings ? AlertTriangle : CheckCircle2;

            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => navigate(`/brands/${brand.id}`)}
                className="group flex flex-col justify-between rounded-xl border border-[#C6A45B]/30 bg-[#F8F5EE] p-5 text-left transition hover:border-[#9A7225]/60 hover:bg-white"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#C6A45B]/35 bg-[#EFE9DC] font-serif text-lg font-bold text-[#9A7225]">
                      {brand.logoAssetId ? (
                        <img
                          src={buildMediaUrl(`/media/${brand.logoAssetId}/stream`)}
                          alt={brand.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        brand.name.slice(0, 1).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-serif text-lg font-bold text-[#1C1915] group-hover:text-[#9A7225]">
                        {brand.name}
                      </h2>
                      <p className="truncate text-xs text-[#4A4236]">
                        {brand.languageScope === 'hi' ? 'Hindi' : brand.languageScope === 'en' ? 'English' : 'Bilingual'}
                        {brand.handleLabel ? ` · ${brand.handleLabel}` : ''}
                        {' · '}
                        {brand.videoFormat}
                      </p>
                    </div>
                  </div>

                  {brand.description && (
                    <p className="mt-3 line-clamp-2 text-xs text-[#4A4236]">{brand.description}</p>
                  )}

                  <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold">
                    <HealthIcon className={`h-3.5 w-3.5 ${healthColor}`} />
                    <span className={healthColor}>{healthLabel}</span>
                    <span className="font-normal text-[#4A4236]">
                      · {brand.connectedAccounts}/{brand.totalAccounts} accounts connected
                    </span>
                  </div>

                  <p className="mt-1.5 text-[11px] text-[#4A4236]">
                    {brand.contentTypes.map((c) => c.replace(/_/g, ' ')).join(' · ')}
                  </p>
                </div>

                <div className="mt-5 border-t border-[#C6A45B]/20 pt-3">
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div>
                      <div className="text-sm font-bold tabular-nums text-[#1C1915]">{brand.generatedToday}</div>
                      <div className="text-[10px] text-[#4A4236]">Today</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold tabular-nums text-[#1C1915]">{brand.upcomingScheduled}</div>
                      <div className="text-[10px] text-[#4A4236]">Upcoming</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold tabular-nums text-[#157A4B]">{brand.publishedToday}</div>
                      <div className="text-[10px] text-[#4A4236]">Published</div>
                    </div>
                    <div>
                      <div className={`text-sm font-bold tabular-nums ${brand.failedCount > 0 ? 'text-red-700' : 'text-[#1C1915]'}`}>
                        {brand.failedCount}
                      </div>
                      <div className="text-[10px] text-[#4A4236]">Failed</div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-medium text-[#9A7225]">
                    <span>
                      {brand.autoGenerateEnabled ? 'Auto-gen ON' : 'Auto-gen OFF'} · {brand.autoPostEnabled ? 'Auto-post ON' : 'Auto-post OFF'}
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold group-hover:translate-x-0.5 transition">
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <AddBrandWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onCreated={(brandId) => {
          queryClient.invalidateQueries({ queryKey: ['brands-summary'] });
          navigate(`/brands/${brandId}`);
        }}
      />
    </div>
  );
};
