import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Film,
  Image as ImageIcon,
  Layers,
  Play,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import {
  isTransientGatewayErrorMessage,
  unwrapVideoJobStatus,
} from '../../shared/brandIsolation';
import type { LayoutValidationReport, VideoTemplateId } from '../../shared/videoDesignSystem';
import type { PreviewSlideSpec } from '../../types/studio';
import { AuthenticatedVideoPlayer } from '../AuthenticatedVideoPlayer';
import { LiveVideoPreview } from '../LiveVideoPreview';
import type { StudioDesignItem } from './BrandDesignsGallery';

const RASHI_SIGN_OPTIONS: ReadonlyArray<{ slug: string; name: string; hindiName: string }> = [
  { slug: 'mesh', name: 'Mesha', hindiName: 'मेष' },
  { slug: 'vrishabh', name: 'Vrishabha', hindiName: 'वृषभ' },
  { slug: 'mithun', name: 'Mithuna', hindiName: 'मिथुन' },
  { slug: 'kark', name: 'Karka', hindiName: 'कर्क' },
  { slug: 'singh', name: 'Simha', hindiName: 'सिंह' },
  { slug: 'kanya', name: 'Kanya', hindiName: 'कन्या' },
  { slug: 'tula', name: 'Tula', hindiName: 'तुला' },
  { slug: 'vrishchik', name: 'Vrishchika', hindiName: 'वृश्चिक' },
  { slug: 'dhanu', name: 'Dhanu', hindiName: 'धनु' },
  { slug: 'makar', name: 'Makara', hindiName: 'मकर' },
  { slug: 'kumbh', name: 'Kumbha', hindiName: 'कुंभ' },
  { slug: 'meen', name: 'Meena', hindiName: 'मीन' },
];

const BATCH_PRESETS: Array<{ label: string; batchIndex: number; signs: [string, string, string] }> = [
  { label: 'Batch 1 · मेष, वृषभ, मिथुन', batchIndex: 0, signs: ['mesh', 'vrishabh', 'mithun'] },
  { label: 'Batch 2 · कर्क, सिंह, कन्या', batchIndex: 1, signs: ['kark', 'singh', 'kanya'] },
  { label: 'Batch 3 · तुला, वृश्चिक, धनु', batchIndex: 2, signs: ['tula', 'vrishchik', 'dhanu'] },
  { label: 'Batch 4 · मकर, कुंभ, मीन', batchIndex: 3, signs: ['makar', 'kumbh', 'meen'] },
];

export interface BrandTestResult {
  mediaType: 'video' | 'carousel' | 'image';
  brandGroupId: number;
  brandName: string;
  identity: {
    brandWordmark: string;
    handleLabel: string;
    websiteLabel: string;
    hashtagBase: string;
  };
  contentType: 'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry';
  language: 'hi' | 'en';
  rashiMode: 'single' | 'triple';
  signOrNumber: string;
  date: string;
  templateId: VideoTemplateId;
  designName: string;
  animationPresetId: 'cinematic' | 'devotional' | 'dynamic' | 'minimal';
  format: string;
  title: string;
  hookInfo: {
    phraseId: number | null;
    phraseKey: string;
    hookText: string;
    freshCount: number;
    totalPool: number;
    sourceLabel: string;
  } | null;
  caption: string;
  hashtags: string;
  slides?: PreviewSlideSpec[];
  layoutValidations?: LayoutValidationReport[];
  narrationScript?: Array<{ slide: number; stage: string; text: string }>;
  renderJobId?: string | null;
  deck?: {
    id: number;
    deckKey: string;
    slideCount: number;
    slides: Array<{
      index: number;
      total: number;
      badge: string;
      heading: string;
      subheading?: string;
      body: string;
    }>;
  };
  postingPlan: Array<{
    label: string;
    platform: 'youtube' | 'instagram' | 'facebook' | 'twitter';
    handle: string;
    dailyCap: number;
    postsLast24h: number;
    isSample: boolean;
    istTimeDisplay: string;
  }>;
  usedSamplePlan: boolean;
  checks: Array<{
    id: string;
    title: string;
    ok: boolean;
    detail: string;
  }>;
}

