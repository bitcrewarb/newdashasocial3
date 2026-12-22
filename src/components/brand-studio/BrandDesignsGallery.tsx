import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  Edit2,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import { KEPT_LORD_OPTIONS, KeptLordKey } from '../../shared/templateRotation';
import type { VideoTemplateId } from '../../shared/videoDesignSystem';
import type { PreviewSlideSpec } from '../../types/studio';
import { LiveVideoPreview } from '../LiveVideoPreview';

export interface BrandDesignPalette {
  bgPrimary: string;
  bgSecondary: string;
  surfaceCard: string;
  borderPrimary: string;
  accent: string;
  textHeading: string;
  textMuted: string;
}

export interface StudioDesignItem {
  designKey: string;
  brandGroupId: number;
  templateId: string;
  displayName: string;
  deityKey: string;
  deityName?: string;
  code?: string;
  isLightTheme: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  palette: BrandDesignPalette;
}

export interface StudioBaseTemplate {
  id: string;
  code: string;
  name: string;
  hindiName?: string;
  deityKey: string;
  deityName: string;
  isLightTheme: boolean;
  palette: BrandDesignPalette;
}

interface PreviewDataResponse {
  title: string;
  templateId: VideoTemplateId;
  slides: PreviewSlideSpec[];
  layoutValidations: Array<{
    allSlidesValid: boolean;
    warnings: string[];
  }>;
  hookInfo?: {
    phraseId: number | null;
    phraseKey: string;
    hookText: string;
  } | null;
}

interface BrandDesignsGalleryProps {
  brandGroupId: number;
  brandName: string;
  wordmark: string;
  handleLabel: string;
  websiteLabel: string;
  defaultContentType: 'panchang' | 'rashifal' | 'numerology' | 'knowledge' | 'dosh_upay' | 'vastu' | 'palmistry';
  defaultLanguage: 'hi' | 'en';
  defaultVideoFormat: 'vertical' | 'landscape' | 'square';
  selectedDate: string;
  selectedLocationId: string;
  designs: StudioDesignItem[];
  baseTemplates: StudioBaseTemplate[];
  isAdmin: boolean;
  onRefresh: () => void;
  onNotice: (n: { ok: boolean; text: string } | null) => void;
  onLaunchTestWithDesign: (templateId: string, mediaType: 'video' | 'carousel' | 'image') => void;
}

