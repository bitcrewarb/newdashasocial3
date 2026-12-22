import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RefreshCw,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import type { ConnectionDiagnosticsResult } from '../../shared/brandWorkspaceTypes';

interface AddBrandWizardModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (brandId: number) => void;
}

const CONTENT_TYPE_OPTIONS = [
  { key: 'panchang', label: 'Panchang' },
  { key: 'rashifal', label: 'Rashifal' },
  { key: 'numerology', label: 'Numerology' },
  { key: 'knowledge', label: 'Knowledge' },
  { key: 'dosh_upay', label: 'Dosh & Upay' },
  { key: 'vastu', label: 'Vastu' },
  { key: 'palmistry', label: 'Palmistry' },
] as const;

const PLATFORM_OPTIONS = [
  { value: 'youtube', label: 'YouTube' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'twitter', label: 'X / Twitter' },
] as const;

interface CreatedAccountEntry {
  id: number;
  platform: string;
  accountLabel: string;
  handle: string;
  testing: boolean;
  diagnostics?: ConnectionDiagnosticsResult;
}

const CREDENTIAL_FIELDS: Record<string, Array<{ key: string; label: string; placeholder: string; secret?: boolean }>> = {
  youtube: [
    { key: 'clientId', label: 'OAuth Client ID', placeholder: 'Google Cloud OAuth client ID' },
    { key: 'clientSecret', label: 'OAuth Client Secret', placeholder: 'Secret', secret: true },
    { key: 'refreshToken', label: 'Refresh Token', placeholder: 'YouTube refresh token', secret: true },
  ],
  instagram: [
    { key: 'igUserId', label: 'IG Business Account ID', placeholder: '1784...' },
    { key: 'accessToken', label: 'Long-Lived Access Token', placeholder: 'EAAG...', secret: true },
  ],
  facebook: [
    { key: 'pageId', label: 'Facebook Page ID', placeholder: '104...' },
    { key: 'pageAccessToken', label: 'Page Access Token', placeholder: 'EAAG...', secret: true },
  ],
  twitter: [
    { key: 'apiKey', label: 'API Key', placeholder: 'Consumer key' },
    { key: 'apiSecret', label: 'API Secret', placeholder: 'Consumer secret', secret: true },
    { key: 'accessToken', label: 'Access Token', placeholder: 'User token', secret: true },
    { key: 'accessTokenSecret', label: 'Access Token Secret', placeholder: 'Token secret', secret: true },
  ],
};