interface BrandTestLabProps {
  brandGroup: {
    id: number;
    name: string;
    languageScope: 'hi' | 'en' | 'common';
    contentTypes: Array<'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry'>;
    signMode: 'top3' | 'all12' | 'triple4' | 'none';
    videoFormat: 'vertical' | 'landscape' | 'square';
  };
  designs: StudioDesignItem[];
  selectedDate: string;
  selectedLocationId: string;
  preselectedTemplateId?: string | null;
  preselectedMediaType?: 'video' | 'carousel' | 'image' | null;
  onNotice: (n: { ok: boolean; text: string } | null) => void;
}

export const BrandTestLab: React.FC<BrandTestLabProps> = ({
  brandGroup,
  designs,
  selectedDate,
  selectedLocationId,
  preselectedTemplateId,
  preselectedMediaType,
  onNotice,
}) => {
  const activeDesigns = designs.filter((d) => d.isActive);
  const availableTopics = brandGroup.contentTypes.length > 0 ? brandGroup.contentTypes : ['rashifal' as const];

  const [mediaType, setMediaType] = useState<'video' | 'carousel' | 'image'>(preselectedMediaType || 'video');
  const [contentType, setContentType] = useState<'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry'>(availableTopics[0]);
  const [language, setLanguage] = useState<'hi' | 'en'>(brandGroup.languageScope === 'en' ? 'en' : 'hi');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(preselectedTemplateId || 'auto');
  const [rashiMode, setRashiMode] = useState<'triple' | 'single'>(
    brandGroup.signMode === 'triple4' || brandGroup.signMode === 'all12' ? 'triple' : 'single'
  );
  const [batchIndex, setBatchIndex] = useState<number>(0);
  const [singleSign, setSingleSign] = useState<string>('mesh');
  const [carouselSignMode, setCarouselSignMode] = useState<string>('all12');
  const [mulankOption, setMulankOption] = useState<string>('mulank-1');
  const [palmFocus, setPalmFocus] = useState<string>('palm-auto');
  const [carouselFormat, setCarouselFormat] = useState<'4:5' | '1:1'>('4:5');

  const [running, setRunning] = useState(false);
  const [renderingMp4, setRenderingMp4] = useState(false);
  const [result, setResult] = useState<BrandTestResult | null>(null);
  const [deckSlideIndex, setDeckSlideIndex] = useState(0);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [mp4Status, setMp4Status] = useState<{ status: string; progress: number; error?: string | null } | null>(null);

  useEffect(() => {
    if (preselectedTemplateId) setSelectedTemplateId(preselectedTemplateId);
  }, [preselectedTemplateId]);

  useEffect(() => {
    if (preselectedMediaType) setMediaType(preselectedMediaType);
  }, [preselectedMediaType]);

  useEffect(() => {
    const nextTopic = brandGroup.contentTypes[0] || 'rashifal';
    setContentType(nextTopic);
    setLanguage(brandGroup.languageScope === 'en' ? 'en' : 'hi');
    setSelectedTemplateId(preselectedTemplateId || 'auto');
    setResult(null);
  }, [brandGroup.id]);

  // Poll optional MP4 job status if triggered
  useEffect(() => {
    if (!result?.renderJobId) {
      setMp4Status(null);
      return;
    }
    let cancelled = false;
    const jobId = result.renderJobId;
    setMp4Status({ status: 'QUEUED', progress: 0, error: null });

    const poll = async () => {
      try {
        const res = await apiFetch<unknown>(`/videos/jobs/${encodeURIComponent(jobId)}`);
        const parsed = unwrapVideoJobStatus(res);
        if (!cancelled) {
          setMp4Status(parsed);
        }
        if (parsed.status === 'COMPLETED' || parsed.status === 'FAILED' || parsed.status === 'CANCELLED') {
          return true;
        }
      } catch {
        // ignore transient poll error
      }
      return false;
    };
    void poll();
    const timer = window.setInterval(async () => {
      const done = await poll();
      if (done) window.clearInterval(timer);
    }, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [result?.renderJobId]);

  const runTest = async (renderMp4 = false) => {
    if (renderMp4) setRenderingMp4(true);
    else setRunning(true);
    onNotice(null);
    setDeckSlideIndex(0);
    try {
      const signOrNumber =
        contentType === 'panchang'
          ? 'daily'
          : contentType === 'numerology'
            ? mediaType === 'carousel'
              ? 'all9'
              : mulankOption
            : contentType === 'palmistry'
              ? palmFocus
              : contentType === 'knowledge' || contentType === 'dosh_upay' || contentType === 'vastu'
                ? 'auto'
                : mediaType === 'carousel'
                  ? carouselSignMode
                  : singleSign;

      const payload = {
        mediaType,
        contentType,
        language,
        templateId: selectedTemplateId === 'auto' ? undefined : selectedTemplateId,
        rashiMode: contentType === 'rashifal' && mediaType === 'video' ? rashiMode : 'single',
        signOrNumber,
        tripleSigns:
          contentType === 'rashifal' && mediaType === 'video' && rashiMode === 'triple'
            ? BATCH_PRESETS[batchIndex].signs
            : undefined,
        batchIndex,
        videoFormat: brandGroup.videoFormat,
        carouselFormat,
        date: selectedDate,
        locationId: selectedLocationId,
        renderMp4,
      };

      const maxAttempts = 3;
      let lastErr: unknown = null;
      let data: BrandTestResult | null = null;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          data = await apiFetch<BrandTestResult>(`/social/brand-groups/${brandGroup.id}/test-generate`, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          onNotice(null);
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (attempt < maxAttempts && isTransientGatewayErrorMessage(msg)) {
            onNotice({
              ok: true,
              text: `Server busy rendering media — retrying automatically (${attempt}/${maxAttempts - 1})...`,
            });
            await new Promise((r) => window.setTimeout(r, attempt * 1800));
            continue;
          }
          throw err;
        }
      }
      if (!data) {
        throw lastErr instanceof Error ? lastErr : new Error('Test generation failed.');
      }
      setResult(data);
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Test generation failed.' });
    } finally {
      setRunning(false);
      setRenderingMp4(false);
    }
  };

  const handleCopyPostText = () => {
    if (!result) return;
    const text = `${result.caption}\n\n${result.hashtags}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 1800);
    });
  };

  return (
    <div className="space-y-5">
      {/* Control Bar Card */}
      <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#C6A45B]/25 pb-3">
          <div>
            <h3 className="text-base font-semibold text-[#1C1915]">
              Interactive Test Lab · Video, Carousel & Image
            </h3>
            <p className="text-xs text-[#6E6557] mt-0.5">
              Tests real asset output strictly inside <strong>{brandGroup.name}</strong>&apos;s design & hook pool. Zero live posts are ever sent.
            </p>
          </div>
          {/* Format Segmented Control */}
          <div className="inline-flex rounded-lg bg-[#F4EFE4] p-1 border border-[#C6A45B]/35 text-xs shrink-0">
            {(
              [
                ['video', 'Video', Film],
                ['carousel', 'Swipe Carousel', Layers],
                ['image', 'Single Image', ImageIcon],
              ] as const
            ).map(([mId, mLabel, Icon]) => (
              <button
                key={mId}
                type="button"
                onClick={() => {
                  setMediaType(mId);
                  setResult(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
                  mediaType === mId
                    ? 'bg-white text-[#1C1915] shadow-xs border border-[#C6A45B]/40'
                    : 'text-[#6E6557] hover:text-[#1C1915]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[#9A7225]" />
                <span>{mLabel}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Configuration Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Brand Topic</label>
            <select
              aria-label="Brand test topic"
              value={contentType}
              onChange={(e) => setContentType(e.target.value as typeof contentType)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            >
              {availableTopics.map((ct) => (
                <option key={ct} value={ct}>
                  {ct === 'rashifal'
                    ? 'Rashifal (Zodiac Horoscope)'
                    : ct === 'panchang'
                      ? 'Panchang (Daily Almanac)'
                      : ct === 'numerology'
                        ? 'Numerology (Mulank 1–9)'
                        : ct === 'dosh_upay'
                          ? 'Dosh & Upay (Astrology & Numerology)'
                          : ct === 'vastu'
                            ? 'Vastu & Daily Life Rules'
                            : ct === 'palmistry'
                              ? 'Palmistry & Hand Secrets (Samudrika)'
                              : 'Vedic Knowledge Series'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Language</label>
            <select
              aria-label="Brand test language"
              value={language}
              disabled={brandGroup.languageScope !== 'common'}
              onChange={(e) => setLanguage(e.target.value as 'hi' | 'en')}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915] disabled:opacity-70"
            >
              {brandGroup.languageScope !== 'en' && <option value="hi">Hindi (हिन्दी)</option>}
              {brandGroup.languageScope !== 'hi' && <option value="en">English</option>}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">
              Isolated Design ({activeDesigns.length} active)
            </label>
            <select
              aria-label="Select isolated design"
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            >
              <option value="auto">Auto-Rotate Brand Design</option>
              {activeDesigns.map((d) => (
                <option key={d.designKey} value={d.templateId}>
                  [{d.code || d.deityKey}] {d.displayName} ({d.isLightTheme ? 'Light' : 'Dark'})
                </option>
              ))}
            </select>
          </div>

          {/* Topic / Format Specific Sub-Option */}
          {contentType === 'rashifal' && mediaType === 'video' ? (
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#4A4236]">Rashifal Video Mode</label>
              <select
                aria-label="Rashifal video mode"
                value={rashiMode}
                onChange={(e) => setRashiMode(e.target.value as 'triple' | 'single')}
                className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              >
                <option value="triple">3-Rashi Batch Reel (Accurate 3-Rashi Hook)</option>
                <option value="single">Single Zodiac Short</option>
              </select>
            </div>
          ) : contentType === 'rashifal' && mediaType !== 'video' ? (
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#4A4236]">
                {mediaType === 'carousel' ? 'Carousel Coverage' : 'Zodiac Sign'}
              </label>
              {mediaType === 'carousel' ? (
                <select
                  aria-label="Carousel rashifal sign coverage"
                  value={carouselSignMode}
                  onChange={(e) => setCarouselSignMode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                >
                  <option value="all12">All 12 Zodiac Signs Deck</option>
                  {RASHI_SIGN_OPTIONS.map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.hindiName} ({r.name}) Spotlight
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  aria-label="Image rashifal sign"
                  value={singleSign}
                  onChange={(e) => setSingleSign(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                >
                  {RASHI_SIGN_OPTIONS.map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.hindiName} ({r.name})
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : contentType === 'numerology' && mediaType !== 'carousel' ? (
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#4A4236]">Mulank Number (1–9)</label>
              <select
                aria-label="Numerology mulank number"
                value={mulankOption}
                onChange={(e) => setMulankOption(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <option key={n} value={`mulank-${n}`}>
                    Mulank {n} (मूलांक {n})
                  </option>
                ))}
              </select>
            </div>
          ) : contentType === 'palmistry' ? (
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#4A4236]">Hand Reading Focus</label>
              <select
                aria-label="Palmistry reading focus"
                value={palmFocus}
                onChange={(e) => setPalmFocus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              >
                <option value="palm-auto">Auto-Rotate Samudrika Topic (1,520 Entries)</option>
                <option value="lines">Major Palm Lines (Life, Heart, Head, Fate)</option>
                <option value="mounts">Ten Mounts (Jupiter, Saturn, Sun, Moon...)</option>
                <option value="marks">Sacred &amp; Warning Marks (Trishul, Fish, Star...)</option>
                <option value="digits">Fingers, Phalanges &amp; Thumb Yava</option>
                <option value="shapes_nails">Hand Shapes &amp; Nail Secrets (Back Hand)</option>
                <option value="dual_combos">Left vs Right Hand &amp; Rare Yogas</option>
                <option value="trishul">Spotlight: Trishul Mark</option>
                <option value="fish">Spotlight: Matsya (Fish) Mark</option>
                <option value="thumb_yava">Spotlight: Thumb Yava (Barley Sign)</option>
                <option value="nails_all">Spotlight: Finger Nails Health &amp; Fortune</option>
              </select>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#4A4236]">Aspect Format</label>
              {mediaType === 'video' ? (
                <div className="px-3 py-2 rounded-lg bg-[#FAF8F3] border border-[#C6A45B]/25 text-[#4A4236]">
                  Brand Video Format: <strong className="uppercase">{brandGroup.videoFormat}</strong>
                </div>
              ) : (
                <select
                  aria-label="Carousel or image aspect ratio"
                  value={carouselFormat}
                  onChange={(e) => setCarouselFormat(e.target.value as '4:5' | '1:1')}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                >
                  <option value="4:5">4:5 Vertical Portrait (Instagram / FB)</option>
                  <option value="1:1">1:1 Square Feed</option>
                </select>
              )}
            </div>
          )}
        </div>

        {/* Conditional Sub-Row for 3-Rashi batch or Single Rashi + Action CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#C6A45B]/20">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {contentType === 'rashifal' && mediaType === 'video' && rashiMode === 'triple' && (
              <>
                <span className="text-[11px] font-medium text-[#6E6557]">3-Rashi Group:</span>
                {BATCH_PRESETS.map((b) => (
                  <button
                    key={b.batchIndex}
                    type="button"
                    onClick={() => setBatchIndex(b.batchIndex)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] ${
                      batchIndex === b.batchIndex
                        ? 'bg-[#EFE9DC] border-[#C6A45B] text-[#1C1915] font-semibold'
                        : 'bg-[#FAF8F3] border-[#C6A45B]/30 text-[#6E6557]'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </>
            )}
            {contentType === 'rashifal' && mediaType === 'video' && rashiMode === 'single' && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-[#6E6557]">Sign:</span>
                <select
                  aria-label="Single zodiac sign for video"
                  value={singleSign}
                  onChange={(e) => setSingleSign(e.target.value)}
                  className="px-2.5 py-1 rounded-md bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs"
                >
                  {RASHI_SIGN_OPTIONS.map((r) => (
                    <option key={r.slug} value={r.slug}>
                      {r.hindiName} ({r.name})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {contentType === 'palmistry' && mediaType !== 'video' && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-[#6E6557]">Aspect Format:</span>
                <select
                  aria-label="Palmistry carousel or image aspect ratio"
                  value={carouselFormat}
                  onChange={(e) => setCarouselFormat(e.target.value as '4:5' | '1:1')}
                  className="px-2.5 py-1 rounded-md bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs"
                >
                  <option value="4:5">4:5 Portrait</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={running || renderingMp4}
              onClick={() => runTest(false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] text-xs font-semibold disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {running
                  ? 'Generating...'
                  : mediaType === 'video'
                    ? 'Generate Video Test'
                    : mediaType === 'carousel'
                      ? 'Generate Carousel Test'
                      : 'Generate Image Test'}
              </span>
            </button>
            {mediaType === 'video' && (
              <button
                type="button"
                disabled={running || renderingMp4}
                onClick={() => runTest(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1915] hover:bg-[#332D26] text-[#F8F5EE] text-xs font-medium disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{renderingMp4 ? 'Queuing MP4...' : 'Render Real MP4'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Display */}
      {!result ? (
        <div className="bg-white border border-dashed border-[#C6A45B]/45 rounded-xl p-10 text-center space-y-2">
          <div className="text-sm font-medium text-[#1C1915]">
            Ready to test {brandGroup.name}&apos;s isolated {mediaType === 'video' ? 'Video' : mediaType === 'carousel' ? 'Swipe Carousel' : 'Single Image'} pipeline
          </div>
          <p className="text-xs text-[#6E6557] max-w-lg mx-auto">
            Click <strong>Generate {mediaType === 'video' ? 'Video' : mediaType === 'carousel' ? 'Carousel' : 'Image'} Test</strong> above to render real visuals, verify topic-matched hooks, inspect captions/hashtags, and audit the posting schedule safely.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Stage: Visual Preview */}
          <div className="lg:col-span-6 bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#C6A45B]/25 pb-3">
              <div>
                <div className="text-[11px] font-medium text-[#9A7225]">
                  {result.mediaType === 'video'
                    ? 'Interactive Broadcast Video Stage'
                    : result.mediaType === 'carousel'
                      ? `Rendered PNG Carousel (${result.deck?.slideCount || 0} Slides)`
                      : 'Rendered PNG Single Image'}
                </div>
                <h4 className="text-sm font-semibold text-[#1C1915]">{result.title}</h4>
                <div className="text-[11px] text-[#6E6557] mt-0.5">
                  Design: <strong>{result.designName}</strong> · Brand: <strong>{result.identity.brandWordmark}</strong>
                </div>
              </div>
            </div>

            {result.mediaType === 'video' && result.slides ? (
              <div className="space-y-4 flex flex-col items-center">
                <div className="w-full max-w-[350px]">
                  <LiveVideoPreview
                    key={`${result.templateId}-${result.signOrNumber}-${result.rashiMode}`}
                    templateId={result.templateId}
                    animationPresetId={result.animationPresetId}
                    format={brandGroup.videoFormat}
                    slides={result.slides}
                    layoutValidations={result.layoutValidations}
                    footerRight={result.identity.websiteLabel}
                  />
                </div>

                {result.renderJobId && (
                  <div
                    data-testid="brand-test-mp4-status"
                    data-job-status={mp4Status?.status || 'QUEUED'}
                    data-job-progress={mp4Status?.progress ?? 0}
                    className="w-full rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/35 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-medium text-[#1C1915] gap-2">
                      <span className="truncate">MP4 Render Job: {result.renderJobId}</span>
                      <span className="tabular-nums shrink-0 text-[#9A7225]">
                        {mp4Status?.status || 'QUEUED'} ({mp4Status?.progress ?? 0}%)
                      </span>
                    </div>
                    {mp4Status?.status === 'COMPLETED' && (
                      <AuthenticatedVideoPlayer
                        key={result.renderJobId}
                        playbackUrlEndpoint={`/videos/${encodeURIComponent(result.renderJobId)}/playback-url`}
                        fallbackDownloadEndpoint={`/videos/${encodeURIComponent(result.renderJobId)}/download`}
                        className="w-full rounded-lg border border-[#C6A45B]/35 bg-black max-h-[360px]"
                      />
                    )}
                    {mp4Status?.status === 'FAILED' && (
                      <div className="text-red-700 text-[11px]">
                        Render error: {mp4Status.error || 'FFmpeg/TTS render failed.'}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : result.deck ? (
              <div className="space-y-3">
                <div className="relative rounded-xl overflow-hidden border border-[#C6A45B]/35 bg-[#F8F5EE] flex items-center justify-center">
                  <img
                    src={`/api/v1/carousels/${encodeURIComponent(result.deck.deckKey)}/slide/${deckSlideIndex + 1}`}
                    alt={`${result.title} — Slide ${deckSlideIndex + 1}`}
                    className="w-full max-h-[520px] object-contain"
                  />
                </div>

                {result.deck.slideCount > 1 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        disabled={deckSlideIndex === 0}
                        onClick={() => setDeckSlideIndex((i) => Math.max(0, i - 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>Prev Slide</span>
                      </button>
                      <span className="text-[11px] font-medium text-[#4A4236] tabular-nums">
                        Slide {deckSlideIndex + 1} of {result.deck.slideCount}
                      </span>
                      <button
                        type="button"
                        disabled={deckSlideIndex >= result.deck.slideCount - 1}
                        onClick={() => setDeckSlideIndex((i) => Math.min(result.deck!.slideCount - 1, i + 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 disabled:opacity-40"
                      >
                        <span>Next Slide</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {Array.from({ length: result.deck.slideCount }, (_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setDeckSlideIndex(idx)}
                          className={`shrink-0 w-12 h-15 rounded border overflow-hidden ${
                            idx === deckSlideIndex
                              ? 'border-[#D99B32] ring-2 ring-[#D99B32]/40'
                              : 'border-[#C6A45B]/30 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={`/api/v1/carousels/${encodeURIComponent(result.deck!.deckKey)}/slide/${idx + 1}`}
                            alt={`Thumb ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Right Panel: Accurate Hook Audit, Caption, Script, Schedule */}
          <div className="lg:col-span-6 space-y-4">
            {/* Exact Hook Verification Card */}
            <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#1C1915]">Accurate Topic-Matched Hook</div>
                {result.hookInfo && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#EBF5F0] border border-emerald-600/30 text-emerald-900">
                    {result.hookInfo.sourceLabel}
                  </span>
                )}
              </div>
              {result.hookInfo?.hookText ? (
                <div className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/35 p-3 text-xs text-[#1C1915] font-medium leading-relaxed">
                  {result.hookInfo.hookText}
                </div>
              ) : (
                <div className="rounded-lg bg-amber-50 border border-amber-500/40 p-3 text-xs text-amber-950">
                  No matching hook line was returned for this language. Check Hooks Library.
                </div>
              )}
              {result.hookInfo && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6E6557] tabular-nums">
                  <span>Key: <strong className="font-mono">{result.hookInfo.phraseKey}</strong></span>
                  <span>Fresh in Pool: <strong>{result.hookInfo.freshCount}</strong> / {result.hookInfo.totalPool}</span>
                </div>
              )}
            </div>

            {/* Isolation & Accuracy Audit Checks */}
            <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-[#1C1915] flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                <span>Isolation & Posting Accuracy Audit</span>
              </div>
              <div className="space-y-1.5">
                {result.checks.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-lg px-3 py-2 border text-[11px] flex items-start gap-2 ${
                      c.ok
                        ? 'bg-[#F8F5EE] border-[#C6A45B]/25 text-[#1C1915]'
                        : 'bg-amber-50 border-amber-500/40 text-amber-950'
                    }`}
                  >
                    {c.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold">{c.title}</div>
                      <div className="text-[#6E6557]">{c.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Caption & Hashtags */}
            <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#1C1915]">Social Post Caption & Hashtags</div>
                <button
                  type="button"
                  onClick={handleCopyPostText}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/35 text-[11px] font-medium text-[#1C1915]"
                >
                  <Copy className="h-3 w-3" />
                  <span>{copiedCaption ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-[#1C1915] bg-[#F8F5EE] border border-[#C6A45B]/25 rounded-lg p-3 leading-relaxed">
                {result.caption}
              </pre>
              <div className="text-[11px] text-[#9A7225] font-medium break-words">{result.hashtags}</div>
            </div>

            {/* Voiceover Script for Video */}
            {result.narrationScript && result.narrationScript.length > 0 && (
              <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-2">
                <div className="text-xs font-semibold text-[#1C1915]">Spoken Voiceover Script (By Slide)</div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {result.narrationScript.map((ns) => (
                    <div key={ns.slide} className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/20 px-3 py-2 text-[11px]">
                      <span className="font-semibold text-[#9A7225] uppercase mr-2">
                        Slide {ns.slide} ({ns.stage}):
                      </span>
                      <span className="text-[#1C1915]">{ns.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Simulated Posting Plan */}
            <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#1C1915] flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#9A7225]" />
                  <span>Simulated Posting Plan ({result.brandName})</span>
                </div>
                <span className="text-[10px] text-[#6E6557]">
                  {result.usedSamplePlan ? 'Preview targets (no live accounts linked)' : 'Matched live Brand channels'}
                </span>
              </div>
              <div className="space-y-1.5">
                {result.postingPlan.map((slot, idx) => (
                  <div
                    key={`${slot.platform}_${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/25 px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#1C1915] truncate">{slot.label}</div>
                      <div className="text-[#6E6557]">
                        {slot.platform.toUpperCase()} · {slot.handle} · {slot.postsLast24h}/{slot.dailyCap} daily cap
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-[#1C1915] tabular-nums">{slot.istTimeDisplay}</div>
                      <div className="text-[10px] text-[#6E6557]">
                        {slot.isSample ? 'Simulation' : 'Scheduled Target'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
