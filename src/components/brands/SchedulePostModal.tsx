import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CalendarClock, CheckCircle2, Loader2, X, XCircle } from 'lucide-react';
import { apiFetch } from '../../services/api';
import type { BrandAccountCard, BrandContentItem } from '../../shared/brandWorkspaceTypes';

interface SchedulePostModalProps {
  open: boolean;
  brandId: number;
  item: BrandContentItem | null;
  accounts: BrandAccountCard[];
  onClose: () => void;
  onScheduled: () => void;
}

export const SchedulePostModal: React.FC<SchedulePostModalProps> = ({
  open,
  brandId,
  item,
  accounts,
  onClose,
  onScheduled,
}) => {
  const formatKind = item?.kind === 'video' ? 'video' : item?.kind === 'carousel' ? 'carousel' : 'image';
  const eligibleAccounts = useMemo(
    () => accounts.filter((a) => a.allowedFormats.includes(formatKind)),
    [accounts, formatKind]
  );

  const { data: autopilotData } = useQuery({
    queryKey: ['autopilot-config'],
    enabled: open,
    queryFn: () => apiFetch<{ config: { dryRun: boolean } }>('/autopilot/config'),
  });

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [dateIst, setDateIst] = useState(() => new Date().toISOString().slice(0, 10));
  const [dryRun, setDryRun] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ scheduledCount: number; skippedReasons: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && autopilotData?.config !== undefined) {
      setDryRun(Boolean(autopilotData.config.dryRun));
    }
  }, [open, autopilotData?.config?.dryRun]);

  if (!open || !item) return null;

  const toggleAccount = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleClose = () => {
    setSelectedIds([]);
    setResult(null);
    setError(null);
    onClose();
  };

  const handleSchedule = async () => {
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const accountIds = selectedIds.length > 0 ? selectedIds : undefined;
      if (item.kind === 'video' && item.jobId) {
        const res = await apiFetch<{ scheduledCount: number; skippedReasons?: string[] }>('/social/queue/video', {
          method: 'POST',
          body: JSON.stringify({
            jobId: item.jobId,
            brandGroupId: brandId,
            accountIds,
            dateIst,
            dryRun,
          }),
        });
        setResult({
          scheduledCount: res.scheduledCount || 0,
          skippedReasons: res.skippedReasons || [],
        });
        if (res.scheduledCount > 0) onScheduled();
      } else if ((item.kind === 'carousel' || item.kind === 'image') && typeof item.id === 'number') {
        const res = await apiFetch<{ scheduledCount: number; skippedReasons?: string[] }>('/social/queue/deck', {
          method: 'POST',
          body: JSON.stringify({
            deckId: item.id,
            accountIds,
            dateIst,
            dryRun,
          }),
        });
        setResult({
          scheduledCount: res.scheduledCount || 0,
          skippedReasons: res.skippedReasons || [],
        });
        if (res.scheduledCount > 0) onScheduled();
      } else {
        setError('This content item cannot be scheduled directly.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scheduling failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#C6A45B]/35 bg-[#F8F5EE] text-[#1C1915] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#C6A45B]/25 bg-[#EFE9DC] px-5 py-3.5">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#1C1915]">Schedule to Brand Accounts</h2>
            <p className="text-xs text-[#4A4236] truncate max-w-sm">
              {item.title} · {item.kind.toUpperCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-[#4A4236] hover:bg-[#1C1915]/10"
            aria-label="Close schedule modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-lg border border-[#C6A45B]/35 bg-white p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#1C1915]">
                {result.scheduledCount > 0 ? (
                  <CheckCircle2 className="h-4 w-4 text-[#157A4B]" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                )}
                <span>
                  Scheduled {result.scheduledCount} post{result.scheduledCount === 1 ? '' : 's'}
                </span>
              </div>
              {result.skippedReasons.length > 0 && (
                <ul className="space-y-1 border-t border-[#C6A45B]/20 pt-2 text-[#4A4236]">
                  {result.skippedReasons.map((r, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                Target Date (IST)
              </label>
              <input
                type="date"
                value={dateIst}
                onChange={(e) => setDateIst(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-xs tabular-nums outline-none focus:border-[#9A7225]"
              />
            </div>
            <div className="flex flex-col justify-end pb-0.5">
              <label className="flex items-center gap-2 text-xs font-medium text-[#1C1915]">
                <input
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => setDryRun(e.target.checked)}
                  className="h-4 w-4 accent-[#9A7225]"
                />
                Safe dry-run (no live API upload)
              </label>
              {autopilotData?.config !== undefined && (
                <span className="mt-0.5 text-[11px] text-[#6E6557]">
                  Global Dry Run in Settings is{' '}
                  <strong className={autopilotData.config.dryRun ? 'text-amber-700' : 'text-[#157A4B]'}>
                    {autopilotData.config.dryRun ? 'ON (Safe)' : 'OFF (Live)'}
                  </strong>
                  .
                </span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
              Destination Accounts (this brand only)
            </label>
            <p className="mt-0.5 text-[11px] text-[#4A4236]">
              Leave unchecked to auto-match all eligible {formatKind} accounts in this brand.
            </p>
            {eligibleAccounts.length === 0 ? (
              <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                No accounts in this brand are enabled for <strong>{formatKind}</strong> posts yet. Add or edit one in the Social Accounts tab.
              </div>
            ) : (
              <div className="mt-2 space-y-1.5">
                {eligibleAccounts.map((acc) => {
                  const checked = selectedIds.includes(acc.id);
                  return (
                    <label
                      key={acc.id}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                        checked
                          ? 'border-[#9A7225] bg-[#9A7225]/10'
                          : 'border-[#C6A45B]/30 bg-white hover:bg-[#EFE9DC]/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAccount(acc.id)}
                          className="h-4 w-4 accent-[#9A7225]"
                        />
                        <div>
                          <div className="font-semibold text-[#1C1915]">{acc.accountLabel}</div>
                          <div className="text-[11px] text-[#4A4236]">
                            {acc.platform.toUpperCase()} {acc.handle ? `· ${acc.handle}` : ''} · {acc.languageScope.toUpperCase()}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`font-semibold ${
                          acc.configured && !acc.isPausedByHealth ? 'text-[#157A4B]' : 'text-amber-700'
                        }`}
                      >
                        {acc.isPausedByHealth ? 'Paused' : acc.configured ? 'Ready' : 'No Keys'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#C6A45B]/25 bg-[#EFE9DC] px-5 py-3">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#4A4236] hover:bg-[#1C1915]/10"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSchedule}
            disabled={submitting || eligibleAccounts.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9A7225] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#825F1C] disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarClock className="h-3.5 w-3.5" />}
            Schedule Post
          </button>
        </div>
      </div>
    </div>
  );
};