export const BrandDesignsGallery: React.FC<BrandDesignsGalleryProps> = ({
  brandGroupId,
  brandName,
  wordmark,
  handleLabel,
  websiteLabel,
  defaultContentType,
  defaultLanguage,
  defaultVideoFormat,
  selectedDate,
  selectedLocationId,
  designs,
  baseTemplates,
  isAdmin,
  onRefresh,
  onNotice,
  onLaunchTestWithDesign,
}) => {
  const [designFilter, setDesignFilter] = useState<'all' | 'active' | 'light' | 'dark'>('all');
  const [designSearch, setDesignSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);
  const [busy, setBusy] = useState<string | null>(null);
  const [addTplId, setAddTplId] = useState<string>(baseTemplates[0]?.id || '');
  const [addTplName, setAddTplName] = useState('');
  const [importLord, setImportLord] = useState<KeptLordKey>('ganesh');
  const [editingDesignKey, setEditingDesignKey] = useState<string | null>(null);
  const [editingDesignName, setEditingDesignName] = useState('');
  const [confirmClearDesigns, setConfirmClearDesigns] = useState(false);
  const [previewDesign, setPreviewDesign] = useState<StudioDesignItem | null>(null);
  const previewPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(24);
  }, [brandGroupId, designFilter, designSearch]);

  useEffect(() => {
    if (previewDesign && previewPanelRef.current) {
      previewPanelRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [previewDesign]);

  const previewTopicForSlides =
    defaultContentType === 'knowledge' ? 'panchang' : defaultContentType;

  const { data: livePreviewData, isFetching: previewLoading } = useQuery({
    queryKey: [
      'brand-design-live-preview',
      brandGroupId,
      previewDesign?.templateId,
      previewTopicForSlides,
      defaultLanguage,
      defaultVideoFormat,
      selectedDate,
      selectedLocationId,
    ],
    enabled: Boolean(previewDesign),
    queryFn: () => {
      const qs = new URLSearchParams({
        brandGroupId: String(brandGroupId),
        templateId: previewDesign!.templateId,
        contentType: previewTopicForSlides,
        language: defaultLanguage,
        format: defaultVideoFormat,
        date: selectedDate,
        locationId: selectedLocationId,
        rashiMode: previewTopicForSlides === 'rashifal' ? 'triple' : 'single',
      });
      return apiFetch<PreviewDataResponse>(`/video-design/preview-data?${qs.toString()}`);
    },
  });

  const filteredDesigns = useMemo(() => {
    const q = designSearch.trim().toLowerCase();
    return designs.filter((d) => {
      if (designFilter === 'active' && !d.isActive) return false;
      if (designFilter === 'light' && !d.isLightTheme) return false;
      if (designFilter === 'dark' && d.isLightTheme) return false;
      if (
        q &&
        !d.displayName.toLowerCase().includes(q) &&
        !d.templateId.toLowerCase().includes(q) &&
        !d.deityKey.toLowerCase().includes(q) &&
        !(d.deityName || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [designs, designFilter, designSearch]);

  const visibleDesigns = useMemo(
    () => filteredDesigns.slice(0, visibleCount),
    [filteredDesigns, visibleCount]
  );

  const supportsExpansionPack = useMemo(() => {
    const n = brandName.trim().toLowerCase();
    return (
      n.includes('rashifal') ||
      n.includes('panchang') ||
      n.includes('numerology') ||
      n.includes('dosh') ||
      n.includes('upay') ||
      n.includes('vastu') ||
      n.includes('palmistry') ||
      n.includes('hand')
    );
  }, [brandName]);

  const hideDeityPackControls = defaultContentType === 'palmistry' || defaultContentType === 'vastu';

  const handleImportDesignPack = async (
    preset: 'all372' | 'expansion300' | 'all72' | 'light36' | 'dark36' | 'lord'
  ) => {
    setBusy(`imp_d_${preset}`);
    onNotice(null);
    setConfirmClearDesigns(false);
    try {
      const res = await apiFetch<{ added: number; totalActive: number }>(
        `/social/brand-groups/${brandGroupId}/designs/import-pack`,
        {
          method: 'POST',
          body: JSON.stringify({ preset, lordKey: preset === 'lord' ? importLord : undefined }),
        }
      );
      onNotice({
        ok: true,
        text: `Imported ${res.added} isolated design(s) into ${brandName} (${res.totalActive} active total).`,
      });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed to import starter designs.' });
    } finally {
      setBusy(null);
    }
  };

  const handleAddSingleDesign = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenId = addTplId || baseTemplates[0]?.id;
    if (!chosenId) return;
    setBusy('add_design');
    onNotice(null);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/designs`, {
        method: 'POST',
        body: JSON.stringify({
          templateId: chosenId,
          displayName: addTplName.trim() || undefined,
        }),
      });
      setAddTplName('');
      onNotice({ ok: true, text: `Added design cleanly to ${brandName}.` });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Could not add design.' });
    } finally {
      setBusy(null);
    }
  };

  const handleToggleDesignActive = async (d: StudioDesignItem) => {
    setBusy(`tog_${d.designKey}`);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/designs/${encodeURIComponent(d.designKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !d.isActive }),
      });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed updating design status.' });
    } finally {
      setBusy(null);
    }
  };

  const handleSaveDesignName = async (d: StudioDesignItem) => {
    if (!editingDesignName.trim()) return;
    setBusy(`ren_${d.designKey}`);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/designs/${encodeURIComponent(d.designKey)}`, {
        method: 'PATCH',
        body: JSON.stringify({ displayName: editingDesignName.trim() }),
      });
      setEditingDesignKey(null);
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed renaming design.' });
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteDesign = async (d: StudioDesignItem) => {
    setBusy(`del_${d.designKey}`);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/designs/${encodeURIComponent(d.designKey)}`, {
        method: 'DELETE',
      });
      if (previewDesign?.designKey === d.designKey) {
        setPreviewDesign(null);
      }
      onNotice({ ok: true, text: `Removed design "${d.displayName}" from ${brandName}.` });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed removing design.' });
    } finally {
      setBusy(null);
    }
  };

  const handleClearDesigns = async () => {
    if (!confirmClearDesigns) {
      setConfirmClearDesigns(true);
      return;
    }
    setBusy('clear_designs');
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/designs`, { method: 'DELETE' });
      setConfirmClearDesigns(false);
      setPreviewDesign(null);
      onNotice({ ok: true, text: `Cleared all designs from ${brandName}.` });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed clearing designs.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Selected Design Inspector */}
      {previewDesign && (
        <div
          ref={previewPanelRef}
          className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4 scroll-mt-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#C6A45B]/25 pb-3">
            <div>
              <div className="text-[11px] font-medium text-[#9A7225]">Live Brand Design Preview</div>
              <h3 className="text-base font-semibold text-[#1C1915]">
                {previewDesign.displayName}{' '}
                <span className="text-xs font-mono text-[#6E6557]">[{previewDesign.code || previewDesign.templateId}]</span>
              </h3>
              <p className="text-xs text-[#6E6557] mt-0.5">
                Stamped with <strong>{wordmark}</strong> ({handleLabel} · {websiteLabel})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewDesign(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#C6A45B]/35 text-xs text-[#4A4236] hover:bg-[#F4EFE4]"
              aria-label="Close design preview"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close Preview</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 flex justify-center">
              {previewLoading || !livePreviewData ? (
                <div className="w-full max-w-[320px] aspect-[9/16] rounded-xl bg-[#F8F5EE] border border-[#C6A45B]/35 flex flex-col items-center justify-center gap-2 text-xs text-[#6E6557]">
                  <div className="h-6 w-6 rounded-full border-2 border-[#9A7225] border-t-transparent animate-spin" />
                  <span>Rendering {wordmark} preview stage...</span>
                </div>
              ) : (
                <div className="w-full max-w-[340px]">
                  <LiveVideoPreview
                    templateId={previewDesign.templateId as VideoTemplateId}
                    animationPresetId="cinematic"
                    format={defaultVideoFormat}
                    slides={livePreviewData.slides}
                    footerRight={websiteLabel}
                    compact
                    enableMotion={false}
                  />
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/30 p-3.5 space-y-2 text-xs">
                <div className="font-semibold text-[#1C1915]">Design Palette & Details</div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#4A4236]">
                  <div>{hideDeityPackControls ? 'Visual Theme' : 'Deity Theme'}: <strong>{previewDesign.deityName || previewDesign.deityKey}</strong></div>
                  <div>Tone: <strong>{previewDesign.isLightTheme ? 'Light Editorial' : 'Dark Temple'}</strong></div>
                  <div>Status: <strong>{previewDesign.isActive ? 'Active in Rotation' : 'Paused'}</strong></div>
                  <div>Format: <strong>{defaultVideoFormat}</strong></div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  {[
                    ['Primary BG', previewDesign.palette.bgPrimary],
                    ['Secondary BG', previewDesign.palette.bgSecondary],
                    ['Accent', previewDesign.palette.accent],
                    ['Text', previewDesign.palette.textHeading],
                  ].map(([lbl, hex]) => (
                    <div key={lbl} className="flex items-center gap-1.5 text-[10px] text-[#6E6557]">
                      <span
                        className="inline-block h-4 w-4 rounded border border-black/15"
                        style={{ backgroundColor: hex }}
                        title={`${lbl}: ${hex}`}
                      />
                      <span>{lbl}</span>
                    </div>
                  ))}
                </div>
              </div>

              {livePreviewData?.hookInfo?.hookText && (
                <div className="rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/30 p-3.5 space-y-1 text-xs">
                  <div className="text-[11px] font-medium text-[#9A7225]">Sample Matched Brand Hook</div>
                  <p className="text-[#1C1915] font-medium leading-relaxed">{livePreviewData.hookInfo.hookText}</p>
                </div>
              )}

              <div className="rounded-lg bg-white border border-[#C6A45B]/35 p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-[#1C1915]">Run Full Accuracy Test with this Design</div>
                <p className="text-[11px] text-[#6E6557]">
                  Opens the Test Lab locked to <strong>{previewDesign.displayName}</strong> for this Brand only.
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onLaunchTestWithDesign(previewDesign.templateId, 'video')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>Test Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchTestWithDesign(previewDesign.templateId, 'carousel')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1C1915] hover:bg-[#332D26] text-[#F8F5EE] font-medium"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Test Carousel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchTestWithDesign(previewDesign.templateId, 'image')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/45 text-[#1C1915] font-medium"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-[#9A7225]" />
                    <span>Test Image</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Import / Add Controls (Admin) */}
      {isAdmin && (
        <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#1C1915] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#9A7225]" />
              <span>Manage {brandName}&apos;s Isolated Designs</span>
            </div>
            {designs.length > 0 && (
              <button
                type="button"
                disabled={busy === 'clear_designs'}
                onClick={handleClearDesigns}
                className={`text-[11px] font-medium px-2.5 py-1 rounded-md border ${
                  confirmClearDesigns
                    ? 'bg-red-600 border-red-700 text-white'
                    : 'bg-white border-red-500/35 text-red-700 hover:bg-red-50'
                }`}
              >
                {confirmClearDesigns ? 'Click again to confirm Clear All' : 'Clear All Designs'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {supportsExpansionPack && (
              <>
                {!hideDeityPackControls && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => handleImportDesignPack('all372')}
                    className="px-3 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold disabled:opacity-50"
                  >
                    {busy === 'imp_d_all372' ? 'Restoring...' : 'Restore All 372 Designs'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => handleImportDesignPack('expansion300')}
                  className={
                    hideDeityPackControls
                      ? 'px-3 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold disabled:opacity-50'
                      : 'px-3 py-1.5 rounded-lg bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/55 text-[#1C1915] font-medium disabled:opacity-50'
                  }
                >
                  {busy === 'imp_d_expansion300' ? 'Restoring...' : '300 Exclusive Pack'}
                </button>
              </>
            )}
            {!hideDeityPackControls && (
              <>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => handleImportDesignPack('all72')}
                  className={`px-3 py-1.5 rounded-lg font-medium disabled:opacity-50 ${
                    supportsExpansionPack
                      ? 'bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#1C1915]'
                      : 'bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold'
                  }`}
                >
                  {busy === 'imp_d_all72' ? 'Importing...' : 'Base 72 Designs'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => handleImportDesignPack('light36')}
                  className="px-3 py-1.5 rounded-lg bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#1C1915] font-medium disabled:opacity-50"
                >
                  {busy === 'imp_d_light36' ? 'Importing...' : '36 Light Base'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => handleImportDesignPack('dark36')}
                  className="px-3 py-1.5 rounded-lg bg-[#1C1915] hover:bg-[#332D26] text-[#F8F5EE] font-medium disabled:opacity-50"
                >
                  {busy === 'imp_d_dark36' ? 'Importing...' : '36 Dark Themes'}
                </button>
                <div className="flex items-center gap-1.5 sm:ml-auto">
                  <select
                    aria-label="Choose deity starter pack"
                    value={importLord}
                    onChange={(e) => setImportLord(e.target.value as KeptLordKey)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs text-[#1C1915]"
                  >
                    {KEPT_LORD_OPTIONS.map((l) => (
                      <option key={l.key} value={l.key}>
                        {l.label} (12)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => handleImportDesignPack('lord')}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#EFE9DC] border border-[#C6A45B]/45 text-[#1C1915] font-medium disabled:opacity-50"
                  >
                    Import Deity
                  </button>
                </div>
              </>
            )}
          </div>

          {!hideDeityPackControls && (
            <form onSubmit={handleAddSingleDesign} className="pt-3 border-t border-[#C6A45B]/25 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
              <select
                aria-label="Base template to add"
                value={addTplId || baseTemplates[0]?.id || ''}
                onChange={(e) => setAddTplId(e.target.value)}
                className="sm:col-span-5 px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              >
                {baseTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.code}] {t.name} ({t.isLightTheme ? 'Light' : 'Dark'})
                  </option>
                ))}
              </select>
              <input
                value={addTplName}
                onChange={(e) => setAddTplName(e.target.value)}
                placeholder="Custom label for this Brand (optional)"
                className="sm:col-span-5 px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              />
              <button
                type="submit"
                disabled={busy === 'add_design'}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#1C1915] hover:bg-[#332D26] text-[#F8F5EE] font-medium disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Design Previews Grid */}
      <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                ['all', `All (${designs.length})`],
                ['active', `Active (${designs.filter((d) => d.isActive).length})`],
                ['light', `Light (${designs.filter((d) => d.isLightTheme).length})`],
                ['dark', `Dark (${designs.filter((d) => !d.isLightTheme).length})`],
              ] as const
            ).map(([fId, fLabel]) => (
              <button
                key={fId}
                type="button"
                onClick={() => setDesignFilter(fId)}
                className={`px-2.5 py-1 rounded-md border ${
                  designFilter === fId
                    ? 'bg-[#EFE9DC] border-[#C6A45B] text-[#1C1915] font-medium'
                    : 'bg-[#FAF8F3] border-[#C6A45B]/30 text-[#6E6557]'
                }`}
              >
                {fLabel}
              </button>
            ))}
          </div>
          <input
            value={designSearch}
            onChange={(e) => setDesignSearch(e.target.value)}
            placeholder={hideDeityPackControls ? 'Search design name or theme...' : 'Search design name or deity...'}
            className="px-3 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs text-[#1C1915] w-full sm:w-64"
          />
        </div>

        {filteredDesigns.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6E6557]">
            {designs.length === 0
              ? 'This Brand has 0 designs yet. Use Quick Import above to add designs for this Brand.'
              : 'No designs match your current filter.'}
          </div>
        ) : (
          <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visibleDesigns.map((d) => {
              const isSelectedPreview = previewDesign?.designKey === d.designKey;
              return (
                <div
                  key={d.designKey}
                  className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-colors ${
                    isSelectedPreview
                      ? 'border-[#D99B32] ring-2 ring-[#D99B32]/25 bg-[#FBF7EE]'
                      : d.isActive
                        ? 'border-[#C6A45B]/40 bg-[#FAF8F3]'
                        : 'border-stone-300 bg-stone-50 opacity-75'
                  }`}
                >
                  {/* Visual Miniature Stage Card */}
                  <div
                    className="p-3.5 relative border-b flex flex-col justify-between min-h-[144px]"
                    style={{
                      background: `linear-gradient(145deg, ${d.palette.bgPrimary}, ${d.palette.bgSecondary})`,
                      borderColor: d.palette.borderPrimary,
                      color: d.palette.textHeading,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span
                        className="font-semibold uppercase tracking-wider truncate"
                        style={{ color: d.palette.accent }}
                      >
                        {wordmark}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded font-mono text-[9px] tabular-nums border"
                        style={{
                          borderColor: `${d.palette.accent}55`,
                          color: d.palette.textHeading,
                          backgroundColor: `${d.palette.accent}18`,
                        }}
                      >
                        {d.code || d.deityKey.toUpperCase()}
                      </span>
                    </div>

                    <div
                      className="my-2.5 rounded-lg p-2.5 border"
                      style={{
                        backgroundColor: d.palette.bgSecondary,
                        borderColor: `${d.palette.accent}55`,
                      }}
                    >
                      <div className="text-[11px] font-semibold truncate" style={{ color: d.palette.textHeading }}>
                        {d.deityName || d.deityKey} · {defaultContentType.toUpperCase()}
                      </div>
                      <div
                        className="h-1 w-10 rounded-full my-1.5"
                        style={{ backgroundColor: d.palette.accent }}
                      />
                      <div className="text-[10px] truncate" style={{ color: d.palette.textMuted }}>
                        {d.isLightTheme ? 'Light Sacred Parchment' : 'Dark Cosmic Temple'}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[9px]" style={{ color: d.palette.textMuted }}>
                      <span className="truncate">{handleLabel}</span>
                      <span className="truncate">{websiteLabel}</span>
                    </div>
                  </div>

                  {/* Card Footer Metadata & Actions */}
                  <div className="p-3 space-y-2.5 bg-white">
                    <div className="min-w-0">
                      {editingDesignKey === d.designKey ? (
                        <div className="flex items-center gap-1">
                          <input
                            value={editingDesignName}
                            onChange={(e) => setEditingDesignName(e.target.value)}
                            className="px-2 py-1 rounded bg-[#F4EFE4] border border-[#C6A45B] text-xs w-full"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveDesignName(d)}
                            className="p-1 text-emerald-700"
                            aria-label="Save design name"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDesignKey(null)}
                            className="p-1 text-[#6E6557]"
                            aria-label="Cancel rename"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs font-semibold text-[#1C1915] truncate">{d.displayName}</div>
                      )}
                      <div className="text-[10px] text-[#6E6557] mt-0.5 truncate font-mono">
                        {d.templateId}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#C6A45B]/20 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewDesign(d)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium border ${
                            isSelectedPreview
                              ? 'bg-[#D99B32] border-[#C6A45B] text-[#1C1915]'
                              : 'bg-[#F4EFE4] hover:bg-[#EFE9DC] border-[#C6A45B]/40 text-[#1C1915]'
                          }`}
                        >
                          <Eye className="h-3 w-3" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onLaunchTestWithDesign(d.templateId, 'video')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#4A4236]"
                          title="Test Video with this Design"
                        >
                          <Film className="h-3 w-3 text-[#9A7225]" />
                          <span>Test</span>
                        </button>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy === `tog_${d.designKey}`}
                            onClick={() => handleToggleDesignActive(d)}
                            className={`px-2 py-1 rounded border text-[10px] font-semibold ${
                              d.isActive
                                ? 'bg-[#EBF5F0] border-emerald-600/30 text-emerald-900'
                                : 'bg-white border-stone-300 text-stone-600'
                            }`}
                          >
                            {d.isActive ? 'Active' : 'Paused'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDesignKey(d.designKey);
                              setEditingDesignName(d.displayName);
                            }}
                            className="p-1 text-[#6E6557] hover:text-[#1C1915]"
                            aria-label={`Rename ${d.displayName}`}
                          >
                            <Edit2 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDesign(d)}
                            className="p-1 text-red-700 hover:text-red-900"
                            aria-label={`Delete ${d.displayName}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {filteredDesigns.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#C6A45B]/25 text-xs">
              <span className="text-[#6E6557] tabular-nums">
                Showing <strong className="text-[#1C1915]">{visibleDesigns.length}</strong> of{' '}
                <strong className="text-[#1C1915]">{filteredDesigns.length}</strong> designs
              </span>
              <div className="flex items-center gap-2">
                {visibleDesigns.length < filteredDesigns.length ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + 24)}
                      className="px-3 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold"
                    >
                      Show {Math.min(24, filteredDesigns.length - visibleDesigns.length)} More
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleCount(filteredDesigns.length)}
                      className="px-3 py-1.5 rounded-lg bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#1C1915] font-medium"
                    >
                      Show All ({filteredDesigns.length})
                    </button>
                  </>
                ) : filteredDesigns.length > 24 ? (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(24)}
                    className="px-3 py-1.5 rounded-lg bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#1C1915] font-medium"
                  >
                    Collapse to 24
                  </button>
                ) : null}
              </div>
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
};
