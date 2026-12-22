import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  Layers,
  LayoutDashboard,
  Loader2,
  Palette,
  ScrollText,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { apiFetch, buildMediaUrl } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import type { BrandContentItem, BrandDashboardPayload } from '../shared/brandWorkspaceTypes';
import { BrandOverviewTab } from '../components/brands/BrandOverviewTab';
import { BrandAccountsTab } from '../components/brands/BrandAccountsTab';
import { BrandContentTab } from '../components/brands/BrandContentTab';
import { BrandQueueTab, type QueueRow } from '../components/brands/BrandQueueTab';
import { BrandLogsTab } from '../components/brands/BrandLogsTab';
import { BrandStudioPage } from './BrandStudioPage';

type WorkspaceTab = 'overview' | 'accounts' | 'content' | 'queue' | 'logs' | 'studio';

const TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'accounts', label: 'Social Accounts', icon: Users },
  { id: 'content', label: 'Generated Content', icon: Layers },
  { id: 'queue', label: 'Publishing Queue', icon: CalendarClock },
  { id: 'logs', label: 'Logs & Errors', icon: ScrollText },
  { id: 'studio', label: 'Studio & Designs', icon: Palette },
];

export const BrandWorkspacePage: React.FC<{
  selectedDate: string;
  selectedLocationId: string;
}> = ({ selectedDate, selectedLocationId }) => {
  const { id } = useParams<{ id: string }>();
  const brandId = Number(id);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const rawTab = searchParams.get('tab') as WorkspaceTab | null;
  const activeTab: WorkspaceTab = rawTab && TABS.some((t) => t.id === rawTab) ? rawTab : 'overview';

  const [contentKind, setContentKind] = useState<'all' | 'video' | 'image' | 'carousel' | 'script'>('all');
  const [runningPack, setRunningPack] = useState(false);
  const [togglingControl, setTogglingControl] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const setTab = (tab: WorkspaceTab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  const dashboardQuery = useQuery<BrandDashboardPayload>({
    queryKey: ['brand-dashboard', brandId],
    enabled: Number.isInteger(brandId) && brandId > 0,
    queryFn: () => apiFetch<BrandDashboardPayload>(`/brands/${brandId}/dashboard`),
    refetchInterval: (query) => {
      const jobs = query.state.data?.generatingQueue || [];
      const hasActive = jobs.some((j) => ['PENDING', 'QUEUED', 'RUNNING', 'RETRYING'].includes(j.status));
      return hasActive ? 2_500 : 15_000;
    },
  });

  const contentQuery = useQuery<{ items: BrandContentItem[] }>({
    queryKey: ['brand-content', brandId, contentKind],
    enabled: Number.isInteger(brandId) && brandId > 0 && activeTab === 'content',
    queryFn: () => apiFetch<{ items: BrandContentItem[] }>(`/brands/${brandId}/content?kind=${contentKind}&limit=80`),
    refetchInterval: (query) => {
      const list = query.state.data?.items || [];
      const hasActive = list.some((i) => ['PENDING', 'QUEUED', 'RUNNING', 'RETRYING'].includes(i.status));
      return hasActive ? 2_500 : 15_000;
    },
  });

  const queueQuery = useQuery<{ queue: QueueRow[] }>({
    queryKey: ['brand-queue', brandId],
    enabled: Number.isInteger(brandId) && brandId > 0 && activeTab === 'queue',
    queryFn: () => apiFetch<{ queue: QueueRow[] }>(`/social/queue?brandGroupId=${brandId}&limit=150`),
    refetchInterval: 15_000,
  });

  const profilesQuery = useQuery<{
    profiles: Array<{ id: number; brandGroupId: number | null; platform: string; accountLabel: string; handle: string }>;
  }>({
    queryKey: ['social-profiles-unassigned'],
    enabled: isAdmin && activeTab === 'accounts',
    queryFn: () => apiFetch('/social/profiles'),
  });

  const unassignedAccounts = useMemo(
    () => (profilesQuery.data?.profiles || []).filter((p) => !p.brandGroupId),
    [profilesQuery.data]
  );

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['brand-dashboard', brandId] });
    queryClient.invalidateQueries({ queryKey: ['brand-content', brandId] });
    queryClient.invalidateQueries({ queryKey: ['brand-queue', brandId] });
    queryClient.invalidateQueries({ queryKey: ['brands-summary'] });
    queryClient.invalidateQueries({ queryKey: ['social-profiles-unassigned'] });
  };

  const handleToggleControl = async (patch: { autoGenerateEnabled?: boolean; autoPostEnabled?: boolean }) => {
    setTogglingControl(true);
    setNotice(null);
    try {
      await apiFetch(`/social/brand-groups/${brandId}/controls`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setNotice({ ok: true, text: 'Brand automation settings updated.' });
      refreshAll();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed to update controls.' });
    } finally {
      setTogglingControl(false);
    }
  };

  const handleRunPack = async () => {
    setRunningPack(true);
    setNotice(null);
    try {
      const res = await apiFetch<{
        decksCreated?: number;
        videoJobsQueued?: number;
        jobsQueued?: number;
        skippedReason?: string;
      }>(`/social/brand-groups/${brandId}/run-pack`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.skippedReason) {
        setNotice({ ok: false, text: res.skippedReason });
      } else {
        setNotice({
          ok: true,
          text: `Queued ${res.videoJobsQueued || 0} video(s), generated ${res.decksCreated || 0} deck(s), and scheduled ${res.jobsQueued || 0} post(s).`,
        });
      }
      refreshAll();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Could not run today pack.' });
    } finally {
      setRunningPack(false);
    }
  };

  const handleDeleteBrand = async () => {
    const brandName = dashboardQuery.data?.brand.name || 'this brand';
    if (
      !window.confirm(
        `Delete "${brandName}"? Any scheduled posts for this brand will be cancelled. Generated files remain preserved in storage.`
      )
    ) {
      return;
    }
    try {
      await apiFetch(`/social/brand-groups/${brandId}`, { method: 'DELETE' });
      queryClient.invalidateQueries({ queryKey: ['brands-summary'] });
      navigate('/');
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Could not delete brand.' });
    }
  };

  if (!Number.isInteger(brandId) || brandId <= 0) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-red-300 bg-red-50 p-6 text-sm text-red-800">
        Invalid brand ID. <Link to="/" className="underline">Return to Brands</Link>.
      </div>
    );
  }

  if (dashboardQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-[#4A4236]">
        <Loader2 className="h-5 w-5 animate-spin text-[#9A7225]" />
        Loading brand workspace…
      </div>
    );
  }

  if (dashboardQuery.error || !dashboardQuery.data) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-red-300 bg-red-50 p-6 text-sm text-red-800">
        <p className="font-semibold">Brand not found or failed to load.</p>
        <p className="mt-1 text-xs">{dashboardQuery.error instanceof Error ? dashboardQuery.error.message : 'Please check the URL.'}</p>
        <Link to="/" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Brands
        </Link>
      </div>
    );
  }

  const { brand, accounts } = dashboardQuery.data;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Top Breadcrumb + Header */}
      <div className="space-y-3 border-b border-[#C6A45B]/25 pb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A4236] hover:text-[#9A7225]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Brands
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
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
            <div>
              <h1 className="font-serif text-2xl font-bold tracking-tight text-[#1C1915]">{brand.name}</h1>
              <p className="text-xs text-[#4A4236]">
                {brand.languageScope === 'hi' ? 'Hindi' : brand.languageScope === 'en' ? 'English' : 'Bilingual'}
                {brand.handleLabel ? ` · ${brand.handleLabel}` : ''}
                {' · '}
                {brand.videoFormat}
                {' · '}
                {brand.connectedAccounts}/{brand.totalAccounts} accounts connected
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/test-posting?brandGroupId=${brand.id}`}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6A45B]/45 bg-[#F8F5EE] px-3 py-1.5 text-xs font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[#9A7225]" />
              Test Posting
            </Link>
            {isAdmin && (
              <button
                type="button"
                onClick={handleDeleteBrand}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Brand
              </button>
            )}
          </div>
        </div>

        {/* Notice */}
        {notice && (
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              notice.ok
                ? 'border-[#157A4B]/30 bg-[#157A4B]/10 text-[#157A4B]'
                : 'border-red-300 bg-red-50 text-red-800'
            }`}
          >
            {notice.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Brand health warning */}
        {brand.failedCount > 0 && activeTab !== 'logs' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                This brand has <strong>{brand.failedCount}</strong> failed post{brand.failedCount === 1 ? '' : 's'}.
                {brand.lastError ? ` Latest: ${brand.lastError}` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab('logs')}
              className="whitespace-nowrap font-semibold underline"
            >
              Inspect Logs & Errors
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="-mb-4 flex gap-1 overflow-x-auto pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTab(tab.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#9A7225] text-[#1C1915]'
                    : 'border-transparent text-[#4A4236] hover:border-[#C6A45B]/50 hover:text-[#1C1915]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#9A7225]' : 'text-[#4A4236]/75'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      <div className="pt-1">
        {activeTab === 'overview' && (
          <BrandOverviewTab
            dashboard={dashboardQuery.data}
            isAdmin={isAdmin}
            onNavigateTab={(t) => setTab(t)}
            onOpenStudio={(path) => navigate(path)}
            onRunPack={handleRunPack}
            runningPack={runningPack}
            onToggleControl={handleToggleControl}
            togglingControl={togglingControl}
          />
        )}

        {activeTab === 'accounts' && (
          <BrandAccountsTab
            brandId={brandId}
            accounts={accounts}
            unassignedAccounts={unassignedAccounts}
            isAdmin={isAdmin}
            onChanged={refreshAll}
          />
        )}

        {activeTab === 'content' && (
          <BrandContentTab
            brandId={brandId}
            items={contentQuery.data?.items || []}
            accounts={accounts}
            loading={contentQuery.isLoading}
            kindFilter={contentKind}
            onKindFilterChange={setContentKind}
            isAdmin={isAdmin}
            onChanged={refreshAll}
          />
        )}

        {activeTab === 'queue' && (
          <BrandQueueTab
            brandId={brandId}
            queue={queueQuery.data?.queue || []}
            loading={queueQuery.isLoading}
            isAdmin={isAdmin}
            onChanged={refreshAll}
          />
        )}

        {activeTab === 'logs' && <BrandLogsTab brandId={brandId} isAdmin={isAdmin} />}

        {activeTab === 'studio' && (
          <BrandStudioPage
            selectedDate={selectedDate}
            selectedLocationId={selectedLocationId}
            embeddedBrandId={brandId}
            initialTab="designs"
          />
        )}
      </div>
    </div>
  );
};
