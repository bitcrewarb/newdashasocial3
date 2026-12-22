import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, BookOpen, FlaskConical, Mic, Settings } from 'lucide-react';

const SettingsPage = lazy(() => import('./SettingsPage').then((m) => ({ default: m.SettingsPage })));
const VoiceStudioPage = lazy(() => import('./VoiceStudioPage').then((m) => ({ default: m.VoiceStudioPage })));
const PhraseBankPage = lazy(() => import('./PhraseBankPage').then((m) => ({ default: m.PhraseBankPage })));
const DataBankPage = lazy(() => import('./DataBankPage').then((m) => ({ default: m.DataBankPage })));
const TestLabPage = lazy(() => import('./TestLabPage').then((m) => ({ default: m.TestLabPage })));

type SettingsTab = 'general' | 'voice' | 'phrases' | 'files' | 'advanced';

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'general', label: 'General Settings', icon: Settings },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'phrases', label: 'Phrase Library', icon: BookOpen },
  { id: 'files', label: 'Saved Files', icon: Archive },
  { id: 'advanced', label: 'Advanced Check', icon: FlaskConical },
];

export const SettingsHubPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as SettingsTab | null;
  const activeTab: SettingsTab = TABS.some((t) => t.id === rawTab) ? (rawTab as SettingsTab) : 'general';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#C6A45B]/35 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Settings</h1>
          <p className="text-sm text-[#6E6557] mt-0.5">
            Manage brand details, voice styles, reusable phrases, saved files, and system checks.
          </p>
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
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1C1915] text-[#F4EFE4]'
                    : 'bg-white text-[#4A4236] border border-[#C6A45B]/35 hover:bg-[#EFE9DC]'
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
          <div className="py-20 flex flex-col items-center justify-center gap-3 bg-[#F8F5EE] rounded-xl border border-[#C6A45B]/25">
            <div className="h-6 w-6 rounded-full border-2 border-[#9A7225] border-t-transparent animate-spin" />
            <div className="text-xs text-[#9A7225]">Loading settings...</div>
          </div>
        }
      >
        {activeTab === 'general' && <SettingsPage />}
        {activeTab === 'voice' && <VoiceStudioPage />}
        {activeTab === 'phrases' && <PhraseBankPage />}
        {activeTab === 'files' && <DataBankPage />}
        {activeTab === 'advanced' && <TestLabPage />}
      </Suspense>
    </div>
  );
};
