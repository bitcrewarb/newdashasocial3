import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Layers,
  LayoutDashboard,
  MessageSquareQuote,
  Palette,
  PauseCircle,
  Play,
  Share2,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { KeptLordKey } from '../shared/templateRotation';
import {
  BrandDesignsGallery,
  StudioBaseTemplate,
  StudioDesignItem,
} from '../components/brand-studio/BrandDesignsGallery';
import { BrandHooksTab, StudioHookItem } from '../components/brand-studio/BrandHooksTab';
import { BrandIdentityTab } from '../components/brand-studio/BrandIdentityTab';
import { BrandTestLab } from '../components/brand-studio/BrandTestLab';

interface LinkedProfile {
  id: number;
  platform: 'youtube' | 'instagram' | 'facebook' | 'twitter';
  accountLabel: string;
  handle: string;
  languageScope: 'hi' | 'en' | 'common';
  contentTypes: string[];
  allowedFormats: string[];
  dailyCap: number;
  postsLast24h: number;
  queuedCount: number;
  windowStartIst: string;
  windowEndIst: string;
  isEnabled: boolean;
  isPausedByHealth: boolean;
  lastError: string | null;
}

interface StudioPageResponse {
  brandGroup: {
    id: number;
    groupKey: string;
    name: string;
    languageScope: 'hi' | 'en' | 'common';
    contentTypes: Array<'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry'>;
    signMode: 'top3' | 'all12' | 'triple4' | 'none';
    videoFormat: 'vertical' | 'landscape' | 'square';
    includeVideos: boolean;
    includeCarousels: boolean;
    includeImages: boolean;
    isEnabled: boolean;
    autoGenerateEnabled: boolean;
    autoPostEnabled: boolean;
    brandWordmark: string;
    handleLabel: string;
    websiteLabel: string;
    ctaTagline: string;
    ctaSubscribeLabel: string;
    ctaSubscribeSub: string;
    hashtagBase: string;
    rotationPool: 'all' | 'light' | 'dark' | 'lord';
    rotationLordKey: KeptLordKey | 'all';
    avoidSameDayRepeats: boolean;
    avoidPrevDayStreak: boolean;
    renderingCount?: number;
    queuedCount?: number;
    postedTodayCount?: number;
    notes: string;
  };
  identity: {
    brandWordmark: string;
    handleLabel: string;
    websiteLabel: string;
    ctaTagline: string;
    ctaSubscribeLabel: string;
    ctaSubscribeSub: string;
    hashtagBase: string;
  };
  readiness: {
    brandGroupId: number;
    activeDesignCount: number;
    totalDesignCount: number;
    activeHookCountTotal: number;
    activeHookCountHi: number;
    activeHookCountEn: number;
    hookCountOpening: number;
    hookCount3Rashi: number;
    readiness: {
      ready: boolean;
      errors: string[];
      warnings: string[];
    };
  };
  designs: StudioDesignItem[];
  hooks: StudioHookItem[];
  baseTemplates: StudioBaseTemplate[];
  linkedProfiles: LinkedProfile[];
  autopilotSummary?: {
    windowStartIst: string;
    windowEndIst: string;
    requireManualApproval: boolean;
  };
}

const LANG_LABEL_MAP: Record<string, string> = {
  hi: 'Hindi (हिन्दी)',
  en: 'English',
  common: 'Common (HI + EN)',
};

const SIGN_MODE_LABEL: Record<string, string> = {
  triple4: '4 Reels (3 Signs Each)',
  top3: 'Top 3 Zodiac Signs',
  all12: 'All 12 Zodiac Signs',
  none: 'Topic Single Format',
};

