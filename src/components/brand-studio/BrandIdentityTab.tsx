import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';
import { KEPT_LORD_OPTIONS, KeptLordKey } from '../../shared/templateRotation';

interface BrandGroupEditable {
  id: number;
  name: string;
  languageScope: 'hi' | 'en' | 'common';
  contentTypes: Array<'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry'>;
  signMode: 'top3' | 'all12' | 'triple4' | 'none';
  videoFormat: 'vertical' | 'landscape' | 'square';
  includeVideos: boolean;
  includeCarousels: boolean;
  includeImages: boolean;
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
  notes: string;
}

interface BrandIdentityTabProps {
  brandGroup: BrandGroupEditable;
  identityDefaults: {
    brandWordmark: string;
    handleLabel: string;
    websiteLabel: string;
    ctaTagline: string;
    ctaSubscribeLabel: string;
    ctaSubscribeSub: string;
    hashtagBase: string;
  };
  isAdmin: boolean;
  onRefresh: () => void;
  onNotice: (n: { ok: boolean; text: string } | null) => void;
}

export const BrandIdentityTab: React.FC<BrandIdentityTabProps> = ({
  brandGroup,
  identityDefaults,
  isAdmin,
  onRefresh,
  onNotice,
}) => {
  const [wordmark, setWordmark] = useState(brandGroup.brandWordmark || identityDefaults.brandWordmark);
  const [handleLabel, setHandleLabel] = useState(brandGroup.handleLabel || identityDefaults.handleLabel);
  const [websiteLabel, setWebsiteLabel] = useState(brandGroup.websiteLabel || identityDefaults.websiteLabel);
  const [hashtagBase, setHashtagBase] = useState(brandGroup.hashtagBase || identityDefaults.hashtagBase);
  const [ctaTagline, setCtaTagline] = useState(brandGroup.ctaTagline || identityDefaults.ctaTagline);
  const [ctaSubLabel, setCtaSubLabel] = useState(
    brandGroup.ctaSubscribeLabel || identityDefaults.ctaSubscribeLabel
  );
  const [ctaSubSub, setCtaSubSub] = useState(brandGroup.ctaSubscribeSub || identityDefaults.ctaSubscribeSub);
  const [rotationPool, setRotationPool] = useState<'all' | 'light' | 'dark' | 'lord'>(
    brandGroup.rotationPool || 'all'
  );
  const [rotationLordKey, setRotationLordKey] = useState<KeptLordKey | 'all'>(
    brandGroup.rotationLordKey || 'all'
  );
  const [avoidSameDay, setAvoidSameDay] = useState(brandGroup.avoidSameDayRepeats !== false);
  const [avoidPrevDay, setAvoidPrevDay] = useState(brandGroup.avoidPrevDayStreak !== false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWordmark(brandGroup.brandWordmark || identityDefaults.brandWordmark);
    setHandleLabel(brandGroup.handleLabel || identityDefaults.handleLabel);
    setWebsiteLabel(brandGroup.websiteLabel || identityDefaults.websiteLabel);
    setHashtagBase(brandGroup.hashtagBase || identityDefaults.hashtagBase);
    setCtaTagline(brandGroup.ctaTagline || identityDefaults.ctaTagline);
    setCtaSubLabel(brandGroup.ctaSubscribeLabel || identityDefaults.ctaSubscribeLabel);
    setCtaSubSub(brandGroup.ctaSubscribeSub || identityDefaults.ctaSubscribeSub);
    setRotationPool(brandGroup.rotationPool || 'all');
    setRotationLordKey(brandGroup.rotationLordKey || 'all');
    setAvoidSameDay(brandGroup.avoidSameDayRepeats !== false);
    setAvoidPrevDay(brandGroup.avoidPrevDayStreak !== false);
  }, [brandGroup, identityDefaults]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    onNotice(null);
    try {
      await apiFetch(`/social/brand-groups/${brandGroup.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: brandGroup.name,
          languageScope: brandGroup.languageScope,
          contentTypes: brandGroup.contentTypes,
          signMode: brandGroup.signMode,
          videoFormat: brandGroup.videoFormat,
          includeVideos: brandGroup.includeVideos,
          includeCarousels: brandGroup.includeCarousels,
          includeImages: brandGroup.includeImages,
          autoGenerateEnabled: brandGroup.autoGenerateEnabled,
          autoPostEnabled: brandGroup.autoPostEnabled,
          brandWordmark: wordmark.trim() || brandGroup.name,
          handleLabel: handleLabel.trim(),
          websiteLabel: websiteLabel.trim(),
          hashtagBase: hashtagBase.trim(),
          ctaTagline: ctaTagline.trim(),
          ctaSubscribeLabel: ctaSubLabel.trim(),
          ctaSubscribeSub: ctaSubSub.trim(),
          rotationPool,
          rotationLordKey,
          avoidSameDayRepeats: avoidSameDay,
          avoidPrevDayStreak: avoidPrevDay,
          notes: brandGroup.notes || '',
        }),
      });
      onNotice({ ok: true, text: `Saved ${brandGroup.name}'s isolated Identity & Rotation settings.` });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed saving brand identity.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#1C1915]">
            Watermark, Handle, Website & Hashtag Stamp
          </h3>
          <p className="text-xs text-[#6E6557] mt-0.5">
            Every video, carousel, and image created for <strong>{brandGroup.name}</strong> stamps these credentials — never another brand&apos;s identity.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Brand Wordmark</label>
            <input
              value={wordmark}
              disabled={!isAdmin}
              onChange={(e) => setWordmark(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Handle Label</label>
            <input
              value={handleLabel}
              disabled={!isAdmin}
              onChange={(e) => setHandleLabel(e.target.value)}
              placeholder="@rashifal"
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Website Footer</label>
            <input
              value={websiteLabel}
              disabled={!isAdmin}
              onChange={(e) => setWebsiteLabel(e.target.value)}
              placeholder="rashifal.com"
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Primary Hashtag</label>
            <input
              value={hashtagBase}
              disabled={!isAdmin}
              onChange={(e) => setHashtagBase(e.target.value)}
              placeholder="#Rashifal"
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <label className="block text-[11px] font-medium text-[#4A4236]">Closing Tagline</label>
            <input
              value={ctaTagline}
              disabled={!isAdmin}
              onChange={(e) => setCtaTagline(e.target.value)}
              placeholder="Make your day positive... with authentic guidance!"
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Follow / Subscribe Button</label>
            <input
              value={ctaSubLabel}
              disabled={!isAdmin}
              onChange={(e) => setCtaSubLabel(e.target.value)}
              placeholder="FOLLOW"
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Closing Subtitle</label>
            <input
              value={ctaSubSub}
              disabled={!isAdmin}
              onChange={(e) => setCtaSubSub(e.target.value)}
              placeholder="for Daily Horoscope"
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-5 space-y-4">
        <div className="text-sm font-semibold text-[#1C1915]">
          Design Rotation Rules (Strictly Scoped to {brandGroup.name})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Rotation Pool Subset</label>
            <select
              aria-label="Brand rotation pool subset"
              value={rotationPool}
              disabled={!isAdmin}
              onChange={(e) => setRotationPool(e.target.value as typeof rotationPool)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
            >
              <option value="all">All Active Designs in this Brand</option>
              <option value="light">Light Editorial Designs Only</option>
              <option value="dark">Dark Temple Designs Only</option>
              <option value="lord">Specific Deity Design Pack Only</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#4A4236]">Deity Pack Filter</label>
            <select
              aria-label="Brand deity pack filter"
              value={rotationLordKey}
              disabled={!isAdmin || rotationPool !== 'lord'}
              onChange={(e) => setRotationLordKey(e.target.value as typeof rotationLordKey)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915] disabled:opacity-50"
            >
              <option value="all">All Deities</option>
              {KEPT_LORD_OPTIONS.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-5 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={avoidSameDay}
              onChange={(e) => setAvoidSameDay(e.target.checked)}
              className="rounded border-[#C6A45B]"
            />
            <span>Avoid repeating the same design on the same day</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={avoidPrevDay}
              onChange={(e) => setAvoidPrevDay(e.target.checked)}
              className="rounded border-[#C6A45B]"
            />
            <span>Avoid consecutive-day repeats</span>
          </label>
        </div>

        {isAdmin && (
          <div className="flex justify-end pt-2 border-t border-[#C6A45B]/25">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Identity & Rotation'}
            </button>
          </div>
        )}
      </div>
    </form>
  );
};
