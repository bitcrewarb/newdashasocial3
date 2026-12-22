import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Unlink,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import type { BrandAccountCard, ConnectionDiagnosticsResult } from '../../shared/brandWorkspaceTypes';

interface BrandAccountsTabProps {
  brandId: number;
  accounts: BrandAccountCard[];
  unassignedAccounts?: Array<{ id: number; platform: string; accountLabel: string; handle: string }>;
  isAdmin: boolean;
  onChanged: () => void;
}

const CREDENTIAL_FIELDS: Record<string, Array<{ key: string; label: string; secret?: boolean }>> = {
  youtube: [
    { key: 'clientId', label: 'OAuth Client ID' },
    { key: 'clientSecret', label: 'OAuth Client Secret', secret: true },
    { key: 'refreshToken', label: 'Refresh Token', secret: true },
  ],
  instagram: [
    { key: 'igUserId', label: 'IG Business Account ID' },
    { key: 'accessToken', label: 'Long-Lived Access Token', secret: true },
  ],
  facebook: [
    { key: 'pageId', label: 'Facebook Page ID' },
    { key: 'pageAccessToken', label: 'Page Access Token', secret: true },
  ],
  twitter: [
    { key: 'apiKey', label: 'API Key' },
    { key: 'apiSecret', label: 'API Secret', secret: true },
    { key: 'accessToken', label: 'Access Token', secret: true },
    { key: 'accessTokenSecret', label: 'Access Token Secret', secret: true },
  ],
};

