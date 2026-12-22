import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Play,
  Send,
  StopCircle,
  Trash2,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch, buildMediaUrl, downloadAuthenticatedFile } from '../../services/api';
import { AuthenticatedVideoPlayer } from '../AuthenticatedVideoPlayer';
import type { BrandAccountCard, BrandContentItem } from '../../shared/brandWorkspaceTypes';
import { SchedulePostModal } from './SchedulePostModal';

interface BrandContentTabProps {
  brandId: number;
  items: BrandContentItem[];
  accounts: BrandAccountCard[];
  loading: boolean;
  kindFilter: 'all' | 'video' | 'image' | 'carousel' | 'script';
  onKindFilterChange: (k: 'all' | 'video' | 'image' | 'carousel' | 'script') => void;
  isAdmin: boolean;
  onChanged: () => void;
}

type StatusBucket = 'all' | 'generating' | 'generated' | 'queued' | 'failed';

function isGeneratingStatus(status: string): boolean {
  return status === 'PENDING' || status === 'QUEUED' || status === 'RUNNING' || status === 'RETRYING';
}

function getContentBucket(item: BrandContentItem): Exclude<StatusBucket, 'all'> {
  if (isGeneratingStatus(item.status)) return 'generating';
  const hasFailedDest = item.destinations.some((d) => d.status === 'FAILED');
  if (
    item.status === 'FAILED' ||
    item.status === 'CANCELLED' ||
    item.approvalStatus === 'rejected' ||
    hasFailedDest ||
    (Boolean(item.errorMessage) && !item.fileExists && item.kind !== 'script')
  ) {
    return 'failed';
  }
  const hasQueuedDest = item.destinations.some((d) => d.status === 'SCHEDULED' || d.status === 'UPLOADING');
  if (hasQueuedDest) return 'queued';
  return 'generated';
}