export const BrandStudioPage: React.FC<{
  selectedDate: string;
  selectedLocationId: string;
  embeddedBrandId?: number;
  initialTab?: 'overview' | 'designs' | 'hooks' | 'test-lab' | 'identity';
}> = ({ selectedDate, selectedLocationId, embeddedBrandId, initialTab }) => {
  const { id } = useParams<{ id: string }>();
  const brandGroupId = embeddedBrandId ?? Number(id);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'overview' | 'designs' | 'hooks' | 'test-lab' | 'identity'>(
    initialTab || 'overview'
  );
  const [notice, setNotice] = useState<{
    ok: boolean;
    text: string;
    links?: Array<{ label: string; to: string }>;
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [testDesignPreset, setTestDesignPreset] = useState<string | null>(null);
  const [testMediaPreset, setTestMediaPreset] = useState<'video' | 'carousel' | 'image' | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['brand-studio', brandGroupId],
    enabled: Number.isInteger(brandGroupId) && brandGroupId > 0,
    queryFn: () => apiFetch<StudioPageResponse>(`/social/brand-groups/${brandGroupId}/studio`),
  });

  const refreshStudio = () => {
    queryClient.invalidateQueries({ queryKey: ['brand-studio', brandGroupId] });
    queryClient.invalidateQueries({ queryKey: ['social-profiles'] });
  };

  const handleToggleBrandControls = async (patch: {
    autoGenerateEnabled?: boolean;
    autoPostEnabled?: boolean;
    pauseAll?: boolean;
  }) => {
    if (!data?.brandGroup) return;
    setBusy('controls');
    setNotice(null);
    try {
      const res = await apiFetch<{ cancelledRenders?: number }>(
        `/social/brand-groups/${brandGroupId}/controls`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        }
      );
      setNotice({
        ok: true,
        text: patch.pauseAll
          ? `Paused "${data.brandGroup.name}"${res.cancelledRenders ? ` and cancelled ${res.cancelledRenders} render job(s)` : ''}.`
          : `Updated automation controls for "${data.brandGroup.name}".`,
      });
      refreshStudio();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Could not update Brand controls.' });
    } finally {
      setBusy(null);
    }
  };

  const handleRunBrandPack = async () => {
    if (!data?.brandGroup) return;
    setBusy('run_pack');
    setNotice(null);
    try {
      const res = await apiFetch<{
        decksCreated: number;
        videoJobsQueued?: number;
        jobsQueued: number;
        skippedReason?: string;
      }>(`/social/brand-groups/${brandGroupId}/run-pack`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.skippedReason) {
        setNotice({ ok: false, text: res.skippedReason });
      } else {
        const videosQueued = res.videoJobsQueued ?? 0;
        const decks = res.decksCreated ?? 0;
        const slots = res.jobsQueued ?? 0;
        setNotice({
          ok: true,
          text: `${data.brandGroup.name}: Queued ${videosQueued} video(s), created ${decks} image/carousel pack(s), and scheduled ${slots} social post slot(s).`,
          links: [
            { label: 'View Images & Slides', to: '/today?tab=images' },
            { label: 'View Videos', to: '/today?tab=videos' },
            { label: 'View Post Schedule', to: '/schedule' },
            { label: 'Activity & Health', to: '/activity' },
          ],
        });
      }
      refreshStudio();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Could not run Brand pack.' });
    } finally {
      setBusy(null);
    }
  };

  const handleLaunchTestWithDesign = (
    templateId: string,
    mediaType: 'video' | 'carousel' | 'image'
  ) => {
    setTestDesignPreset(templateId);
    setTestMediaPreset(mediaType);
    setActiveTab('test-lab');
  };

  if (!Number.isInteger(brandGroupId) || brandGroupId <= 0) {
    return (
      <div className="max-w-4xl mx-auto py-12 space-y-4">
        <Link
          to="/social"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A7225] hover:text-[#1C1915]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Social Accounts & Brands</span>
        </Link>
        <div className="bg-white border border-red-500/35 rounded-xl p-6 text-sm text-red-900">
          Invalid Brand ID.
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#9A7225]">
        <div className="h-7 w-7 rounded-full border-2 border-[#9A7225] border-t-transparent animate-spin" />
        <span>Loading Brand Studio workspace...</span>
      </div>
    );
  }

  if (error || !data?.brandGroup) {
    return (
      <div className="max-w-4xl mx-auto py-12 space-y-4">
        <Link
          to="/social"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A7225] hover:text-[#1C1915]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Social Accounts & Brands</span>
        </Link>
        <div className="bg-white border border-red-500/35 rounded-xl p-6 text-sm text-red-900">
          {error instanceof Error ? error.message : 'Brand not found.'}
        </div>
      </div>
    );
  }

  const brand = data.brandGroup;
  const { identity, readiness, designs, hooks, baseTemplates, linkedProfiles } = data;
  const defaultTopic = brand.contentTypes[0] || 'rashifal';
  const defaultLang: 'hi' | 'en' = brand.languageScope === 'en' ? 'en' : 'hi';
  const defaultHookCat: 'hook' | 'reel_hook_3rashi' =
    defaultTopic === 'rashifal' ? 'reel_hook_3rashi' : 'hook';
  const allPaused = !brand.autoGenerateEnabled && !brand.autoPostEnabled;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Top Breadcrumb Navigation */}
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/social"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A4236] hover:text-[#1C1915] bg-white px-3 py-1.5 rounded-lg border border-[#C6A45B]/35"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#9A7225]" />
          <span>All Brands & Social Accounts</span>
        </Link>
        <div className="text-xs text-[#6E6557] whitespace-nowrap shrink-0">
          Isolated Brand Studio · ID <span className="font-mono tabular-nums">{brand.id}</span>
        </div>
      </div>

      {/* Hero Summary Card */}
      <section className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1915] tracking-tight">
                {brand.name}
              </h1>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded border ${
                  readiness.readiness.ready
                    ? 'bg-[#EBF5F0] border-emerald-600/30 text-emerald-900'
                    : 'bg-amber-50 border-amber-500/40 text-amber-950'
                }`}
              >
                {readiness.readiness.ready ? 'Ready' : 'Setup Needed'}
              </span>
              {allPaused && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded border bg-stone-100 border-stone-300 text-stone-700">
                  Paused
                </span>
              )}
            </div>
            <div className="text-xs text-[#4A4236] flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>Wordmark: <strong>{identity.brandWordmark}</strong></span>
              <span>·</span>
              <span>Handle: <strong>{identity.handleLabel}</strong></span>
              <span>·</span>
              <span>Website: <strong>{identity.websiteLabel}</strong></span>
              <span>·</span>
              <span>Tag: <strong>{identity.hashtagBase}</strong></span>
            </div>
            <div className="text-xs text-[#6E6557]">
              Topics: <strong className="text-[#1C1915]">{brand.contentTypes.join(', ')}</strong>
              {' · '}
              Language: <strong className="text-[#1C1915]">{LANG_LABEL_MAP[brand.languageScope]}</strong>
              {' · '}
              Formats:{' '}
              <strong className="text-[#1C1915]">
                {[
                  brand.includeVideos ? `Video (${brand.videoFormat})` : null,
                  brand.includeCarousels ? 'Carousel' : null,
                  brand.includeImages ? 'Image' : null,
                ]
                  .filter(Boolean)
                  .join(' + ')}
              </strong>
            </div>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
              <button
                type="button"
                disabled={busy === 'controls'}
                onClick={() => handleToggleBrandControls({ autoGenerateEnabled: !brand.autoGenerateEnabled })}
                className={`px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                  brand.autoGenerateEnabled
                    ? 'bg-[#EBF5F0] border-emerald-600/35 text-emerald-900'
                    : 'bg-[#F8F5EE] border-[#C6A45B]/35 text-[#4A4236]'
                }`}
              >
                Auto-Generate: {brand.autoGenerateEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                disabled={busy === 'controls'}
                onClick={() => handleToggleBrandControls({ autoPostEnabled: !brand.autoPostEnabled })}
                className={`px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                  brand.autoPostEnabled
                    ? 'bg-[#EBF5F0] border-emerald-600/35 text-emerald-900'
                    : 'bg-[#F8F5EE] border-[#C6A45B]/35 text-[#4A4236]'
                }`}
              >
                Auto-Post: {brand.autoPostEnabled ? 'ON' : 'OFF'}
              </button>
              {!allPaused && (
                <button
                  type="button"
                  disabled={busy === 'controls'}
                  onClick={() => handleToggleBrandControls({ pauseAll: true })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 border border-red-500/35 text-red-800 font-medium"
                >
                  <PauseCircle className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy === 'run_pack'}
                onClick={handleRunBrandPack}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{busy === 'run_pack' ? 'Starting...' : 'Run Pack'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Tabular KPI Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#C6A45B]/25">
          <div className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/25 px-3.5 py-2.5">
            <div className="text-[11px] text-[#6E6557]">Isolated Designs</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5 text-lg font-semibold text-[#1C1915] tabular-nums">
              <span>{readiness.activeDesignCount}</span>
              <span className="text-[11px] font-normal text-[#6E6557] whitespace-nowrap">
                active / {readiness.totalDesignCount} total
              </span>
            </div>
          </div>
          <div className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/25 px-3.5 py-2.5">
            <div className="text-[11px] text-[#6E6557]">Isolated Hooks</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5 text-lg font-semibold text-[#1C1915] tabular-nums">
              <span>{readiness.activeHookCountTotal}</span>
              <span className="text-[11px] font-normal text-[#6E6557] whitespace-nowrap">
                ({readiness.activeHookCountHi} HI · {readiness.activeHookCountEn} EN)
              </span>
            </div>
          </div>
          <div className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/25 px-3.5 py-2.5">
            <div className="text-[11px] text-[#6E6557]">Linked Social Channels</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5 text-lg font-semibold text-[#1C1915] tabular-nums">
              <span>{linkedProfiles.length}</span>
              <span className="text-[11px] font-normal text-[#6E6557] whitespace-nowrap">
                ({linkedProfiles.filter((p) => p.isEnabled).length} enabled)
              </span>
            </div>
          </div>
          <div className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/25 px-3.5 py-2.5">
            <div className="text-[11px] text-[#6E6557]">Queue &amp; Today</div>
            <div className="text-xs sm:text-sm font-semibold text-[#1C1915] tabular-nums pt-1">
              {brand.renderingCount || 0} rendering · {brand.queuedCount || 0} queued · {brand.postedTodayCount || 0} posted
            </div>
          </div>
        </div>

        {readiness.readiness.errors.length > 0 && (
          <div className="rounded-lg bg-amber-50 border border-amber-500/40 px-4 py-2.5 text-xs text-amber-950 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{readiness.readiness.errors.join(' ')}</span>
          </div>
        )}
      </section>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs border space-y-2 ${
            notice.ok
              ? 'bg-[#EBF5F0] border-emerald-600/35 text-emerald-950'
              : 'bg-red-50 border-red-500/35 text-red-900'
          }`}
        >
          <div>{notice.text}</div>
          {notice.links && notice.links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {notice.links.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="inline-flex items-center px-2.5 py-1 rounded-md bg-white border border-emerald-700/25 text-[11px] font-medium text-emerald-900 hover:bg-emerald-50 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Brand Studio sections"
        className="flex flex-wrap items-center gap-2 border-b border-[#C6A45B]/35 pb-3"
      >
        {(
          [
            ['overview', 'Overview & Accounts', LayoutDashboard],
            ['designs', `Designs Preview (${readiness.activeDesignCount})`, Palette],
            ['hooks', `Hooks Library (${readiness.activeHookCountTotal})`, MessageSquareQuote],
            ['test-lab', 'Test Lab (Video · Carousel · Image)', FlaskConical],
            ['identity', 'Identity & Rotation', Layers],
          ] as const
        ).map(([tId, tLabel, Icon]) => {
          const selected = activeTab === tId;
          return (
            <button
              key={tId}
              role="tab"
              aria-selected={selected}
              type="button"
              onClick={() => setActiveTab(tId)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border transition-colors ${
                selected
                  ? 'bg-[#1C1915] border-[#1C1915] text-[#F8F5EE]'
                  : 'bg-white border-[#C6A45B]/35 text-[#4A4236] hover:text-[#1C1915] hover:bg-[#FAF8F3]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${selected ? 'text-[#D99B32]' : 'text-[#9A7225]'}`} />
              <span>{tLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Full Brand Configuration & Readiness */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#1C1915]">Brand Configuration Summary</h2>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div>
                  <dt className="text-[#6E6557]">Brand Name</dt>
                  <dd className="font-medium text-[#1C1915]">{brand.name}</dd>
                </div>
                <div>
                  <dt className="text-[#6E6557]">Content Topics</dt>
                  <dd className="font-medium text-[#1C1915]">{brand.contentTypes.join(', ')}</dd>
                </div>
                <div>
                  <dt className="text-[#6E6557]">Languages</dt>
                  <dd className="font-medium text-[#1C1915]">{LANG_LABEL_MAP[brand.languageScope]}</dd>
                </div>
                <div>
                  <dt className="text-[#6E6557]">Rashifal Grouping</dt>
                  <dd className="font-medium text-[#1C1915]">{SIGN_MODE_LABEL[brand.signMode] || brand.signMode}</dd>
                </div>
                <div>
                  <dt className="text-[#6E6557]">Video Format</dt>
                  <dd className="font-medium text-[#1C1915] uppercase">{brand.videoFormat}</dd>
                </div>
                <div>
                  <dt className="text-[#6E6557]">Design Rotation Pool</dt>
                  <dd className="font-medium text-[#1C1915]">
                    {brand.rotationPool} {brand.rotationPool === 'lord' ? `(${brand.rotationLordKey})` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6E6557]">Opening Hooks</dt>
                  <dd className="font-medium text-[#1C1915] tabular-nums">{readiness.hookCountOpening}</dd>
                </div>
                <div>
                  <dt className="text-[#6E6557]">3-Rashi Reel Hooks</dt>
                  <dd className="font-medium text-[#1C1915] tabular-nums">{readiness.hookCount3Rashi}</dd>
                </div>
              </dl>
              {brand.notes && (
                <div className="pt-2 border-t border-[#C6A45B]/20 text-xs text-[#6E6557]">
                  Notes: <span className="text-[#1C1915]">{brand.notes}</span>
                </div>
              )}
            </div>

            <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#1C1915]">Quick Studio Actions</h2>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('designs')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#1C1915] font-medium"
                >
                  <Palette className="h-3.5 w-3.5 text-[#9A7225]" />
                  <span>Browse &amp; Preview {designs.length} Designs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('test-lab')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>Open Test Lab</span>
                </button>
              </div>
              {readiness.readiness.ready && (
                <div className="rounded-lg bg-[#EBF5F0] border border-emerald-600/30 px-3 py-2 text-xs text-emerald-950 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    All isolation checks pass — {readiness.activeDesignCount} active designs and {readiness.activeHookCountTotal} active hooks are ready.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Linked Social Accounts for THIS Brand */}
          <div className="lg:col-span-6 bg-white border border-[#C6A45B]/35 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-[#9A7225]" />
                <h2 className="text-sm font-semibold text-[#1C1915]">
                  Linked Social Accounts ({linkedProfiles.length})
                </h2>
              </div>
              <Link
                to="/social"
                className="text-xs font-medium text-[#9A7225] hover:underline"
              >
                Manage Connections →
              </Link>
            </div>
            {linkedProfiles.length === 0 ? (
              <div className="rounded-lg bg-[#F8F5EE] border border-dashed border-[#C6A45B]/45 p-5 text-xs text-[#6E6557] space-y-2">
                <p>
                  No live YouTube, Instagram, Facebook, or X accounts are linked to <strong>{brand.name}</strong> yet.
                </p>
                <p>
                  You can still preview designs and run full dry-run tests in the <strong>Test Lab</strong> tab before connecting accounts on the Social Accounts page.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {linkedProfiles.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/30 p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1C1915] truncate">
                        {p.accountLabel}{' '}
                        <span className="font-normal text-[#6E6557]">({p.platform.toUpperCase()})</span>
                      </div>
                      <div className="text-[11px] text-[#6E6557] truncate">
                        {p.handle} · {p.allowedFormats.join(' + ')} · {p.windowStartIst}–{p.windowEndIst} IST
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${
                          p.isEnabled && !p.isPausedByHealth
                            ? 'bg-[#EBF5F0] border-emerald-600/30 text-emerald-900'
                            : 'bg-white border-stone-300 text-stone-600'
                        }`}
                      >
                        {p.isPausedByHealth ? 'Paused' : p.isEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                      <div className="text-[10px] text-[#6E6557] tabular-nums mt-0.5">
                        {p.postsLast24h}/{p.dailyCap} today · {p.queuedCount} queued
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'designs' && (
        <BrandDesignsGallery
          brandGroupId={brand.id}
          brandName={brand.name}
          wordmark={identity.brandWordmark}
          handleLabel={identity.handleLabel}
          websiteLabel={identity.websiteLabel}
          defaultContentType={defaultTopic}
          defaultLanguage={defaultLang}
          defaultVideoFormat={brand.videoFormat}
          selectedDate={selectedDate}
          selectedLocationId={selectedLocationId}
          designs={designs}
          baseTemplates={baseTemplates}
          isAdmin={isAdmin}
          onRefresh={refreshStudio}
          onNotice={setNotice}
          onLaunchTestWithDesign={handleLaunchTestWithDesign}
        />
      )}

      {activeTab === 'hooks' && (
        <BrandHooksTab
          brandGroupId={brand.id}
          brandName={brand.name}
          defaultLanguage={defaultLang}
          defaultCategory={defaultHookCat}
          hooks={hooks}
          isAdmin={isAdmin}
          onRefresh={refreshStudio}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'test-lab' && (
        <BrandTestLab
          key={brand.id}
          brandGroup={brand}
          designs={designs}
          selectedDate={selectedDate}
          selectedLocationId={selectedLocationId}
          preselectedTemplateId={testDesignPreset}
          preselectedMediaType={testMediaPreset}
          onNotice={setNotice}
        />
      )}

      {activeTab === 'identity' && (
        <BrandIdentityTab
          brandGroup={brand}
          identityDefaults={identity}
          isAdmin={isAdmin}
          onRefresh={refreshStudio}
          onNotice={setNotice}
        />
      )}
    </div>
  );
};
