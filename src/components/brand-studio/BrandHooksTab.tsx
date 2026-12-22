import React, { useMemo, useState } from 'react';
import { Check, Edit2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../services/api';

export interface StudioHookItem {
  id: number;
  phraseKey: string;
  brandGroupId: number;
  language: 'hi' | 'en';
  category: 'hook' | 'reel_hook_3rashi' | 'opening_hook';
  sentiment: 'positive' | 'neutral' | 'cautious';
  text: string;
  cooldownDays: number;
  isActive: boolean;
  createdAt: string;
}

interface BrandHooksTabProps {
  brandGroupId: number;
  brandName: string;
  defaultLanguage: 'hi' | 'en';
  defaultCategory: 'hook' | 'reel_hook_3rashi' | 'opening_hook';
  hooks: StudioHookItem[];
  isAdmin: boolean;
  onRefresh: () => void;
  onNotice: (n: { ok: boolean; text: string } | null) => void;
}

export const BrandHooksTab: React.FC<BrandHooksTabProps> = ({
  brandGroupId,
  brandName,
  defaultLanguage,
  defaultCategory,
  hooks,
  isAdmin,
  onRefresh,
  onNotice,
}) => {
  const [hookLangFilter, setHookLangFilter] = useState<'all' | 'hi' | 'en'>('all');
  const [hookCatFilter, setHookCatFilter] = useState<'all' | 'hook' | 'reel_hook_3rashi'>('all');
  const [hookSearch, setHookSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const [newHookText, setNewHookText] = useState('');
  const [newHookLang, setNewHookLang] = useState<'hi' | 'en'>(defaultLanguage);
  const [newHookCat, setNewHookCat] = useState<'hook' | 'reel_hook_3rashi' | 'opening_hook'>(defaultCategory);
  const [newHookSentiment, setNewHookSentiment] = useState<'positive' | 'neutral' | 'cautious'>('neutral');
  const [newHookCooldown, setNewHookCooldown] = useState(14);
  const [showBulkHooks, setShowBulkHooks] = useState(false);
  const [bulkHookLines, setBulkHookLines] = useState('');
  const [editingHookId, setEditingHookId] = useState<number | null>(null);
  const [editingHookText, setEditingHookText] = useState('');
  const [confirmClearHooks, setConfirmClearHooks] = useState(false);

  const filteredHooks = useMemo(() => {
    const q = hookSearch.trim().toLowerCase();
    return hooks.filter((h) => {
      if (hookLangFilter !== 'all' && h.language !== hookLangFilter) return false;
      if (hookCatFilter !== 'all') {
        if (hookCatFilter === 'hook' && h.category !== 'hook' && h.category !== 'opening_hook') return false;
        if (hookCatFilter === 'reel_hook_3rashi' && h.category !== 'reel_hook_3rashi') return false;
      }
      if (q && !h.text.toLowerCase().includes(q) && !h.phraseKey.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [hooks, hookLangFilter, hookCatFilter, hookSearch]);

  const handleImportStarterHooks = async (
    pack: 'rashifal' | 'panchang' | 'numerology' | 'both'
  ) => {
    setBusy(`imp_h_${pack}`);
    onNotice(null);
    setConfirmClearHooks(false);
    try {
      const res = await apiFetch<{ added: number; totalActive: number }>(
        `/social/brand-groups/${brandGroupId}/hooks/import-starter`,
        {
          method: 'POST',
          body: JSON.stringify({ pack }),
        }
      );
      onNotice({
        ok: true,
        text: `Imported ${res.added} starter hook(s) into ${brandName} (${res.totalActive} active total).`,
      });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed importing starter hooks.' });
    } finally {
      setBusy(null);
    }
  };

  const handleAddSingleHook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newHookText.trim().length < 6) {
      onNotice({ ok: false, text: 'Hook line must be at least 6 characters.' });
      return;
    }
    setBusy('add_hook');
    onNotice(null);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/hooks`, {
        method: 'POST',
        body: JSON.stringify({
          text: newHookText.trim(),
          language: newHookLang,
          category: newHookCat,
          sentiment: newHookSentiment,
          cooldownDays: newHookCooldown,
        }),
      });
      setNewHookText('');
      onNotice({ ok: true, text: `Saved isolated hook to ${brandName}.` });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Could not save hook.' });
    } finally {
      setBusy(null);
    }
  };

  const handleBulkImportHooks = async () => {
    const lines = bulkHookLines
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length >= 6);
    if (lines.length === 0) {
      onNotice({ ok: false, text: 'Paste at least 1 hook line (min 6 characters per line).' });
      return;
    }
    setBusy('bulk_hooks');
    onNotice(null);
    try {
      const res = await apiFetch<{ added: number; skippedDuplicates: number }>(
        `/social/brand-groups/${brandGroupId}/hooks/bulk`,
        {
          method: 'POST',
          body: JSON.stringify({
            lines,
            language: newHookLang,
            category: newHookCat,
            sentiment: newHookSentiment,
            cooldownDays: newHookCooldown,
          }),
        }
      );
      setBulkHookLines('');
      setShowBulkHooks(false);
      onNotice({
        ok: true,
        text: `Bulk import: ${res.added} added, ${res.skippedDuplicates} duplicate(s) skipped.`,
      });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Bulk import failed.' });
    } finally {
      setBusy(null);
    }
  };

  const handleToggleHookActive = async (h: StudioHookItem) => {
    setBusy(`tog_h_${h.id}`);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/hooks/${h.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !h.isActive }),
      });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed updating hook status.' });
    } finally {
      setBusy(null);
    }
  };

  const handleSaveHookText = async (h: StudioHookItem) => {
    if (editingHookText.trim().length < 6) return;
    setBusy(`save_h_${h.id}`);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/hooks/${h.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ text: editingHookText.trim() }),
      });
      setEditingHookId(null);
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed updating hook text.' });
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteHook = async (h: StudioHookItem) => {
    setBusy(`del_h_${h.id}`);
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/hooks/${h.id}`, { method: 'DELETE' });
      onNotice({ ok: true, text: `Removed hook from ${brandName}.` });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed removing hook.' });
    } finally {
      setBusy(null);
    }
  };

  const handleClearHooks = async () => {
    if (!confirmClearHooks) {
      setConfirmClearHooks(true);
      return;
    }
    setBusy('clear_hooks');
    try {
      await apiFetch(`/social/brand-groups/${brandGroupId}/hooks`, { method: 'DELETE' });
      setConfirmClearHooks(false);
      onNotice({ ok: true, text: `Cleared all hooks from ${brandName}.` });
      onRefresh();
    } catch (err) {
      onNotice({ ok: false, text: err instanceof Error ? err.message : 'Failed clearing hooks.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      {isAdmin && (
        <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#1C1915] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#9A7225]" />
              <span>Add or Import Hooks strictly into {brandName}</span>
            </div>
            {hooks.length > 0 && (
              <button
                type="button"
                disabled={busy === 'clear_hooks'}
                onClick={handleClearHooks}
                className={`text-[11px] font-medium px-2.5 py-1 rounded-md border ${
                  confirmClearHooks
                    ? 'bg-red-600 border-red-700 text-white'
                    : 'bg-white border-red-500/35 text-red-700 hover:bg-red-50'
                }`}
              >
                {confirmClearHooks ? 'Click again to confirm Clear All' : 'Clear All Hooks'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => handleImportStarterHooks('rashifal')}
              className="px-3 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold disabled:opacity-50"
            >
              {busy === 'imp_h_rashifal' ? 'Importing...' : 'Rashifal 3-Rashi Starter (248)'}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => handleImportStarterHooks('panchang')}
              className="px-3 py-1.5 rounded-lg bg-[#F4EFE4] hover:bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#1C1915] font-medium disabled:opacity-50"
            >
              {busy === 'imp_h_panchang' ? 'Importing...' : 'Panchang Opening Starter (51)'}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => handleImportStarterHooks('numerology')}
              className="px-3 py-1.5 rounded-lg bg-[#1C1915] hover:bg-[#332D26] text-[#F8F5EE] font-medium disabled:opacity-50"
            >
              {busy === 'imp_h_numerology' ? 'Importing...' : 'Numerology Starter (60)'}
            </button>
            <button
              type="button"
              onClick={() => setShowBulkHooks((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#EFE9DC] border border-[#C6A45B]/45 text-[#1C1915] font-medium sm:ml-auto"
            >
              {showBulkHooks ? 'Hide Bulk Import' : 'Bulk Paste Lines'}
            </button>
          </div>

          <form onSubmit={handleAddSingleHook} className="pt-3 border-t border-[#C6A45B]/25 space-y-2.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                value={newHookText}
                onChange={(e) => setNewHookText(e.target.value)}
                placeholder="Write a hook line for this brand (optional tokens: {SIGNS}, {VARA}, {NAKSHATRA})..."
                className="sm:col-span-6 px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              />
              <select
                aria-label="New hook language"
                value={newHookLang}
                onChange={(e) => setNewHookLang(e.target.value as 'hi' | 'en')}
                className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              >
                <option value="hi">Hindi (HI)</option>
                <option value="en">English (EN)</option>
              </select>
              <select
                aria-label="New hook format category"
                value={newHookCat}
                onChange={(e) => setNewHookCat(e.target.value as 'hook' | 'reel_hook_3rashi')}
                className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              >
                <option value="hook">Opening Hook</option>
                <option value="reel_hook_3rashi">3-Rashi Reel Hook</option>
              </select>
              <button
                type="submit"
                disabled={busy === 'add_hook'}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#1C1915] hover:bg-[#332D26] text-[#F8F5EE] font-medium disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Hook</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#6E6557]">
              <label className="flex items-center gap-1.5">
                <span>Sentiment:</span>
                <select
                  aria-label="New hook sentiment"
                  value={newHookSentiment}
                  onChange={(e) => setNewHookSentiment(e.target.value as 'positive' | 'neutral' | 'cautious')}
                  className="px-2 py-1 rounded bg-[#FAF8F3] border border-[#C6A45B]/30 text-[#1C1915]"
                >
                  <option value="positive">Positive</option>
                  <option value="neutral">Neutral</option>
                  <option value="cautious">Cautious</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span>Cooldown (days):</span>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={newHookCooldown}
                  onChange={(e) => setNewHookCooldown(Math.max(1, Math.min(90, Number(e.target.value) || 14)))}
                  className="w-16 px-2 py-1 rounded bg-[#FAF8F3] border border-[#C6A45B]/30 text-[#1C1915] tabular-nums"
                />
              </label>
            </div>
          </form>

          {showBulkHooks && (
            <div className="pt-3 border-t border-[#C6A45B]/25 space-y-2 text-xs">
              <textarea
                rows={4}
                value={bulkHookLines}
                onChange={(e) => setBulkHookLines(e.target.value)}
                placeholder="Paste one hook per line (uses selected Language & Type above)..."
                className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkHooks(false)}
                  className="px-3 py-1.5 text-[#6E6557]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy === 'bulk_hooks'}
                  onClick={handleBulkImportHooks}
                  className="px-4 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold"
                >
                  {busy === 'bulk_hooks' ? 'Importing...' : 'Import Pasted Hooks'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Hooks List */}
      <div className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All Lang (${hooks.length})`],
                ['hi', `Hindi (${hooks.filter((h) => h.language === 'hi').length})`],
                ['en', `English (${hooks.filter((h) => h.language === 'en').length})`],
              ] as const
            ).map(([lId, lLbl]) => (
              <button
                key={lId}
                type="button"
                onClick={() => setHookLangFilter(lId)}
                className={`px-2.5 py-1 rounded-md border ${
                  hookLangFilter === lId
                    ? 'bg-[#EFE9DC] border-[#C6A45B] text-[#1C1915] font-medium'
                    : 'bg-[#FAF8F3] border-[#C6A45B]/30 text-[#6E6557]'
                }`}
              >
                {lLbl}
              </button>
            ))}
            <span className="text-[#C6A45B]">|</span>
            {(
              [
                ['all', 'All Formats'],
                ['hook', 'Opening Hooks'],
                ['reel_hook_3rashi', '3-Rashi Reels'],
              ] as const
            ).map(([cId, cLbl]) => (
              <button
                key={cId}
                type="button"
                onClick={() => setHookCatFilter(cId)}
                className={`px-2.5 py-1 rounded-md border ${
                  hookCatFilter === cId
                    ? 'bg-[#EFE9DC] border-[#C6A45B] text-[#1C1915] font-medium'
                    : 'bg-[#FAF8F3] border-[#C6A45B]/30 text-[#6E6557]'
                }`}
              >
                {cLbl}
              </button>
            ))}
          </div>
          <input
            value={hookSearch}
            onChange={(e) => setHookSearch(e.target.value)}
            placeholder="Search hooks..."
            className="px-3 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs text-[#1C1915] w-full sm:w-56"
          />
        </div>

        {filteredHooks.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#6E6557]">
            {hooks.length === 0
              ? 'This Brand has 0 hooks yet. Import a starter pack or add custom hooks above.'
              : 'No hooks match your current filter.'}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredHooks.map((h) => (
              <div
                key={h.id}
                className={`rounded-lg border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                  h.isActive ? 'bg-[#FAF8F3] border-[#C6A45B]/30' : 'bg-stone-50 border-stone-200 opacity-70'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-white border border-[#C6A45B]/35 font-semibold text-[#1C1915]">
                      {h.language.toUpperCase()}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#EFE9DC] text-[#9A7225] font-medium">
                      {h.category === 'reel_hook_3rashi' ? '3-Rashi Reel' : 'Opening Hook'}
                    </span>
                    <span className="text-[#6E6557] font-mono tabular-nums">
                      Cooldown {h.cooldownDays}d · {h.phraseKey}
                    </span>
                  </div>
                  {editingHookId === h.id ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        value={editingHookText}
                        onChange={(e) => setEditingHookText(e.target.value)}
                        className="px-2.5 py-1.5 rounded bg-white border border-[#C6A45B] text-xs w-full"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveHookText(h)}
                        className="p-1.5 text-emerald-700 bg-white rounded border border-emerald-600/30"
                        aria-label="Save hook text"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingHookId(null)}
                        className="p-1.5 text-[#6E6557] bg-white rounded border border-stone-300"
                        aria-label="Cancel hook edit"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-[#1C1915] leading-relaxed">{h.text}</p>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                    <button
                      type="button"
                      disabled={busy === `tog_h_${h.id}`}
                      onClick={() => handleToggleHookActive(h)}
                      className={`px-2 py-1 rounded border font-semibold ${
                        h.isActive
                          ? 'bg-[#EBF5F0] border-emerald-600/30 text-emerald-900'
                          : 'bg-white border-stone-300 text-stone-600'
                      }`}
                    >
                      {h.isActive ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHookId(h.id);
                        setEditingHookText(h.text);
                      }}
                      className="p-1 text-[#6E6557] hover:text-[#1C1915]"
                      aria-label={`Edit hook ${h.id}`}
                    >
                      <Edit2 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHook(h)}
                      className="p-1 text-red-700 hover:text-red-900"
                      aria-label={`Delete hook ${h.id}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
