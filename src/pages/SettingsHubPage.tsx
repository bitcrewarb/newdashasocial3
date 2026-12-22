import React, { Suspense, lazy, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Mic,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../services/api';

const SettingsPage = lazy(() => import('./SettingsPage').then((m) => ({ default: m.SettingsPage })));
const SocialAutomationPage = lazy(() =>
  import('./SocialAutomationPage').then((m) => ({ default: m.SocialAutomationPage }))
);
const VoiceStudioPage = lazy(() => import('./VoiceStudioPage').then((m) => ({ default: m.VoiceStudioPage })));
const PhraseBankPage = lazy(() => import('./PhraseBankPage').then((m) => ({ default: m.PhraseBankPage })));
const DataBankPage = lazy(() => import('./DataBankPage').then((m) => ({ default: m.DataBankPage })));
const TestLabPage = lazy(() => import('./TestLabPage').then((m) => ({ default: m.TestLabPage })));

type SettingsTab = 'general' | 'automation' | 'voice' | 'phrases' | 'files' | 'advanced';

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'general', label: 'General Settings', icon: Settings },
  { id: 'automation', label: 'Safety & Automation', icon: ShieldCheck },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'phrases', label: 'Phrase Library', icon: BookOpen },
  { id: 'files', label: 'Saved Files', icon: Archive },
  { id: 'advanced', label: 'Advanced Check', icon: FlaskConical },
];

export const SettingsHubPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as SettingsTab | null;
  const activeTab: SettingsTab = TABS.some((t) => t.id === rawTab) ? (rawTab as SettingsTab) : 'general';

  const [savingDryRun, setSavingDryRun] = useState(false);
  const [dryRunError, setDryRunError] = useState<string | null>(null);
  const [dryRunNotice, setDryRunNotice] = useState<string | null>(null);

  const { data: autopilotData, isLoading: autopilotLoading } = useQuery({
    queryKey: ['autopilot-config'],
    queryFn: () =>
      apiFetch<{
        config: {
          dryRun: boolean;
          enabled: boolean;
          emergencyStop: boolean;
          [key: string]: unknown;
        };
        [key: string]: unknown;
      }>('/autopilot/config'),
  });

  const isDryRun = autopilotData?.config?.dryRun ?? true;

  const handleToggleGlobalDryRun = async (nextDryRun: boolean) => {
    if (!isAdmin || savingDryRun) return;
    setSavingDryRun(true);
    setDryRunError(null);
    setDryRunNotice(null);
    try {
      const res = await apiFetch<{
        config: {
          dryRun: boolean;
          enabled: boolean;
          emergencyStop: boolean;
          [key: string]: unknown;
        };
      }>('/autopilot/config', {
        method: 'PATCH',
        body: JSON.stringify({ dryRun: nextDryRun }),
      });
      queryClient.setQueryData(
        ['autopilot-config'],
        (prev: Record<string, unknown> | undefined) =>
          prev ? { ...prev, config: res.config } : { config: res.config }
      );
      queryClient.invalidateQueries({ queryKey: ['autopilot-config'] });
      queryClient.invalidateQueries({ queryKey: ['autopilot-calendar'] });
      queryClient.invalidateQueries({ queryKey: ['brand-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['brand-content'] });
      queryClient.invalidateQueries({ queryKey: ['brand-queue'] });
      queryClient.invalidateQueries({ queryKey: ['all-posts'] });
      setDryRunNotice(
        res.config.dryRun
          ? 'Global Dry Run turned ON (Safe Practice Mode — posts will simulate without live upload).'
          : 'Global Dry Run turned OFF (Live Mode — pending & new posts will publish live).'
      );
    } catch (err) {
      setDryRunError(err instanceof Error ? err.message : 'Failed to update Global Dry Run mode.');
    } finally {
      setSavingDryRun(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#C6A45B]/35 pb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Settings</h1>
            <p className="mt-0.5 text-sm text-[#6E6557]">
              System configuration, global automation safety, voice styles, reusable phrases, saved files, and diagnostics.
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

        {/* Front-and-center Global Dry Run / Live Mode control */}
        <div
          className={`rounded-xl border px-4 py-3.5 transition-colors ${
            autopilotLoading
              ? 'border-[#C6A45B]/35 bg-[#F8F5EE]'
              : isDryRun
                ? 'border-amber-400/70 bg-amber-50/75'
                : 'border-emerald-500/45 bg-emerald-50/70'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {autopilotLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#9A7225]" />
                ) : isDryRun ? (
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                )}
                <span className="text-sm font-semibold text-[#1C1915]">
                  Global Publishing Mode (Automation / Autopilot)
                </span>
                {!autopilotLoading && (
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                      isDryRun
                        ? 'bg-amber-200/80 text-amber-950'
                        : 'bg-emerald-200/80 text-emerald-950'
                    }`}
                  >
                    {isDryRun ? 'Dry Run ON (Safe)' : 'Live (Dry Run OFF)'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#4A4236]">
                {autopilotLoading
                  ? 'Checking global Automation / Autopilot publishing mode...'
                  : isDryRun
                    ? 'Global Dry Run (Practice Mode) is ON. All automated and instant posts are simulated without uploading to social platforms.'
                    : 'Global Dry Run is OFF (Live). Connected accounts will publish real posts when scheduled or triggered with Post Now.'}
              </p>
              {dryRunNotice && <p className="text-xs font-medium text-[#157A4B]">{dryRunNotice}</p>}
              {dryRunError && <p className="text-xs font-medium text-red-700">{dryRunError}</p>}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isAdmin ? (
                isDryRun ? (
                  <button
                    type="button"
                    disabled={autopilotLoading || savingDryRun}
                    onClick={() => handleToggleGlobalDryRun(false)}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#157A4B] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#11643D] disabled:opacity-60"
                  >
                    {savingDryRun && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Turn OFF Dry Run (Go Live)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={autopilotLoading || savingDryRun}
                    onClick={() => handleToggleGlobalDryRun(true)}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-amber-500/60 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/70 disabled:opacity-60"
                  >
                    {savingDryRun && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Turn ON Dry Run (Safe Mode)</span>
                  </button>
                )
              ) : (
                <span className="text-xs text-[#6E6557]">Admin role required to change</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchParams({ tab: tab.id })}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#1C1915] text-[#F4EFE4]'
                    : 'border border-[#C6A45B]/35 bg-white text-[#4A4236] hover:bg-[#EFE9DC]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#C6A45B]/25 bg-[#F8F5EE] py-20">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#9A7225] border-t-transparent" />
            <div className="text-xs text-[#9A7225]">Loading settings...</div>
          </div>
        }
      >
        {activeTab === 'general' && <SettingsPage />}
        {activeTab === 'automation' && <SocialAutomationPage />}
        {activeTab === 'voice' && <VoiceStudioPage />}
        {activeTab === 'phrases' && <PhraseBankPage />}
        {activeTab === 'files' && <DataBankPage />}
        {activeTab === 'advanced' && <TestLabPage />}
      </Suspense>
    </div>
  );
};