export const BrandContentTab: React.FC<BrandContentTabProps> = ({
  brandId,
  items,
  accounts,
  loading,
  kindFilter,
  onKindFilterChange,
  isAdmin,
  onChanged,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusBucket>('all');
  const [scheduleTarget, setScheduleTarget] = useState<BrandContentItem | null>(null);
  const [previewItem, setPreviewItem] = useState<BrandContentItem | null>(null);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [confirmClearFailed, setConfirmClearFailed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const out = { all: items.length, generating: 0, generated: 0, queued: 0, failed: 0 };
    for (const item of items) {
      out[getContentBucket(item)] += 1;
    }
    return out;
  }, [items]);

  const generatingItems = useMemo(
    () => items.filter((item) => isGeneratingStatus(item.status)),
    [items]
  );

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => getContentBucket(item) === statusFilter);
  }, [items, statusFilter]);

  const handleCarouselApproval = async (item: BrandContentItem, approvalStatus: 'approved' | 'rejected') => {
    setBusyUid(item.uid);
    setError(null);
    try {
      await apiFetch(`/carousels/${item.id}/approval`, {
        method: 'POST',
        body: JSON.stringify({ approvalStatus }),
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval update failed.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleCancelRender = async (item: BrandContentItem) => {
    if (!item.jobId) return;
    setBusyUid(item.uid);
    setError(null);
    try {
      await apiFetch(`/videos/jobs/${encodeURIComponent(item.jobId)}/cancel`, { method: 'POST' });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel render.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRecoverQueued = async () => {
    setBusyUid('recover_queued');
    setError(null);
    try {
      await apiFetch('/videos/recover-queued', { method: 'POST' });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resume queued renders.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteItem = async (item: BrandContentItem) => {
    setBusyUid(item.uid);
    setError(null);
    setNotice(null);
    try {
      if (item.kind === 'video' && item.jobId) {
        await apiFetch(`/videos/jobs/${encodeURIComponent(item.jobId)}`, { method: 'DELETE' });
      } else if (item.kind === 'carousel' || item.kind === 'image') {
        await apiFetch(`/carousels/${item.id}`, { method: 'DELETE' });
      }
      setConfirmDeleteUid(null);
      if (previewItem?.uid === item.uid) setPreviewItem(null);
      setNotice(`Deleted "${item.title}".`);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteFailedDest = async (queueId: number) => {
    setBusyUid(`queue_${queueId}`);
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/social/queue/${queueId}`, { method: 'DELETE' });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove failed queue entry.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleClearAllFailed = async () => {
    setBusyUid('clear_failed');
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ deletedVideos: number; deletedDecks: number; deletedQueueItems: number }>(
        `/brands/${brandId}/content/clear-failed`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      setConfirmClearFailed(false);
      const total = res.deletedVideos + res.deletedDecks + res.deletedQueueItems;
      setNotice(
        total > 0
          ? `Cleared ${res.deletedVideos} failed video(s), ${res.deletedDecks} rejected/missing deck(s), and ${res.deletedQueueItems} failed queue post(s).`
          : 'No failed items needed removal.'
      );
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear failed items.');
    } finally {
      setBusyUid(null);
    }
  };

  const handlePublishNow = async (item: BrandContentItem) => {
    const targets = item.destinations.filter((d) => d.status === 'SCHEDULED');
    if (targets.length === 0) return;
    setBusyUid(item.uid);
    setError(null);
    setNotice(null);
    const postedLabels: string[] = [];
    const failedReasons: string[] = [];
    let anyDryRun = false;
    try {
      for (const dest of targets) {
        try {
          const res = await apiFetch<{
            ok: boolean;
            status: string;
            dryRun?: boolean;
            remoteUrl?: string | null;
            errorMessage?: string | null;
          }>(`/social/queue/${dest.queueId}/publish-now`, { method: 'POST', body: JSON.stringify({}) });
          if (res.ok) {
            postedLabels.push(dest.accountLabel || dest.platform.toUpperCase());
            if (res.dryRun) anyDryRun = true;
          } else {
            failedReasons.push(`${dest.accountLabel || dest.platform}: ${res.errorMessage || res.status}`);
          }
        } catch (err) {
          failedReasons.push(
            `${dest.accountLabel || dest.platform}: ${err instanceof Error ? err.message : 'Publish failed.'}`
          );
        }
      }
      if (postedLabels.length > 0) {
        setNotice(
          anyDryRun
            ? `Posted (dry-run) to ${postedLabels.join(', ')} and removed from publish queue.`
            : `Posted live to ${postedLabels.join(', ')} and removed from publish queue.`
        );
      }
      if (failedReasons.length > 0) {
        setError(failedReasons.join(' | '));
      }
      onChanged();
    } finally {
      setBusyUid(null);
    }
  };

  const handleDownload = async (item: BrandContentItem) => {
    if (!item.downloadUrl) return;
    setBusyUid(item.uid);
    setError(null);
    try {
      const ext = item.kind === 'video' ? 'mp4' : 'png';
      const sep = item.downloadUrl.includes('?') ? '&' : '?';
      await downloadAuthenticatedFile(
        item.kind === 'video' ? `${item.downloadUrl}${sep}download=1` : item.downloadUrl,
        `${item.title.replace(/[^a-z0-9_-]+/gi, '_')}.${ext}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setBusyUid(null);
    }
  };

  const openPreview = (item: BrandContentItem) => {
    setPreviewSlideIdx(0);
    setPreviewItem(item);
  };

  return (
    <div className="space-y-4">
      {/* Header + Type filter */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1C1915]">Generated Content &amp; Render Queue</h3>
          <p className="text-xs text-[#4A4236]">
            Full list of generating, queued, generated, and failed content with thumbnails, reasons, and scheduled destinations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#C6A45B]/30 bg-[#EFE9DC] p-1">
          {([
            { id: 'all', label: 'All' },
            { id: 'video', label: 'Videos' },
            { id: 'carousel', label: 'Carousels' },
            { id: 'image', label: 'Images' },
            { id: 'script', label: 'Scripts' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onKindFilterChange(tab.id)}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition ${
                kindFilter === tab.id ? 'bg-white text-[#1C1915] shadow-sm' : 'text-[#4A4236] hover:text-[#1C1915]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Status Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          { id: 'all', label: `All (${counts.all})`, tone: 'neutral' },
          { id: 'generating', label: `Generating Queue (${counts.generating})`, tone: 'amber' },
          { id: 'queued', label: `On Publish Queue (${counts.queued})`, tone: 'gold' },
          { id: 'generated', label: `Generated (${counts.generated})`, tone: 'green' },
          { id: 'failed', label: `Failed (${counts.failed})`, tone: 'red' },
        ] as const).map((pill) => {
          const active = statusFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums transition ${
                active
                  ? 'border-[#1C1915] bg-[#1C1915] text-[#F8F5EE]'
                  : pill.tone === 'red' && counts.failed > 0
                    ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
                    : pill.tone === 'amber' && counts.generating > 0
                      ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      : 'border-[#C6A45B]/35 bg-[#F8F5EE] text-[#4A4236] hover:bg-[#EFE9DC]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}

        {isAdmin && counts.failed > 0 && (
          <div className="ml-auto flex items-center gap-1.5">
            {!confirmClearFailed ? (
              <button
                type="button"
                onClick={() => setConfirmClearFailed(true)}
                disabled={busyUid === 'clear_failed'}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Failed ({counts.failed})
              </button>
            ) : (
              <div className="flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-xs">
                <span className="font-semibold text-red-900">Remove all failed?</span>
                <button
                  type="button"
                  onClick={handleClearAllFailed}
                  disabled={busyUid === 'clear_failed'}
                  className="inline-flex items-center gap-1 rounded bg-red-700 px-2 py-0.5 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                >
                  {busyUid === 'clear_failed' && <Loader2 className="h-3 w-3 animate-spin" />}
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearFailed(false)}
                  disabled={busyUid === 'clear_failed'}
                  className="rounded border border-red-200 bg-white px-2 py-0.5 font-medium text-red-800 hover:bg-red-100"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Generating Queue Notice (only on All / Generating Queue tabs — never on Generated, Failed, or Publish Queue tabs) */}
      {generatingItems.length > 0 && statusFilter === 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <Loader2 className="h-4 w-4 animate-spin text-amber-800" />
            <span>
              {(() => {
                const running = generatingItems.filter((g) => g.status === 'RUNNING').length;
                const waiting = generatingItems.length - running;
                return `${running > 0 ? `${running} rendering` : '0 rendering'}${waiting > 0 ? ` · ${waiting} waiting in queue` : ''}`;
              })()}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {generatingItems.some((g) => g.status === 'QUEUED' || g.status === 'PENDING') && (
              <button
                type="button"
                onClick={handleRecoverQueued}
                disabled={busyUid === 'recover_queued'}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
              >
                {busyUid === 'recover_queued' && <Loader2 className="h-3 w-3 animate-spin" />}
                Resume Queue
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusFilter('generating')}
              className="whitespace-nowrap font-semibold underline underline-offset-2 hover:text-amber-800"
            >
              Show only generating ({generatingItems.length})
            </button>
          </div>
        </div>
      )}

      {generatingItems.length > 0 &&
        statusFilter === 'generating' &&
        generatingItems.some((g) => g.status === 'QUEUED' || g.status === 'PENDING') && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/90 px-3.5 py-2 text-xs text-amber-950">
            <span>
              Render worker processes 1 video at a time; queued items start automatically in order.
            </span>
            <button
              type="button"
              onClick={handleRecoverQueued}
              disabled={busyUid === 'recover_queued'}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              {busyUid === 'recover_queued' && <Loader2 className="h-3 w-3 animate-spin" />}
              Resume Queue
            </button>
          </div>
        )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#157A4B]/30 bg-[#157A4B]/10 px-3 py-2 text-xs text-[#157A4B]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="rounded p-0.5 hover:bg-[#157A4B]/15"
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-14 text-sm text-[#4A4236]">
          <Loader2 className="h-5 w-5 animate-spin text-[#9A7225]" />
          Loading generated files…
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#F8F5EE] px-6 py-12 text-center text-sm text-[#4A4236]">
          {items.length === 0
            ? 'No generated content for this brand yet. Use New Video, New Carousel / Image, or Run Today Pack from Overview.'
            : 'No content matches the selected status filter.'}
        </div>
      ) : (
        /* Proper List View */
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const KindIcon =
              item.kind === 'video' ? Video : item.kind === 'carousel' ? Layers : item.kind === 'script' ? FileText : ImageIcon;
            const bucket = getContentBucket(item);
            const generating = bucket === 'generating';
            const failed = bucket === 'failed';
            const queued = bucket === 'queued';
            const published = item.destinations.some((d) => d.status === 'PUBLISHED');
            const canPreview =
              item.fileExists && Boolean(item.previewUrl) && (item.kind === 'video' || item.kind === 'image' || item.kind === 'carousel');
            const canSchedule =
              isAdmin &&
              (item.kind === 'video'
                ? item.status === 'COMPLETED' && item.fileExists
                : (item.kind === 'carousel' || item.kind === 'image') && item.fileExists);

            const thumbFailed = Boolean(failedThumbs[item.uid]);
            const failedDestinations = item.destinations.filter((d) => d.status === 'FAILED' && d.errorMessage);
            const scheduledDestinations = item.destinations.filter((d) => d.status === 'SCHEDULED' || d.status === 'UPLOADING');

            const rowContainerClass = failed
              ? 'border-red-300 bg-red-50/60'
              : generating
                ? 'border-amber-300 bg-amber-50/60'
                : queued
                  ? 'border-[#C6A45B]/60 bg-[#F8F5EE]'
                  : 'border-[#C6A45B]/30 bg-white';

            const statusLabel = generating
              ? `GENERATING (${item.status}) · ${item.progress ?? 0}%`
              : failed
                ? item.status === 'CANCELLED'
                  ? 'CANCELLED'
                  : item.approvalStatus === 'rejected'
                    ? 'REJECTED'
                    : 'FAILED'
                : queued
                  ? 'QUEUED FOR PUBLISH'
                  : published
                    ? 'PUBLISHED'
                    : 'GENERATED & READY';

            const StatusIcon = generating
              ? Loader2
              : failed
                ? XCircle
                : queued
                  ? Clock
                  : CheckCircle2;

            const statusColorClass = generating
              ? 'text-amber-800'
              : failed
                ? 'text-red-800'
                : queued
                  ? 'text-[#9A7225]'
                  : 'text-[#157A4B]';

            return (
              <div
                key={item.uid}
                className={`rounded-xl border p-4 transition ${rowContainerClass}`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {/* Thumbnail Box */}
                  <button
                    type="button"
                    onClick={() => (canPreview ? openPreview(item) : undefined)}
                    disabled={!canPreview}
                    className={`group relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#C6A45B]/35 bg-[#EFE9DC] sm:h-28 sm:w-28 ${
                      canPreview ? 'cursor-pointer hover:border-[#9A7225]' : 'cursor-default'
                    }`}
                    aria-label={canPreview ? `Preview ${item.title}` : item.title}
                  >
                    {!thumbFailed && item.previewUrl && item.fileExists && (item.kind === 'image' || item.kind === 'carousel') ? (
                      <>
                        <img
                          src={buildMediaUrl(item.previewUrl)}
                          alt={item.title}
                          loading="lazy"
                          onError={() => setFailedThumbs((prev) => ({ ...prev, [item.uid]: true }))}
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                        {item.kind === 'carousel' && item.slideCount > 1 && (
                          <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                            {item.slideCount} slides
                          </span>
                        )}
                      </>
                    ) : !thumbFailed && item.previewUrl && item.fileExists && item.kind === 'video' ? (
                      <>
                        <video
                          src={`${buildMediaUrl(item.previewUrl)}#t=0.4`}
                          preload="metadata"
                          muted
                          playsInline
                          onError={() => setFailedThumbs((prev) => ({ ...prev, [item.uid]: true }))}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/40">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#1C1915] shadow">
                            <Play className="h-4 w-4 fill-current" />
                          </span>
                        </span>
                      </>
                    ) : generating ? (
                      <div className="flex flex-col items-center gap-1 px-2 text-center text-amber-800">
                        <Loader2 className="h-6 w-6 animate-spin" />
                        <span className="text-[10px] font-semibold tabular-nums">{item.progress ?? 0}%</span>
                      </div>
                    ) : failed ? (
                      <XCircle className="h-7 w-7 text-red-700" />
                    ) : (
                      <KindIcon className="h-7 w-7 text-[#9A7225]" />
                    )}
                  </button>

                  {/* Middle: Details, Why Generated, Why Failed, Scheduled Destinations */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-col justify-between gap-1.5 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#9A7225]">
                          <span>{item.kind}</span>
                          <span>·</span>
                          <span>{item.contentType.replace(/_/g, ' ')}</span>
                          <span>·</span>
                          <span>{item.language.toUpperCase()}</span>
                          <span>·</span>
                          <span>{item.format}</span>
                        </div>
                        <h4 className="mt-0.5 font-serif text-base font-bold text-[#1C1915] break-words">
                          {item.title}
                        </h4>
                      </div>

                      <div className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold ${statusColorClass}`}>
                        <StatusIcon className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
                        <span>{statusLabel}</span>
                      </div>
                    </div>

                    {/* Generating progress bar */}
                    {generating && (
                      <div className="space-y-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-amber-200/80">
                          <div
                            className="h-full bg-[#9A7225] transition-all"
                            style={{ width: `${Math.max(5, Math.min(100, item.progress ?? 0))}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-amber-900">
                          Rendering in background worker ({item.status})…
                        </p>
                      </div>
                    )}

                    {/* Failure reason highlight */}
                    {failed && (item.errorMessage || failedDestinations.length > 0 || item.approvalStatus === 'rejected') && (
                      <div className="rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-red-900">
                        <div className="flex items-start gap-1.5 font-semibold text-red-800">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            Why failed:{' '}
                            <span className="font-normal">
                              {item.errorMessage ||
                                (failedDestinations.length > 0
                                  ? failedDestinations.map((d) => `${d.accountLabel}: ${d.errorMessage}`).join(' | ')
                                  : 'Marked rejected during review.')}
                            </span>
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Why & When generated */}
                    <div className="text-xs text-[#4A4236]">
                      <span className="font-semibold text-[#1C1915]">Why generated: </span>
                      <span>{item.generationReason || `Generated via ${item.generationSource || 'studio'}`}</span>
                      <span className="text-[#4A4236]/80 tabular-nums">
                        {' '}· Created {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>

                    {/* Queue / Published destinations */}
                    <div className="text-xs">
                      <span className="font-semibold text-[#1C1915]">Queue &amp; Publishing: </span>
                      {item.destinations.length === 0 ? (
                        <span className="text-[#4A4236]">
                          {generating
                            ? 'Waiting for generation to finish before scheduling.'
                            : failed
                              ? 'Not queued due to error.'
                              : 'Generated and ready — not scheduled to any account yet.'}
                        </span>
                      ) : (
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {item.destinations.map((dest) => {
                            const isDestQueued = dest.status === 'SCHEDULED' || dest.status === 'UPLOADING';
                            const isDestFailed = dest.status === 'FAILED';
                            const isDestPub = dest.status === 'PUBLISHED';
                            return (
                              <div
                                key={dest.queueId}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] ${
                                  isDestFailed
                                    ? 'border-red-300 bg-white text-red-800'
                                    : isDestQueued
                                      ? 'border-[#C6A45B]/50 bg-white text-[#1C1915]'
                                      : isDestPub
                                        ? 'border-[#157A4B]/40 bg-white text-[#157A4B]'
                                        : 'border-[#C6A45B]/25 bg-white text-[#4A4236]'
                                }`}
                              >
                                <span className="font-semibold">{dest.accountLabel || dest.platform.toUpperCase()}</span>
                                <span className="text-[#4A4236]">
                                  · {dest.platform} · {dest.scheduledDateIst} {dest.scheduledTimeIst}
                                  {dest.dryRun ? ' · dry-run' : ''}
                                </span>
                                <span className="font-bold">· {dest.status}</span>
                                {dest.remoteUrl && (
                                  <a
                                    href={dest.remoteUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[#9A7225] hover:underline"
                                    aria-label="Open published link"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                                {isAdmin && isDestFailed && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteFailedDest(dest.queueId)}
                                    disabled={busyUid === `queue_${dest.queueId}`}
                                    className="ml-0.5 rounded p-0.5 text-red-700 hover:bg-red-100 disabled:opacity-50"
                                    title="Remove failed queue entry"
                                    aria-label={`Remove failed queue post for ${dest.accountLabel}`}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {scheduledDestinations.length > 0 && (
                        <div className="mt-1 text-[11px] font-medium text-[#9A7225]">
                          In publishing queue for {scheduledDestinations.map((d) => `${d.accountLabel} (${d.scheduledDateIst} ${d.scheduledTimeIst} IST)`).join(', ')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    {canPreview && (
                      <button
                        type="button"
                        onClick={() => openPreview(item)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#C6A45B]/50 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#9A7225]" /> Preview
                      </button>
                    )}
                    {isAdmin && item.destinations.some((d) => d.status === 'SCHEDULED') && (
                      <button
                        type="button"
                        onClick={() => handlePublishNow(item)}
                        disabled={busyUid === item.uid}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#157A4B] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#11643D] disabled:opacity-60"
                      >
                        {busyUid === item.uid ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Post Now
                      </button>
                    )}
                    {canSchedule && (
                      <button
                        type="button"
                        onClick={() => setScheduleTarget(item)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#9A7225] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#825F1C]"
                      >
                        <CalendarClock className="h-3.5 w-3.5" /> Schedule
                      </button>
                    )}
                    {isAdmin && generating && item.jobId && (
                      <button
                        type="button"
                        onClick={() => handleCancelRender(item)}
                        disabled={busyUid === item.uid}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <StopCircle className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                    {isAdmin && (item.kind === 'carousel' || item.kind === 'image') && item.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleCarouselApproval(item, 'approved')}
                        disabled={busyUid === item.uid}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#157A4B]/40 bg-white px-2.5 py-1.5 text-xs font-medium text-[#157A4B] hover:bg-[#157A4B]/10"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}
                    {isAdmin && (item.kind === 'carousel' || item.kind === 'image') && item.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleCarouselApproval(item, 'rejected')}
                        disabled={busyUid === item.uid}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    )}
                    {item.downloadUrl && item.fileExists && (
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        disabled={busyUid === item.uid}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#C6A45B]/45 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1C1915] hover:bg-[#EFE9DC]"
                      >
                        <Download className="h-3.5 w-3.5" /> Download
                      </button>
                    )}
                    {isAdmin && ((item.kind === 'video' && !generating && Boolean(item.jobId)) || item.kind === 'carousel' || item.kind === 'image') && (
                      confirmDeleteUid === item.uid ? (
                        <div className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2 py-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            disabled={busyUid === item.uid}
                            className="font-bold text-red-800 hover:underline disabled:opacity-50"
                          >
                            {busyUid === item.uid ? 'Deleting…' : 'Confirm'}
                          </button>
                          <span className="text-red-300">|</span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUid(null)}
                            disabled={busyUid === item.uid}
                            className="text-[#4A4236] hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUid(item.uid)}
                          disabled={busyUid === item.uid}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#C6A45B]/40 bg-[#F8F5EE] text-[#1C1915] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#C6A45B]/25 bg-[#EFE9DC] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate font-serif text-base font-bold text-[#1C1915]">{previewItem.title}</h3>
                <p className="text-xs text-[#4A4236]">
                  {previewItem.kind.toUpperCase()} · {previewItem.contentType.replace(/_/g, ' ')} · {previewItem.language.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1.5 text-[#4A4236] hover:bg-[#1C1915]/10"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {previewItem.kind === 'video' && previewItem.jobId ? (
                <AuthenticatedVideoPlayer
                  playbackUrlEndpoint={`/videos/${encodeURIComponent(previewItem.jobId)}/playback-url`}
                  fallbackDownloadEndpoint={`/videos/${encodeURIComponent(previewItem.jobId)}/download`}
                  className="mx-auto max-h-[60vh] w-full rounded-lg bg-black"
                />
              ) : previewItem.previewSlides.length > 0 ? (
                <div className="space-y-3">
                  <div className="relative flex items-center justify-center overflow-hidden rounded-lg border border-[#C6A45B]/30 bg-[#181512]">
                    <img
                      src={buildMediaUrl(
                        previewItem.previewSlides[Math.min(previewSlideIdx, previewItem.previewSlides.length - 1)]
                      )}
                      alt={`${previewItem.title} slide ${previewSlideIdx + 1}`}
                      className="max-h-[58vh] w-auto object-contain"
                    />
                  </div>
                  {previewItem.previewSlides.length > 1 && (
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewSlideIdx((i) => (i - 1 + previewItem.previewSlides.length) % previewItem.previewSlides.length)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#C6A45B]/45 bg-white px-3 py-1.5 font-medium hover:bg-[#EFE9DC]"
                      >
                        <ChevronLeft className="h-4 w-4" /> Prev Slide
                      </button>
                      <span className="font-semibold tabular-nums text-[#4A4236]">
                        Slide {previewSlideIdx + 1} of {previewItem.previewSlides.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewSlideIdx((i) => (i + 1) % previewItem.previewSlides.length)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#C6A45B]/45 bg-white px-3 py-1.5 font-medium hover:bg-[#EFE9DC]"
                      >
                        Next Slide <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-[#4A4236]">Preview file unavailable.</div>
              )}
            </div>
          </div>
        </div>
      )}

      <SchedulePostModal
        open={Boolean(scheduleTarget)}
        brandId={brandId}
        item={scheduleTarget}
        accounts={accounts}
        onClose={() => setScheduleTarget(null)}
        onScheduled={onChanged}
      />
    </div>
  );
};