export const AddBrandWizardModal: React.FC<AddBrandWizardModalProps> = ({ open, onClose, onCreated }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1 — Identity
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [brandWordmark, setBrandWordmark] = useState('');
  const [handleLabel, setHandleLabel] = useState('');
  const [websiteLabel, setWebsiteLabel] = useState('');
  const [languageScope, setLanguageScope] = useState<'hi' | 'en' | 'common'>('hi');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  // Step 2 — Content & Schedule
  const [contentTypes, setContentTypes] = useState<string[]>(['panchang', 'rashifal', 'numerology', 'knowledge']);
  const [signMode, setSignMode] = useState<'triple4' | 'top3' | 'all12' | 'none'>('triple4');
  const [videoFormat, setVideoFormat] = useState<'vertical' | 'landscape' | 'square'>('vertical');
  const [includeVideos, setIncludeVideos] = useState(true);
  const [includeCarousels, setIncludeCarousels] = useState(true);
  const [includeImages, setIncludeImages] = useState(true);
  const [autoGenerateEnabled, setAutoGenerateEnabled] = useState(false);
  const [autoPostEnabled, setAutoPostEnabled] = useState(false);
  const [windowStartIst, setWindowStartIst] = useState('06:00');
  const [windowEndIst, setWindowEndIst] = useState('21:30');
  const [dailyPostTarget, setDailyPostTarget] = useState(4);

  // Step 3 — Created brand + Accounts
  const [createdBrandId, setCreatedBrandId] = useState<number | null>(null);
  const [addedAccounts, setAddedAccounts] = useState<CreatedAccountEntry[]>([]);
  const [accPlatform, setAccPlatform] = useState<'youtube' | 'instagram' | 'facebook' | 'twitter'>('youtube');
  const [accLabel, setAccLabel] = useState('');
  const [accHandle, setAccHandle] = useState('');
  const [accFormats, setAccFormats] = useState<Array<'video' | 'carousel' | 'image'>>(['video']);
  const [accCreds, setAccCreds] = useState<Record<string, string>>({});
  const [accSaving, setAccSaving] = useState(false);

  if (!open) return null;

  const resetAndClose = () => {
    setStep(1);
    setError(null);
    setName('');
    setDescription('');
    setBrandWordmark('');
    setHandleLabel('');
    setWebsiteLabel('');
    setLanguageScope('hi');
    setLogoFile(null);
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoPreview(null);
    setContentTypes(['panchang', 'rashifal', 'numerology', 'knowledge']);
    setSignMode('triple4');
    setVideoFormat('vertical');
    setIncludeVideos(true);
    setIncludeCarousels(true);
    setIncludeImages(true);
    setAutoGenerateEnabled(false);
    setAutoPostEnabled(false);
    setWindowStartIst('06:00');
    setWindowEndIst('21:30');
    setDailyPostTarget(4);
    setCreatedBrandId(null);
    setAddedAccounts([]);
    setAccPlatform('youtube');
    setAccLabel('');
    setAccHandle('');
    setAccFormats(['video']);
    setAccCreds({});
    onClose();
  };

  const toggleContentType = (key: string) => {
    setContentTypes((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((item) => item !== key) : prev) : [...prev, key]
    );
  };

  const toggleAccFormat = (fmt: 'video' | 'carousel' | 'image') => {
    setAccFormats((prev) =>
      prev.includes(fmt) ? (prev.length > 1 ? prev.filter((item) => item !== fmt) : prev) : [...prev, fmt]
    );
  };

  const handleLogoChange = (file: File | null) => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleCreateBrand = async () => {
    if (!name.trim()) {
      setError('Please enter a brand name.');
      setStep(1);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ brandGroup: { id: number } }>('/social/brand-groups', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          brandWordmark: brandWordmark.trim() || undefined,
          handleLabel: handleLabel.trim() || undefined,
          websiteLabel: websiteLabel.trim() || undefined,
          languageScope,
          contentTypes,
          signMode,
          videoFormat,
          includeVideos,
          includeCarousels,
          includeImages,
          autoGenerateEnabled,
          autoPostEnabled,
          defaultSchedule: {
            windowStartIst,
            windowEndIst,
            dailyPostTarget,
            timezone: 'Asia/Kolkata',
          },
          starterDesignPreset: 'none',
          starterHookPack: 'none',
        }),
      });
      const brandId = res.brandGroup.id;
      if (logoFile) {
        const fd = new FormData();
        fd.append('logo', logoFile);
        await apiFetch(`/brands/${brandId}/logo`, { method: 'POST', body: fd });
      }
      setCreatedBrandId(brandId);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create brand.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddAccount = async () => {
    if (!createdBrandId) return;
    if (!accLabel.trim()) {
      setError('Enter an account label (e.g. YouTube Main Hindi).');
      return;
    }
    setAccSaving(true);
    setError(null);
    try {
      const nonEmptyCreds: Record<string, string> = {};
      for (const [k, v] of Object.entries(accCreds)) {
        if (v.trim()) nonEmptyCreds[k] = v.trim();
      }
      const res = await apiFetch<{ profile: { id: number; platform: string; accountLabel: string; handle: string } }>(
        '/social/profiles',
        {
          method: 'POST',
          body: JSON.stringify({
            brandGroupId: createdBrandId,
            platform: accPlatform,
            accountLabel: accLabel.trim(),
            handle: accHandle.trim() || undefined,
            languageScope,
            contentTypes,
            allowedFormats: accFormats,
            credentials: Object.keys(nonEmptyCreds).length > 0 ? nonEmptyCreds : undefined,
            dailyCap: Math.max(1, dailyPostTarget),
            minIntervalMinutes: 60,
            windowStartIst,
            windowEndIst,
            isEnabled: true,
          }),
        }
      );
      setAddedAccounts((prev) => [
        ...prev,
        {
          id: res.profile.id,
          platform: res.profile.platform,
          accountLabel: res.profile.accountLabel,
          handle: res.profile.handle || '',
          testing: false,
        },
      ]);
      setAccLabel('');
      setAccHandle('');
      setAccCreds({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add social account.');
    } finally {
      setAccSaving(false);
    }
  };

  const handleTestAccount = async (accountId: number) => {
    setAddedAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, testing: true } : a)));
    try {
      const diag = await apiFetch<ConnectionDiagnosticsResult>(`/social/profiles/${accountId}/test`, {
        method: 'POST',
      });
      setAddedAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, testing: false, diagnostics: diag } : a)));
    } catch (err) {
      const fallback: ConnectionDiagnosticsResult = {
        ok: false,
        status: 'error',
        details: err instanceof Error ? err.message : 'Connection test failed.',
        warnings: [],
        checks: [],
        checkedAt: new Date().toISOString(),
      };
      setAddedAccounts((prev) => prev.map((a) => (a.id === accountId ? { ...a, testing: false, diagnostics: fallback } : a)));
    }
  };

  const handleFinish = () => {
    const id = createdBrandId;
    resetAndClose();
    if (id) onCreated(id);
  };

  const fields = CREDENTIAL_FIELDS[accPlatform] || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#C6A45B]/35 bg-[#F8F5EE] text-[#1C1915] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C6A45B]/25 bg-[#EFE9DC] px-5 py-4">
          <div>
            <h2 className="font-serif text-lg font-bold tracking-tight text-[#1C1915]">Add New Brand</h2>
            <p className="mt-0.5 text-xs text-[#4A4236]">
              Step {step} of 3 · {step === 1 ? 'Identity & Logo' : step === 2 ? 'Content & Schedule' : 'Connect Social Accounts'}
            </p>
          </div>
          <button
            type="button"
            onClick={createdBrandId ? handleFinish : resetAndClose}
            className="rounded-lg p-1.5 text-[#4A4236] transition hover:bg-[#1C1915]/10"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 border-b border-[#C6A45B]/20 bg-[#F4EFE4] text-xs font-medium">
          {[
            { num: 1, label: '1. Identity' },
            { num: 2, label: '2. Content & Schedule' },
            { num: 3, label: '3. Social Accounts' },
          ].map((item) => (
            <div
              key={item.num}
              className={`border-b-2 px-3 py-2.5 text-center transition ${
                step === item.num
                  ? 'border-[#9A7225] bg-[#F8F5EE] text-[#1C1915]'
                  : step > item.num
                    ? 'border-[#157A4B]/50 text-[#157A4B]'
                    : 'border-transparent text-[#4A4236]/70'
              }`}
            >
              {item.label}
            </div>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-800">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                  Brand Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dashamarg Rashifal Hindi"
                  className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm text-[#1C1915] outline-none focus:border-[#9A7225]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="What does this brand publish and for which audience?"
                  className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm text-[#1C1915] outline-none focus:border-[#9A7225]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Primary Language
                  </label>
                  <select
                    value={languageScope}
                    onChange={(e) => setLanguageScope(e.target.value as 'hi' | 'en' | 'common')}
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm outline-none focus:border-[#9A7225]"
                  >
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="en">English</option>
                    <option value="common">Bilingual / Common</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Default Handle Label
                  </label>
                  <input
                    type="text"
                    value={handleLabel}
                    onChange={(e) => setHandleLabel(e.target.value)}
                    placeholder="@dashamargrashifal"
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm outline-none focus:border-[#9A7225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Wordmark
                  </label>
                  <input
                    type="text"
                    value={brandWordmark}
                    onChange={(e) => setBrandWordmark(e.target.value)}
                    placeholder="Optional watermark title"
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm outline-none focus:border-[#9A7225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Website
                  </label>
                  <input
                    type="text"
                    value={websiteLabel}
                    onChange={(e) => setWebsiteLabel(e.target.value)}
                    placeholder="dashamarg.com"
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm outline-none focus:border-[#9A7225]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                  Brand Logo (Optional)
                </label>
                <div className="mt-1.5 flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#C6A45B]/35 bg-[#EFE9DC]">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo preview" className="h-full w-full object-cover" />
                    ) : (
                      <Upload className="h-5 w-5 text-[#9A7225]" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#C6A45B]/50 bg-white px-3 py-1.5 text-xs font-medium text-[#1C1915] hover:bg-[#EFE9DC]">
                      <Upload className="h-3.5 w-3.5 text-[#9A7225]" />
                      Choose PNG / JPG / WebP
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => handleLogoChange(e.target.files?.[0] || null)}
                      />
                    </label>
                    <p className="text-[11px] text-[#4A4236]">Stored privately for this brand only.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                  Content Topics
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CONTENT_TYPE_OPTIONS.map((opt) => {
                    const checked = contentTypes.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleContentType(opt.key)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition ${
                          checked
                            ? 'border-[#9A7225] bg-[#9A7225]/10 text-[#1C1915]'
                            : 'border-[#C6A45B]/30 bg-white text-[#4A4236] hover:bg-[#EFE9DC]/60'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {checked && <CheckCircle2 className="h-3.5 w-3.5 text-[#9A7225]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Rashifal Sign Mode
                  </label>
                  <select
                    value={signMode}
                    onChange={(e) => setSignMode(e.target.value as 'triple4' | 'top3' | 'all12' | 'none')}
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm outline-none focus:border-[#9A7225]"
                  >
                    <option value="triple4">4 Triple-Rashi Reels (all 12 signs)</option>
                    <option value="top3">Top 3 Signs Daily</option>
                    <option value="all12">All 12 Individual Reels</option>
                    <option value="none">No Rashifal Reels</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Default Video Format
                  </label>
                  <select
                    value={videoFormat}
                    onChange={(e) => setVideoFormat(e.target.value as 'vertical' | 'landscape' | 'square')}
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm outline-none focus:border-[#9A7225]"
                  >
                    <option value="vertical">Vertical 9:16 (Reels / Shorts)</option>
                    <option value="landscape">Landscape 16:9 (YouTube)</option>
                    <option value="square">Square 1:1 (Feed)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                  Included Media Formats
                </label>
                <div className="mt-2 flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={includeVideos}
                      onChange={(e) => setIncludeVideos(e.target.checked)}
                      className="h-4 w-4 accent-[#9A7225]"
                    />
                    <span>Videos</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={includeCarousels}
                      onChange={(e) => setIncludeCarousels(e.target.checked)}
                      className="h-4 w-4 accent-[#9A7225]"
                    />
                    <span>Carousels</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={includeImages}
                      onChange={(e) => setIncludeImages(e.target.checked)}
                      className="h-4 w-4 accent-[#9A7225]"
                    />
                    <span>Single Images</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Start Window (IST)
                  </label>
                  <input
                    type="time"
                    value={windowStartIst}
                    onChange={(e) => setWindowStartIst(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm tabular-nums outline-none focus:border-[#9A7225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    End Window (IST)
                  </label>
                  <input
                    type="time"
                    value={windowEndIst}
                    onChange={(e) => setWindowEndIst(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm tabular-nums outline-none focus:border-[#9A7225]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Daily Post Target
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={dailyPostTarget}
                    onChange={(e) => setDailyPostTarget(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                    className="mt-1.5 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-sm tabular-nums outline-none focus:border-[#9A7225]"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-[#C6A45B]/25 bg-[#EFE9DC]/60 p-3 text-xs text-[#4A4236]">
                <label className="flex items-center gap-2 font-medium text-[#1C1915]">
                  <input
                    type="checkbox"
                    checked={autoGenerateEnabled}
                    onChange={(e) => setAutoGenerateEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#9A7225]"
                  />
                  Enable daily auto-generation for this brand
                </label>
                <label className="flex items-center gap-2 font-medium text-[#1C1915]">
                  <input
                    type="checkbox"
                    checked={autoPostEnabled}
                    onChange={(e) => setAutoPostEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#9A7225]"
                  />
                  Enable auto-posting after approval (leave off until accounts are tested)
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#157A4B]/30 bg-[#157A4B]/10 px-3 py-2.5 text-xs text-[#157A4B]">
                Brand <strong>{name}</strong> has been created. You can connect social accounts now and run a real connection test, or finish and connect them later in the Brand Workspace.
              </div>

              {/* Added accounts */}
              {addedAccounts.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                    Connected in This Brand ({addedAccounts.length})
                  </h3>
                  {addedAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="rounded-lg border border-[#C6A45B]/30 bg-white p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[#1C1915]">{acc.accountLabel}</span>
                          <span className="text-[#4A4236]"> · {acc.platform.toUpperCase()}{acc.handle ? ` · ${acc.handle}` : ''}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTestAccount(acc.id)}
                          disabled={acc.testing}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6A45B]/40 bg-[#F8F5EE] px-2.5 py-1 text-xs font-medium text-[#1C1915] hover:bg-[#EFE9DC]"
                        >
                          {acc.testing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5 text-[#9A7225]" />
                          )}
                          Test Connection
                        </button>
                      </div>
                      {acc.diagnostics && (
                        <div className="mt-2 flex items-start gap-1.5 border-t border-[#C6A45B]/20 pt-2">
                          {acc.diagnostics.status === 'connected' ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#157A4B]" />
                          ) : acc.diagnostics.status === 'warning' ? (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                          ) : (
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" />
                          )}
                          <div className="text-[#4A4236]">
                            <span className="font-medium text-[#1C1915]">{acc.diagnostics.status.toUpperCase()}</span> — {acc.diagnostics.details}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add account form */}
              <div className="space-y-3 rounded-lg border border-[#C6A45B]/30 bg-white p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                  Add Social Account
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#4A4236]">Platform</label>
                    <select
                      value={accPlatform}
                      onChange={(e) => {
                        setAccPlatform(e.target.value as 'youtube' | 'instagram' | 'facebook' | 'twitter');
                        setAccCreds({});
                      }}
                      className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-[#F8F5EE] px-2.5 py-1.5 text-xs outline-none focus:border-[#9A7225]"
                    >
                      {PLATFORM_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#4A4236]">Account Label *</label>
                    <input
                      type="text"
                      value={accLabel}
                      onChange={(e) => setAccLabel(e.target.value)}
                      placeholder="e.g. YouTube Main"
                      className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-[#F8F5EE] px-2.5 py-1.5 text-xs outline-none focus:border-[#9A7225]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#4A4236]">Handle</label>
                    <input
                      type="text"
                      value={accHandle}
                      onChange={(e) => setAccHandle(e.target.value)}
                      placeholder="@channel"
                      className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-[#F8F5EE] px-2.5 py-1.5 text-xs outline-none focus:border-[#9A7225]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-[#4A4236]">Allowed Content Formats</span>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
                    {(['video', 'carousel', 'image'] as const).map((fmt) => (
                      <label key={fmt} className="flex items-center gap-1.5 capitalize">
                        <input
                          type="checkbox"
                          checked={accFormats.includes(fmt)}
                          onChange={() => toggleAccFormat(fmt)}
                          className="h-3.5 w-3.5 accent-[#9A7225]"
                        />
                        {fmt}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {fields.map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-medium text-[#4A4236]">{f.label}</label>
                      <input
                        type={f.secret ? 'password' : 'text'}
                        value={accCreds[f.key] || ''}
                        onChange={(e) => setAccCreds((prev) => ({ ...prev, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                        className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-[#F8F5EE] px-2.5 py-1.5 text-xs outline-none focus:border-[#9A7225]"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddAccount}
                  disabled={accSaving}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1C1915] px-3 py-1.5 text-xs font-medium text-[#F8F5EE] transition hover:bg-[#312B23] disabled:opacity-60"
                >
                  {accSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Add Account to Brand
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#C6A45B]/25 bg-[#EFE9DC] px-5 py-3">
          <div>
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-1.5 text-xs font-medium text-[#1C1915] hover:bg-[#F4EFE4]"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step < 3 && (
              <button
                type="button"
                onClick={resetAndClose}
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-[#4A4236] hover:bg-[#1C1915]/10"
              >
                Cancel
              </button>
            )}
            {step === 1 && (
              <button
                type="button"
                onClick={() => {
                  if (!name.trim()) {
                    setError('Please enter a brand name to continue.');
                    return;
                  }
                  setError(null);
                  setStep(2);
                }}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#9A7225] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#825F1C]"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                onClick={handleCreateBrand}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9A7225] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#825F1C] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Brand & Continue
              </button>
            )}
            {step === 3 && (
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#157A4B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#11643D]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Open Brand Workspace
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
