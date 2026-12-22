import React, { Suspense, lazy } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, FileText, Film, Hash, Layers, Sun } from 'lucide-react';

const PanchangPage = lazy(() => import('./PanchangPage').then((m) => ({ default: m.PanchangPage })));
const RashifalPage = lazy(() => import('./RashifalPage').then((m) => ({ default: m.RashifalPage })));
const NumerologyPage = lazy(() => import('./NumerologyPage').then((m) => ({ default: m.NumerologyPage })));
const CarouselStudioPage = lazy(() => import('./CarouselStudioPage').then((m) => ({ default: m.CarouselStudioPage })));
const VideoStudioPage = lazy(() => import('./VideoStudioPage').then((m) => ({ default: m.VideoStudioPage })));
const ScriptStudioPage = lazy(() => import('./ScriptStudioPage').then((m) => ({ default: m.ScriptStudioPage })));

type TodayTab = 'panchang' | 'horoscope' | 'numerology' | 'images' | 'videos' | 'scripts';

const TABS: Array<{ id: TodayTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'panchang', label: 'Panchang', icon: Sun },
  { id: 'horoscope', label: 'Horoscope', icon: Compass },
  { id: 'numerology', label: 'Numerology', icon: Hash },
  { id: 'images', label: 'Images & Slides', icon: Layers },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'scripts', label: 'Scripts', icon: FileText },
];

export const TodayContentPage: React.FC<{ selectedDate: string; selectedLocationId: string }> = ({
  selectedDate,
  selectedLocationId,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as TodayTab | null;
  const activeTab: TodayTab = TABS.some((t) => t.id === rawTab) ? (rawTab as TodayTab) : 'panchang';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#C6A45B]/35 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Today&apos;s Content</h1>
          <p className="text-sm text-[#6E6557] mt-0.5">
            Create and review daily Panchang, Horoscope, Numerology, images, videos, and scripts in one place.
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
            <div className="text-xs text-[#9A7225]">Loading section...</div>
          </div>
        }
      >
        {activeTab === 'panchang' && (
          <PanchangPage selectedDate={selectedDate} selectedLocationId={selectedLocationId} />
        )}
        {activeTab === 'horoscope' && (
          <RashifalPage selectedDate={selectedDate} selectedLocationId={selectedLocationId} />
        )}
        {activeTab === 'numerology' && (
          <NumerologyPage selectedDate={selectedDate} selectedLocationId={selectedLocationId} />
        )}
        {activeTab === 'images' && (
          <CarouselStudioPage selectedDate={selectedDate} selectedLocationId={selectedLocationId} />
        )}
        {activeTab === 'videos' && (
          <VideoStudioPage selectedDate={selectedDate} selectedLocationId={selectedLocationId} />
        )}
        {activeTab === 'scripts' && (
          <ScriptStudioPage selectedDate={selectedDate} selectedLocationId={selectedLocationId} />
        )}
      </Suspense>
    </div>
  );
};