export const BrandAccountsTab: React.FC<BrandAccountsTabProps> = ({
  brandId,
  accounts,
  unassignedAccounts = [],
  isAdmin,
  onChanged,
}) => {
  const [testingId, setTestingId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [localDiagnostics, setLocalDiagnostics] = useState<Record<number, ConnectionDiagnosticsResult>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BrandAccountCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add/Edit form state
  const [platform, setPlatform] = useState<'youtube' | 'instagram' | 'facebook' | 'twitter'>('youtube');
  const [accountLabel, setAccountLabel] = useState('');
  const [handle, setHandle] = useState('');
  const [languageScope, setLanguageScope] = useState<'hi' | 'en' | 'common'>('hi');
  const [allowedFormats, setAllowedFormats] = useState<Array<'video' | 'carousel' | 'image'>>(['video', 'carousel', 'image']);
  const [contentTypes, setContentTypes] = useState<string[]>(['panchang', 'rashifal', 'numerology', 'knowledge']);
  const [dailyCap, setDailyCap] = useState(4);
  const [minIntervalMinutes, setMinIntervalMinutes] = useState(60);
  const [windowStartIst, setWindowStartIst] = useState('06:00');
  const [windowEndIst, setWindowEndIst] = useState('21:30');
  const [isEnabled, setIsEnabled] = useState(true);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingAccount(null);
    setPlatform('youtube');
    setAccountLabel('');
    setHandle('');
    setLanguageScope('hi');
    setAllowedFormats(['video', 'carousel', 'image']);
    setContentTypes(['panchang', 'rashifal', 'numerology', 'knowledge']);
    setDailyCap(4);
    setMinIntervalMinutes(60);
    setWindowStartIst('06:00');
    setWindowEndIst('21:30');
    setIsEnabled(true);
    setCredentials({});
  };

  const openEdit = (acc: BrandAccountCard) => {
    setEditingAccount(acc);
    setShowAdd(true);
    setPlatform(acc.platform);
    setAccountLabel(acc.accountLabel);
    setHandle(acc.handle || '');
    setLanguageScope(acc.languageScope);
    setAllowedFormats([...acc.allowedFormats]);
    setContentTypes([...acc.contentTypes]);
    setDailyCap(acc.dailyCap);
    setMinIntervalMinutes(acc.minIntervalMinutes);
    setWindowStartIst(acc.windowStartIst);
    setWindowEndIst(acc.windowEndIst);
    setIsEnabled(acc.isEnabled);
    setCredentials({});
  };

  const toggleFormat = (fmt: 'video' | 'carousel' | 'image') => {
    setAllowedFormats((prev) =>
      prev.includes(fmt) ? (prev.length > 1 ? prev.filter((x) => x !== fmt) : prev) : [...prev, fmt]
    );
  };

  const toggleTopic = (topic: string) => {
    setContentTypes((prev) =>
      prev.includes(topic) ? (prev.length > 1 ? prev.filter((x) => x !== topic) : prev) : [...prev, topic]
    );
  };

  const handleSave = async () => {
    if (!accountLabel.trim()) {
      setError('Account label is required.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const nonEmptyCreds: Record<string, string> = {};
      for (const [k, v] of Object.entries(credentials)) {
        if (v.trim()) nonEmptyCreds[k] = v.trim();
      }
      const body = {
        brandGroupId: brandId,
        platform,
        accountLabel: accountLabel.trim(),
        handle: handle.trim() || undefined,
        languageScope,
        allowedFormats,
        contentTypes,
        dailyCap,
        minIntervalMinutes,
        windowStartIst,
        windowEndIst,
        isEnabled,
        credentials: Object.keys(nonEmptyCreds).length > 0 ? nonEmptyCreds : undefined,
      };
      if (editingAccount) {
        await apiFetch(`/social/profiles/${editingAccount.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        setNotice(`Updated ${accountLabel.trim()}.`);
      } else {
        await apiFetch('/social/profiles', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        setNotice(`Added ${accountLabel.trim()} to this brand.`);
      }
      setShowAdd(false);
      resetForm();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save account.');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (accId: number) => {
    setTestingId(accId);
    setError(null);
    try {
      const diag = await apiFetch<ConnectionDiagnosticsResult>(`/social/profiles/${accId}/test`, {
        method: 'POST',
      });
      setLocalDiagnostics((prev) => ({ ...prev, [accId]: diag }));
      setExpandedId(accId);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection test failed.');
    } finally {
      setTestingId(null);
    }
  };

  const handleResetHealth = async (accId: number) => {
    setBusyId(accId);
    setError(null);
    try {
      await apiFetch(`/social/profiles/${accId}/reset-health`, { method: 'POST' });
      setNotice('Health pause cleared.');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset health.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearPolicyLock = async (accId: number) => {
    setBusyId(accId);
    setError(null);
    try {
      await apiFetch(`/social/profiles/${accId}/clear-policy-lock`, { method: 'POST' });
      setNotice('Policy lock cleared.');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear policy lock.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (acc: BrandAccountCard) => {
    if (!window.confirm(`Remove "${acc.accountLabel}" from this brand? Any scheduled posts for this account will be cancelled.`)) {
      return;
    }
    setBusyId(acc.id);
    setError(null);
    try {
      await apiFetch(`/social/profiles/${acc.id}`, { method: 'DELETE' });
      setNotice(`Removed ${acc.accountLabel}.`);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLinkExisting = async (accId: number) => {
    setBusyId(accId);
    setError(null);
    try {
      const profilesRes = await apiFetch<{ profiles: Array<Record<string, unknown>> }>('/social/profiles');
      const target = profilesRes.profiles.find((p) => Number(p.id) === accId);
      if (!target) throw new Error('Account not found.');
      await apiFetch(`/social/profiles/${accId}`, {
        method: 'PUT',
        body: JSON.stringify({
          platform: target.platform,
          accountLabel: target.accountLabel,
          handle: target.handle || undefined,
          languageScope: target.languageScope || 'hi',
          contentTypes: target.contentTypes || ['panchang', 'rashifal', 'numerology', 'knowledge'],
          allowedFormats: target.allowedFormats || ['video', 'carousel', 'image'],
          dailyCap: Number(target.dailyCap) || 4,
          minIntervalMinutes: Number(target.minIntervalMinutes) || 60,
          windowStartIst: target.windowStartIst || '06:00',
          windowEndIst: target.windowEndIst || '21:30',
          isEnabled: Boolean(target.isEnabled ?? true),
          brandGroupId: brandId,
        }),
      });
      setNotice('Linked existing account to this brand.');
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link account.');
    } finally {
      setBusyId(null);
    }
  };

  const fields = CREDENTIAL_FIELDS[platform] || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1C1915]">Social Accounts</h3>
          <p className="text-xs text-[#4A4236]">
            Each account belongs strictly to this brand and declares exactly which formats (video, carousel, image) it publishes.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowAdd((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9A7225] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#825F1C]"
          >
            <Plus className="h-4 w-4" />
            Add Social Account
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-lg border border-[#157A4B]/30 bg-[#157A4B]/10 px-3 py-2 text-xs text-[#157A4B]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Add / Edit Form */}
      {showAdd && isAdmin && (
        <div className="space-y-4 rounded-xl border border-[#9A7225]/40 bg-[#F8F5EE] p-5">
          <div className="flex items-center justify-between">
            <h4 className="font-serif text-base font-bold text-[#1C1915]">
              {editingAccount ? `Edit ${editingAccount.accountLabel}` : 'Connect New Social Account'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                resetForm();
              }}
              className="text-xs font-medium text-[#4A4236] hover:text-[#1C1915]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">Platform</label>
              <select
                value={platform}
                onChange={(e) => {
                  setPlatform(e.target.value as 'youtube' | 'instagram' | 'facebook' | 'twitter');
                  setCredentials({});
                }}
                disabled={Boolean(editingAccount)}
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-xs disabled:opacity-60"
              >
                <option value="youtube">YouTube</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="twitter">X / Twitter</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">Account Label *</label>
              <input
                type="text"
                value={accountLabel}
                onChange={(e) => setAccountLabel(e.target.value)}
                placeholder="e.g. YouTube Main Hindi"
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">Handle</label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@dashamarg"
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">
                Allowed Formats (what this account posts)
              </span>
              <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
                {(['video', 'carousel', 'image'] as const).map((fmt) => (
                  <label key={fmt} className="flex items-center gap-1.5 capitalize">
                    <input
                      type="checkbox"
                      checked={allowedFormats.includes(fmt)}
                      onChange={() => toggleFormat(fmt)}
                      className="h-4 w-4 accent-[#9A7225]"
                    />
                    {fmt}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">
                Language Scope
              </span>
              <select
                value={languageScope}
                onChange={(e) => setLanguageScope(e.target.value as 'hi' | 'en' | 'common')}
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-2 text-xs"
              >
                <option value="hi">Hindi</option>
                <option value="en">English</option>
                <option value="common">Common / Both</option>
              </select>
            </div>
          </div>

          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#4A4236]">
              Topics Assigned
            </span>
            <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
              {['panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry'].map((t) => (
                <label key={t} className="flex items-center gap-1.5 capitalize">
                  <input
                    type="checkbox"
                    checked={contentTypes.includes(t)}
                    onChange={() => toggleTopic(t)}
                    className="h-3.5 w-3.5 accent-[#9A7225]"
                  />
                  {t.replace(/_/g, ' ')}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-[#4A4236]">Daily Cap</label>
              <input
                type="number"
                min={1}
                max={25}
                value={dailyCap}
                onChange={(e) => setDailyCap(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-2.5 py-1.5 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4A4236]">Min Gap (min)</label>
              <input
                type="number"
                min={15}
                max={720}
                value={minIntervalMinutes}
                onChange={(e) => setMinIntervalMinutes(Number(e.target.value) || 60)}
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-2.5 py-1.5 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4A4236]">Window Start</label>
              <input
                type="time"
                value={windowStartIst}
                onChange={(e) => setWindowStartIst(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-2.5 py-1.5 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4A4236]">Window End</label>
              <input
                type="time"
                value={windowEndIst}
                onChange={(e) => setWindowEndIst(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-2.5 py-1.5 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-[#C6A45B]/20 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1915]">
              <KeyRound className="h-3.5 w-3.5 text-[#9A7225]" />
              <span>API Credentials {editingAccount ? '(leave blank to keep existing encrypted tokens)' : '(encrypted with AES-256-GCM)'}</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {fields.map((f) => (
                <div key={f.key}>
                  <label className="block text-[11px] font-medium text-[#4A4236]">{f.label}</label>
                  <input
                    type={f.secret ? 'password' : 'text'}
                    value={credentials[f.key] || ''}
                    onChange={(e) => setCredentials((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={editingAccount?.configured ? '••••••••' : `Enter ${f.label}`}
                    className="mt-1 w-full rounded-lg border border-[#C6A45B]/40 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-xs font-medium text-[#1C1915]">
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#9A7225]"
              />
              Account enabled for scheduling
            </label>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1915] px-4 py-2 text-xs font-semibold text-[#F8F5EE] hover:bg-[#312B23] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingAccount ? 'Save Changes' : 'Save Account'}
            </button>
          </div>
        </div>
      )}

      {/* Unassigned accounts quick link */}
      {isAdmin && unassignedAccounts.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
          <div className="font-semibold text-amber-900">Unassigned legacy accounts available to link:</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {unassignedAccounts.map((u) => (
              <button
                key={u.id}
                type="button"
                disabled={busyId === u.id}
                onClick={() => handleLinkExisting(u.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                <Unlink className="h-3.5 w-3.5" />
                Link {u.accountLabel} ({u.platform})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Account Cards */}
      {accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#F8F5EE] px-6 py-12 text-center text-sm text-[#4A4236]">
          No social accounts connected to this brand yet. Click <strong>Add Social Account</strong> to connect YouTube, Instagram, Facebook, or X.
        </div>
      ) : (
        <div className="space-y-3">
          {accounts.map((acc) => {
            const diag = localDiagnostics[acc.id] || acc.lastDiagnostics;
            const status = diag?.status || (acc.isPausedByHealth || acc.policyPaused ? 'error' : acc.configured ? 'connected' : 'unconfigured');
            const expanded = expandedId === acc.id;

            const StatusIcon = status === 'connected' ? CheckCircle2 : status === 'warning' ? AlertTriangle : XCircle;
            const statusColor =
              status === 'connected'
                ? 'text-[#157A4B]'
                : status === 'warning'
                  ? 'text-amber-700'
                  : status === 'error'
                    ? 'text-red-700'
                    : 'text-[#4A4236]';

            return (
              <div key={acc.id} className="rounded-xl border border-[#C6A45B]/30 bg-[#F8F5EE] p-4">
                <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-bold text-[#1C1915]">{acc.accountLabel}</span>
                      <span className="text-xs text-[#4A4236]">
                        {acc.platform.toUpperCase()}
                        {acc.handle ? ` · ${acc.handle}` : ''}
                        {' · '}
                        {acc.languageScope.toUpperCase()}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                      <StatusIcon className={`h-3.5 w-3.5 ${statusColor}`} />
                      <span className={statusColor}>{status.toUpperCase()}</span>
                      <span className="font-normal text-[#4A4236]">
                        · Publishes: <strong className="text-[#1C1915]">{acc.allowedFormats.join(', ')}</strong>
                        {' · '}Daily cap: <span className="tabular-nums">{acc.postsLast24h}/{acc.effectiveDailyCap}</span>
                        {' · '}Window: <span className="tabular-nums">{acc.windowStartIst}–{acc.windowEndIst}</span> IST
                        {' · '}Queued: <span className="tabular-nums">{acc.queuedCount}</span>
                      </span>
                    </div>

                    <div className="text-[11px] text-[#4A4236]">
                      Topics: {acc.contentTypes.map((t) => t.replace(/_/g, ' ')).join(' · ')}
                      {acc.maskedHint ? ` · Key: ${acc.maskedHint}` : ''}
                    </div>

                    {acc.policyPaused && (
                      <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-red-800">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Policy lock active — publishing paused until reviewed.
                      </div>
                    )}
                    {acc.lastError && (
                      <div className="mt-1 text-xs text-red-800">Last error: {acc.lastError}</div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTest(acc.id)}
                          disabled={testingId === acc.id}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6A45B]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
                        >
                          {testingId === acc.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5 text-[#9A7225]" />
                          )}
                          Test Connection
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(acc)}
                          className="whitespace-nowrap rounded-lg border border-[#C6A45B]/40 bg-white px-3 py-1.5 text-xs font-medium text-[#1C1915] hover:bg-[#EFE9DC]"
                        >
                          Edit
                        </button>
                        {acc.isPausedByHealth && (
                          <button
                            type="button"
                            onClick={() => handleResetHealth(acc.id)}
                            disabled={busyId === acc.id}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-400 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Reset Health
                          </button>
                        )}
                        {acc.policyPaused && (
                          <button
                            type="button"
                            onClick={() => handleClearPolicyLock(acc.id)}
                            disabled={busyId === acc.id}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100"
                          >
                            <ShieldAlert className="h-3.5 w-3.5" /> Clear Lock
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(acc)}
                          disabled={busyId === acc.id}
                          className="rounded-lg border border-red-200 bg-white p-1.5 text-red-700 hover:bg-red-50"
                          aria-label={`Remove ${acc.accountLabel}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    {diag && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : acc.id)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-[#4A4236] hover:bg-[#1C1915]/5"
                      >
                        Diagnostics {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Expandable Diagnostics */}
                {expanded && diag && (
                  <div className="mt-3 space-y-2 rounded-lg border border-[#C6A45B]/25 bg-white p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[#4A4236]">
                      <span className="font-semibold text-[#1C1915]">{diag.details}</span>
                      <span className="text-[11px] tabular-nums">
                        Checked: {new Date(diag.checkedAt).toLocaleString()}
                      </span>
                    </div>
                    {diag.warnings && diag.warnings.length > 0 && (
                      <div className="space-y-1 rounded border border-amber-200 bg-amber-50 p-2 text-amber-900">
                        {diag.warnings.map((w, i) => (
                          <div key={i} className="flex items-start gap-1.5">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {diag.checks && diag.checks.length > 0 && (
                      <div className="divide-y divide-[#C6A45B]/15 pt-1">
                        {diag.checks.map((c, i) => (
                          <div key={i} className="flex items-start justify-between gap-3 py-1.5">
                            <span className="font-medium text-[#1C1915]">{c.name}</span>
                            <span
                              className={
                                c.status === 'ok'
                                  ? 'text-[#157A4B]'
                                  : c.status === 'warn'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }
                            >
                              {c.message}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
