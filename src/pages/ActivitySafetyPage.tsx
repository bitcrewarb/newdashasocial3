import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, FlaskConical } from 'lucide-react';

const AutomationConsolePage = lazy(() =>
  import('./AutomationConsolePage').then((m) => ({ default: m.AutomationConsolePage }))
);
const AutomationSimulatorPage = lazy(() =>
  import('./AutomationSimulatorPage').then((m) => ({ default: m.AutomationSimulatorPage }))
);

type ActivityTab = 'health' | 'simulator';

export const ActivitySafetyPage: React.FC<{ selectedDate: string; selectedLocationId: string }> = ({
  selectedDate,
  selectedLocationId,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: ActivityTab = rawTab === 'simulator' ? 'simulator' : 'health';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#C6A45B]/35 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Activity &amp; Safety</h1>
          <p className="text-sm text-[#6E6557] mt-0.5">
            Track posting activity, account safety limits, and run safe 80-account practice tests without posting live.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'health' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'health'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'bg-white text-[#4A4236] border border-[#C6A45B]/35 hover:bg-[#EFE9DC]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Activity &amp; Health</span>
          </button>
          <button
            type="button"
            onClick={() => setSearchParams({ tab: 'simulator' })}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'simulator'
                ? 'bg-[#1C1915] text-[#F4EFE4]'
                : 'bg-white text-[#4A4236] border border-[#C6A45B]/35 hover:bg-[#EFE9DC]'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Safe Test Preview</span>
          </button>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="py-20 flex flex-col items-center justify-center gap-3 bg-[#F8F5EE] rounded-xl border border-[#C6A45B]/25">
            <div className="h-6 w-6 rounded-full border-2 border-[#9A7225] border-t-transparent animate-spin" />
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
    </div>
  );
};
