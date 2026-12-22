import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch, buildMediaUrl } from '../services/api';
import { FrameStyleId, FrameStyleMeta } from '../types/studio';

type DatabaseBackendMode = 'postgres';

interface DatabaseBackendPreference {
  mode: DatabaseBackendMode;
  updatedAt: string | null;
  updatedBy: string | null;
  source: 'setting' | 'default';
}

interface EffectiveDatabaseStatus {
  selectedMode: DatabaseBackendMode;
  activeAppDb: DatabaseBackendMode;
  activeAppDbLabel: string;
  activeQueueDb: DatabaseBackendMode;
  activeQueueDbLabel: string;
  summaryLabel: string;
  fallbackActive: boolean;
  fallbackReason: string | null;
}

interface PostgresProbeResult {
  configured: boolean;
  ok: boolean;
  latencyMs: number | null;
  targetHost: string | null;
  databaseName: string | null;
  sslEnabled: boolean;
  serverVersion: string | null;
  tableCount: number | null;
  expectedTableCount: number;
  missingTables: string[];
  idempotencyUniqueIndexPresent: boolean | null;
  schemaReady: boolean;
  message: string;
}

interface DiagnosticsReport {
  checkedAtUtc: string;
  liveCheckPerformed: boolean;
  databaseBackend: {
    preference: DatabaseBackendPreference;
    effective: EffectiveDatabaseStatus;
  };
  databases: {
    postgres: PostgresProbeResult;
  };
  tokens: Array<{
    scope: 'tts' | 'social_account' | 'social_profile';
    id: string;
    platform: string;
    label: string;
    configured: boolean;
    enabled: boolean;
    liveChecked: boolean;
    valid: boolean | null;
    statusText: string;
    lastVerifiedAt: string | null;
    tokenExpiresAt: string | null;
    pausedReason: string | null;
  }>;
  secrets: Array<{
    key: string;
    label: string;
    configured: boolean;
    requiredForProduction: boolean;
    note: string;
  }>;
}

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';

  const { data: settingsData } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiFetch<{ settings: Record<string, Record<string, unknown>> }>('/settings'),
  });

  const { data: usersData } = useQuery({
    queryKey: ['users'],
    enabled: isAdmin,
    queryFn: () =>
      apiFetch<{
        users: Array<{ id: number; email: string; full_name: string; role: string; is_active: number; last_login: string | null }>;
      }>('/users'),
  });

  const { data: backupsData } = useQuery({
    queryKey: ['system-backups'],
    enabled: isAdmin,
    queryFn: () =>
      apiFetch<{
        backups: Array<{ fileName: string; sizeBytes: number; modifiedAtUtc: string }>;
      }>('/system/backups'),
  });

  const { data: logsData } = useQuery({
    queryKey: ['audit-logs'],
    enabled: isAdmin,
    queryFn: () =>
      apiFetch<{
        logs: Array<{ id: number; user_email: string | null; action: string; resource_type: string; resource_id: string | null; created_at: string }>;
      }>('/audit-logs'),
  });

  const {
    data: diagnosticsData,
    isLoading: diagnosticsLoading,
    error: diagnosticsQueryError,
  } = useQuery({
    queryKey: ['system-diagnostics'],
    enabled: isAdmin,
    staleTime: 60_000,
    queryFn: () => apiFetch<DiagnosticsReport>('/system/diagnostics'),
  });

  const [liveChecking, setLiveChecking] = useState(false);
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);
  const [pendingDbMode, setPendingDbMode] = useState<DatabaseBackendMode | null>(null);
  const [switchingDb, setSwitchingDb] = useState(false);
  const [testingPg, setTestingPg] = useState(false);
  const [dbActionFeedback, setDbActionFeedback] = useState<{ kind: 'ok' | 'error'; message: string } | null>(null);

  const [nodeMode, setNodeMode] = useState<'true' | 'mean'>('true');
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [autoApprove, setAutoApprove] = useState(true);
  const [autoGenerateVideos, setAutoGenerateVideos] = useState(true);
  const [autoScheduleSocial, setAutoScheduleSocial] = useState(false);
  const [scheduleTime, setScheduleTime] = useState('05:30');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [cooldownDays, setCooldownDays] = useState(14);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'editor' | 'admin'>('editor');
  const [resetUserId, setResetUserId] = useState<number | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: templatesData } = useQuery({
    queryKey: ['video-templates'],
    queryFn: () => apiFetch<{ frameStyles: FrameStyleMeta[] }>('/videos/templates'),
  });

  const { data: brandingData } = useQuery({
    queryKey: ['branding'],
    queryFn: () =>
      apiFetch<{
        config: {
          logoAssetId: number | null;
          watermarkEnabled: boolean;
          watermarkPosition: 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right' | 'center_subtle';
          watermarkOpacity: number;
          watermarkScale: 'small' | 'medium' | 'large';
          frameStyle?: FrameStyleId;
        };
        logos: Array<{ id: number; title: string; created_at: string }>;
      }>('/branding'),
  });

  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [watermarkPosition, setWatermarkPosition] = useState<'top_left' | 'top_right' | 'bottom_left' | 'bottom_right' | 'center_subtle'>('top_right');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.85);
  const [watermarkScale, setWatermarkScale] = useState<'small' | 'medium' | 'large'>('medium');
  const [logoAssetId, setLogoAssetId] = useState<number | null>(null);
  const [defaultFrameStyle, setDefaultFrameStyle] = useState<FrameStyleId>('temple_toran');
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    if (brandingData?.config) {
      setWatermarkEnabled(brandingData.config.watermarkEnabled);
      setWatermarkPosition(brandingData.config.watermarkPosition);
      setWatermarkOpacity(brandingData.config.watermarkOpacity);
      setWatermarkScale(brandingData.config.watermarkScale);
      setLogoAssetId(brandingData.config.logoAssetId);
      if (brandingData.config.frameStyle) setDefaultFrameStyle(brandingData.config.frameStyle);
    }
  }, [brandingData]);

  useEffect(() => {
    if (settingsData?.settings) {
      const astro = settingsData.settings.astronomy || {};
      const auto = settingsData.settings.automation || {};
      const uniq = settingsData.settings.uniqueness || {};
      if (astro.nodeMode === 'mean' || astro.nodeMode === 'true') setNodeMode(astro.nodeMode);
      if (typeof auto.enabled === 'boolean') setAutoEnabled(auto.enabled);
      if (typeof auto.autoApprove === 'boolean') setAutoApprove(auto.autoApprove);
      if (typeof auto.autoGenerateVideos === 'boolean') setAutoGenerateVideos(auto.autoGenerateVideos);
      if (typeof auto.autoScheduleSocial === 'boolean') setAutoScheduleSocial(auto.autoScheduleSocial);
      if (typeof auto.scheduleTimeLocal === 'string') setScheduleTime(auto.scheduleTimeLocal);
      if (typeof auto.timezone === 'string') setTimezone(auto.timezone);
      if (typeof uniq.defaultCooldownDays === 'number') setCooldownDays(uniq.defaultCooldownDays);
    }
  }, [settingsData]);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.append('logo', file);
      form.append('activateAsDefault', 'true');
      const res = await apiFetch<{ logo: { id: number; title: string; width: number; height: number } }>('/branding/logo', {
        method: 'POST',
        body: form,
      });
      setLogoAssetId(res.logo.id);
      setWatermarkEnabled(true);
      setFeedback(`Uploaded brand logo "${res.logo.title}" (${res.logo.width}×${res.logo.height}px) and activated as default watermark.`);
      queryClient.invalidateQueries({ queryKey: ['branding'] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSaveWatermarkDefaults = async () => {
    setFeedback(null);
    await apiFetch('/branding/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        watermarkEnabled,
        watermarkPosition,
        watermarkOpacity,
        watermarkScale,
        logoAssetId,
        frameStyle: defaultFrameStyle,
      }),
    });
    setFeedback('Saved default brand logo, frame design & video watermark settings.');
    queryClient.invalidateQueries({ queryKey: ['branding'] });
  };

  const handleDeleteLogo = async (id: number) => {
    setFeedback(null);
    await apiFetch(`/branding/logo/${id}`, { method: 'DELETE' });
    setFeedback(`Removed brand logo #${id}.`);
    queryClient.invalidateQueries({ queryKey: ['branding'] });
  };

  const handleSaveSettings = async () => {
    setFeedback(null);
    await apiFetch('/settings/astronomy', {
      method: 'PATCH',
      body: JSON.stringify({ ...(settingsData?.settings?.astronomy || {}), nodeMode, timezone }),
    });
    await apiFetch('/settings/automation', {
      method: 'PATCH',
      body: JSON.stringify({
        ...(settingsData?.settings?.automation || {}),
        enabled: autoEnabled,
        autoApprove,
        autoGenerateVideos,
        autoScheduleSocial,
        scheduleTimeLocal: scheduleTime,
        timezone,
      }),
    });
    await apiFetch('/settings/uniqueness', {
      method: 'PATCH',
      body: JSON.stringify({
        ...(settingsData?.settings?.uniqueness || {}),
        defaultCooldownDays: cooldownDays,
      }),
    });
    setFeedback('Saved astronomy, uniqueness cooldown, and daily automation settings.');
    queryClient.invalidateQueries({ queryKey: ['settings'] });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({ email: newEmail, fullName: newName, password: newPassword, role: newRole }),
      });
      setNewEmail('');
      setNewName('');
      setNewPassword('');
      setFeedback('Created studio user account.');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  const handleRevokeSessions = async (id: number) => {
    await apiFetch(`/users/${id}/revoke-sessions`, { method: 'POST' });
    setFeedback(`Revoked all active refresh sessions for user #${id}.`);
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUserId) return;
    await apiFetch(`/users/${resetUserId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword: resetPasswordVal }),
    });
    setResetUserId(null);
    setResetPasswordVal('');
    setFeedback(`Updated password and revoked active sessions for user #${resetUserId}.`);
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const handleCreateBackup = async () => {
    const res = await apiFetch<{ fileName: string; integrityCheck: string; sizeBytes: number }>('/system/backup', {
      method: 'POST',
    });
    setFeedback(`Verified PostgreSQL snapshot backup created: ${res.fileName} (${Math.round(res.sizeBytes / 1024)} KB, integrity=${res.integrityCheck})`);
    queryClient.invalidateQueries({ queryKey: ['system-backups'] });
    queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const handleRunLiveDiagnostics = async () => {
    setLiveChecking(true);
    setDiagnosticsError(null);
    try {
      const fresh = await apiFetch<DiagnosticsReport>('/system/diagnostics?live=1');
      queryClient.setQueryData(['system-diagnostics'], fresh);
    } catch (err) {
      setDiagnosticsError(err instanceof Error ? err.message : 'Live diagnostics check failed.');
    } finally {
      setLiveChecking(false);
    }
  };

  const handleTestPostgres = async () => {
    setTestingPg(true);
    setDbActionFeedback(null);
    try {
      const res = await apiFetch<{ postgres: PostgresProbeResult }>('/system/database/test-postgres', {
        method: 'POST',
      });
      const pg = res.postgres;
      queryClient.setQueryData<DiagnosticsReport>(['system-diagnostics'], (prev) =>
        prev ? { ...prev, databases: { ...prev.databases, postgres: pg } } : prev
      );
      if (!pg.configured) {
        setDbActionFeedback({ kind: 'error', message: pg.message });
      } else if (!pg.ok) {
        setDbActionFeedback({ kind: 'error', message: `PostgreSQL connection failed: ${pg.message}` });
      } else if (!pg.schemaReady) {
        setDbActionFeedback({ kind: 'error', message: pg.message });
      } else {
        setDbActionFeedback({
          kind: 'ok',
          message: `PostgreSQL verified (${pg.latencyMs ?? 0}ms, ${pg.serverVersion || 'PostgreSQL'}, ${pg.tableCount ?? 0}/${pg.expectedTableCount} tables, UNIQUE index ready).`,
        });
      }
    } catch (err) {
      setDbActionFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Failed to test PostgreSQL connection.',
      });
    } finally {
      setTestingPg(false);
    }
  };

  const handleConfirmSwitchDatabase = async (mode: DatabaseBackendMode) => {
    setSwitchingDb(true);
    setDbActionFeedback(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        preference: DatabaseBackendPreference;
        effective: EffectiveDatabaseStatus;
        postgres: PostgresProbeResult;
      }>('/system/database', {
        method: 'PUT',
        body: JSON.stringify({ mode }),
      });
      setPendingDbMode(null);
      setDbActionFeedback({
        kind: 'ok',
        message: 'Active database verified on PostgreSQL for all 30 app tables and worker queues.',
      });
      queryClient.setQueryData<DiagnosticsReport>(['system-diagnostics'], (prev) =>
        prev
          ? {
              ...prev,
              checkedAtUtc: new Date().toISOString(),
              databaseBackend: { preference: res.preference, effective: res.effective },
              databases: { ...prev.databases, postgres: res.postgres },
            }
          : prev
      );
      queryClient.invalidateQueries({ queryKey: ['system-diagnostics'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      queryClient.invalidateQueries({ queryKey: ['console-infra'] });
    } catch (err) {
      setPendingDbMode(null);
      setDbActionFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Database switch rejected.',
      });
      queryClient.invalidateQueries({ queryKey: ['system-diagnostics'] });
    } finally {
      setSwitchingDb(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Studio Settings, Access Control & Backups</h1>
        <p className="text-xs text-[#6E6557] mt-1">
          Configure Lahiri lunar node mode, uniqueness cooldowns, automation schedule, role-based user accounts, and database backups.
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-[#EBF5F0] border border-[#C6A45B]/35 text-xs text-[#1C1915]">{feedback}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#1C1915]">Astronomy, Uniqueness & Daily Automation</h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[#4A4236] mb-1">Ayanamsa System</label>
              <input
                type="text"
                disabled
                value="Lahiri (Chitrapaksha Sidereal)"
                className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#6E6557]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#4A4236] mb-1">Rahu / Ketu Lunar Node Mode</label>
                <select
                  value={nodeMode}
                  disabled={!isAdmin}
                  onChange={(e) => setNodeMode(e.target.value as 'true' | 'mean')}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                >
                  <option value="true">True Node (Osculating)</option>
                  <option value="mean">Mean Node</option>
                </select>
              </div>
              <div>
                <label className="block text-[#4A4236] mb-1">Phrase Cooldown Window (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  disabled={!isAdmin}
                  value={cooldownDays}
                  onChange={(e) => setCooldownDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 font-mono text-[#1C1915]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#4A4236] mb-1">Daily Schedule Time</label>
                <input
                  type="time"
                  disabled={!isAdmin}
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 font-mono text-[#1C1915]"
                />
              </div>
              <div>
                <label className="block text-[#4A4236] mb-1">Schedule Timezone</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 font-mono text-[#1C1915]"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={autoEnabled}
                  onChange={(e) => setAutoEnabled(e.target.checked)}
                  className="accent-[#D99B32]"
                />
                <span className="text-[#1C1915]">Enable Automated Daily Generation Scheduler</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={autoGenerateVideos}
                  onChange={(e) => setAutoGenerateVideos(e.target.checked)}
                  className="accent-[#D99B32]"
                />
                <span className="text-[#1C1915]">Auto-Render Daily Panchang & Top Rashifal Videos</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={autoScheduleSocial}
                  onChange={(e) => setAutoScheduleSocial(e.target.checked)}
                  className="accent-[#D99B32]"
                />
                <span className="text-[#1C1915]">Auto-Schedule Videos to Enabled Social Channels</span>
              </label>
            </div>
          </div>

          {isAdmin ? (
            <button
              type="button"
              onClick={handleSaveSettings}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D99B32] text-[#1C1915] font-semibold text-xs"
            >
              <Save className="h-4 w-4" />
              <span>Save Configuration</span>
            </button>
          ) : (
            <div className="text-xs text-[#6E6557]">Editor role is read-only for global system settings.</div>
          )}
        </div>

        {/* Team Account Management (Admin Only) */}
        <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#1C1915]">Studio Accounts & Session Control (Admin Only)</h2>
          {!isAdmin ? (
            <div className="text-xs text-[#6E6557]">Administrator privileges are required to manage user accounts.</div>
          ) : (
            <>
              <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Password (min 8 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                />
                <div className="flex gap-2">
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as 'editor' | 'admin')}
                    className="flex-1 px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-[#1C1915]"
                  >
                    <option value="editor">Editor</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#1C1915] whitespace-nowrap"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#9A7225]" />
                    <span>Add</span>
                  </button>
                </div>
              </form>

              {resetUserId !== null && (
                <form onSubmit={handleResetPassword} className="p-3 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 flex gap-2 text-xs">
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder={`New password for user #${resetUserId}`}
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded bg-white border border-[#C6A45B]/35 text-[#1C1915]"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded bg-[#D99B32] text-[#1C1915] font-semibold">
                    Confirm Reset
                  </button>
                  <button type="button" onClick={() => setResetUserId(null)} className="px-2 text-[#6E6557]">
                    Cancel
                  </button>
                </form>
              )}

              <div className="divide-y divide-[#C6A45B]/20 text-xs pt-2">
                {(usersData?.users || []).map((u) => (
                  <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-[#1C1915]">
                        {u.full_name} · <span className="text-[#9A7225]">{u.role}</span> · {u.is_active ? 'Active' : 'Inactive'}
                      </div>
                      <div className="text-[#6E6557]">{u.email}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setResetUserId(u.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EFE9DC] text-[#4A4236] hover:text-[#1C1915]"
                      >
                        <KeyRound className="h-3 w-3" />
                        <span>Reset PW</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRevokeSessions(u.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EFE9DC] text-amber-800 hover:text-amber-900"
                      >
                        <LogOut className="h-3 w-3" />
                        <span>Revoke</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Brand Logo & Default Video Watermark Settings */}
      <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#9A7225]" />
            <h2 className="text-sm font-semibold text-[#1C1915]">Brand Logo & Default Video Watermark</h2>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFE9DC] hover:bg-[#E4DAC4] border border-[#C6A45B]/35 text-xs text-[#1C1915] cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-[#9A7225]" />
            <span>{uploadingLogo ? 'Uploading Logo...' : 'Upload Custom Logo (PNG/JPG/WebP)'}</span>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              onChange={handleUploadLogo}
              disabled={uploadingLogo}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-xs">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35">
            <img
              src={
                logoAssetId
                  ? buildMediaUrl(`/media/${logoAssetId}/stream`)
                  : '/src/assets/images/dashamarg_emblem_1797568319198.jpg'
              }
              alt="Default Video Watermark"
              className="h-14 w-14 rounded-lg object-contain bg-white border border-[#C6A45B]/45 p-1 shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0 space-y-1">
              <div className="font-medium text-[#1C1915] truncate">
                {logoAssetId ? `Custom Logo #${logoAssetId}` : 'Dashamarg Default Emblem'}
              </div>
              <div className="text-[11px] text-[#6E6557]">
                Applied automatically to new single renders and daily video batches.
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[#1C1915] cursor-pointer">
              <input
                type="checkbox"
                checked={watermarkEnabled}
                onChange={(e) => setWatermarkEnabled(e.target.checked)}
                className="accent-[#D99B32]"
              />
              <span>Enable Watermark on Videos</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={watermarkPosition}
                onChange={(e) =>
                  setWatermarkPosition(
                    e.target.value as 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right' | 'center_subtle'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs text-[#1C1915]"
              >
                <option value="top_right">Top Right</option>
                <option value="top_left">Top Left</option>
                <option value="bottom_right">Bottom Right</option>
                <option value="bottom_left">Bottom Left</option>
                <option value="center_subtle">Center Subtle</option>
              </select>
              <select
                value={watermarkScale}
                onChange={(e) => setWatermarkScale(e.target.value as 'small' | 'medium' | 'large')}
                className="px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs text-[#1C1915]"
              >
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6E6557] mb-1">Default Astrological Frame Design</label>
              <select
                value={defaultFrameStyle}
                onChange={(e) => setDefaultFrameStyle(e.target.value as FrameStyleId)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 text-xs text-[#1C1915]"
              >
                {(templatesData?.frameStyles || [
                  { id: 'temple_toran', name: 'Temple Toran Gold' },
                  { id: 'nakshatra_chakra', name: 'Nakshatra Chakra Dial' },
                  { id: 'sacred_yantra', name: 'Sacred Sri Yantra' },
                  { id: 'surya_chandra', name: 'Surya-Chandra Eclipse' },
                  { id: 'navagraha_stars', name: 'Navagraha Constellation' },
                  { id: 'editorial_luxe', name: 'Royal Editorial Minimal' },
                ]).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-[#4A4236]">
              <span>Watermark Opacity</span>
              <span className="font-mono tabular-nums text-[#1C1915]">{Math.round(watermarkOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={watermarkOpacity}
              onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
              className="w-full accent-[#D99B32]"
            />
            <button
              type="button"
              onClick={handleSaveWatermarkDefaults}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#D99B32] text-[#1C1915] font-semibold text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Brand Defaults</span>
            </button>
          </div>
        </div>

        {(brandingData?.logos || []).length > 0 && (
          <div className="border-t border-[#C6A45B]/35 pt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLogoAssetId(null)}
              className={`px-3 py-1.5 rounded-lg text-xs border ${
                logoAssetId === null
                  ? 'bg-[#EFE9DC] border-[#C6A45B] text-[#1C1915]'
                  : 'bg-[#F4EFE4] border-[#C6A45B]/45 text-[#6E6557]'
              }`}
            >
              Use Default Emblem
            </button>
            {(brandingData?.logos || []).map((logo) => (
              <div
                key={logo.id}
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs ${
                  logoAssetId === logo.id
                    ? 'bg-[#EFE9DC] border-[#C6A45B] text-[#1C1915]'
                    : 'bg-[#F4EFE4] border-[#C6A45B]/45 text-[#4A4236]'
                }`}
              >
                <button type="button" onClick={() => setLogoAssetId(logo.id)} className="flex items-center gap-2">
                  <img
                    src={buildMediaUrl(`/media/${logo.id}/stream`)}
                    alt={logo.title}
                    className="h-5 w-5 rounded object-contain bg-[#EFE9DC]"
                    referrerPolicy="no-referrer"
                  />
                  <span>{logo.title}</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteLogo(logo.id)}
                    className="text-red-700 hover:text-red-700"
                    title="Delete uploaded logo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admin Database Engine Selection & Real-Time Diagnostics Panel */}
      {isAdmin && (
        <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-5">
          {/* Active Database Engine Switcher */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[#9A7225]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1915]">Active Database Engine</h2>
                  <p className="text-[11px] text-[#6E6557]">
                    Runs exclusively on PostgreSQL 16. Connectivity, schema, and the <span className="font-mono">UNIQUE</span> idempotency index are verified live.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestPostgres}
                  disabled={testingPg || switchingDb}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFE9DC] hover:bg-[#E4DAC4] disabled:opacity-60 border border-[#C6A45B]/40 text-[#1C1915] text-xs font-medium"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-[#9A7225] ${testingPg ? 'animate-spin' : ''}`} />
                  <span>{testingPg ? 'Testing VPS...' : 'Test PostgreSQL'}</span>
                </button>
              </div>
            </div>

            {dbActionFeedback && (
              <div
                className={`p-3 rounded-lg border text-xs ${
                  dbActionFeedback.kind === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {dbActionFeedback.message}
              </div>
            )}

            {diagnosticsData && (
              <>
                <div className="grid grid-cols-1 gap-4 text-xs">
                  {/* PostgreSQL-only notice */}
                  <div className="p-3 rounded-lg bg-[#EFE9DC]/60 border border-[#C6A45B]/30 text-[11px] text-[#4A4236] flex items-center justify-between gap-2">
                    <span>
                      <strong>PostgreSQL-Only Mode:</strong> Single unified PostgreSQL 16 architecture with zero dual-database conflicts when deploying to your VPS.
                    </span>
                    <span className="shrink-0 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold text-[10px]">
                      Unified PostgreSQL
                    </span>
                  </div>

                  {/* PostgreSQL (VPS) Option */}
                  {(() => {
                    const pg = diagnosticsData.databases.postgres;
                    const isSelected = diagnosticsData.databaseBackend.preference.mode === 'postgres';
                    const isFallback = isSelected && diagnosticsData.databaseBackend.effective.fallbackActive;
                    const pgReady = pg.configured && pg.ok && pg.schemaReady;
                    return (
                      <div
                        className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                          isSelected
                            ? isFallback
                              ? 'bg-amber-50/70 border-amber-400 ring-1 ring-amber-300/60'
                              : 'bg-[#FBF8F1] border-[#C6A45B] ring-1 ring-[#C6A45B]/40'
                            : 'bg-[#F4EFE4]/60 border-[#C6A45B]/30'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#1C1915] text-sm">PostgreSQL (VPS)</span>
                            {isSelected && !isFallback ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                                <CheckCircle2 className="h-3 w-3" />
                                Selected
                              </span>
                            ) : isFallback ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-semibold">
                                <AlertTriangle className="h-3 w-3" />
                                Fallback Active
                              </span>
                            ) : pgReady ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-medium">
                                Ready
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#6E6557] text-[11px] font-medium">
                                {pg.configured ? 'Needs Attention' : 'Not Configured'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4A4236] leading-relaxed">
                            Runs all 30 application tables and the background worker queue (<span className="font-mono">FOR UPDATE SKIP LOCKED</span>) directly on your VPS PostgreSQL server.
                          </p>
                          <div className="text-[11px] font-mono text-[#6E6557]">
                            {!pg.configured
                              ? 'Set DATABASE_URL (or POSTGRES_* / SQL_*) in VPS .env'
                              : !pg.ok
                                ? `Unreachable: ${pg.message}`
                                : !pg.schemaReady
                                  ? pg.message
                                  : `Ready · ${pg.targetHost || 'VPS'}/${pg.databaseName || ''} · ${pg.tableCount}/${pg.expectedTableCount} tables · ${pg.latencyMs ?? 0}ms`}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={(isSelected && !isFallback) || switchingDb || !pg.configured}
                          onClick={() => {
                            setDbActionFeedback(null);
                            setPendingDbMode('postgres');
                          }}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                            isSelected && !isFallback
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-200 cursor-default'
                              : !pg.configured
                                ? 'bg-[#EFE9DC] text-[#6E6557] border border-[#C6A45B]/30 cursor-not-allowed'
                                : 'bg-[#D99B32] hover:bg-[#C88C28] text-[#1C1915] disabled:opacity-50'
                          }`}
                        >
                          {isSelected && !isFallback
                            ? 'Currently Selected: PostgreSQL (VPS)'
                            : !pg.configured
                              ? 'Configure VPS PostgreSQL First'
                              : isFallback
                                ? 'Retry & Re-Verify PostgreSQL (VPS)'
                                : 'Use PostgreSQL (VPS)'}
                        </button>
                      </div>
                    );
                  })()}
                </div>

                {/* Inline Confirmation Bar (never uses window.confirm) */}
                {pendingDbMode && (
                  <div className="p-3.5 rounded-lg bg-[#FBF4E3] border border-[#C6A45B] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="text-[#1C1915]">
                      <span>
                        Re-verify and activate <strong>PostgreSQL (VPS)</strong>? All 30 tables and worker queues will run on PostgreSQL after verifying connectivity and the <span className="font-mono">UNIQUE</span> idempotency index.
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={switchingDb}
                        onClick={() => setPendingDbMode(null)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#C6A45B]/45 text-[#4A4236] hover:text-[#1C1915] font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={switchingDb}
                        onClick={() => handleConfirmSwitchDatabase(pendingDbMode)}
                        className="px-3 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C88C28] disabled:opacity-60 text-[#1C1915] font-semibold"
                      >
                        {switchingDb ? 'Verifying & Switching...' : 'Confirm Switch'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="border-t border-[#C6A45B]/30 pt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#9A7225]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1915]">Real-Time Diagnostics &amp; Connectivity</h2>
                  <p className="text-[11px] text-[#6E6557]">
                    Shows which database is actively in use, connectivity health, API token validity, and secret presence without exposing key values.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {diagnosticsData && (
                  <span className="text-[11px] font-mono text-[#6E6557]">
                    {diagnosticsData.liveCheckPerformed ? 'Live checked' : 'Snapshot'}:{' '}
                    {new Date(diagnosticsData.checkedAtUtc).toLocaleTimeString()}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleRunLiveDiagnostics}
                  disabled={liveChecking}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D99B32] hover:bg-[#C88C28] disabled:opacity-60 text-[#1C1915] font-semibold text-xs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${liveChecking ? 'animate-spin' : ''}`} />
                  <span>{liveChecking ? 'Checking...' : 'Run Live Check'}</span>
                </button>
              </div>
            </div>

          {(diagnosticsError || diagnosticsQueryError) && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {diagnosticsError || (diagnosticsQueryError instanceof Error ? diagnosticsQueryError.message : 'Unable to load diagnostics.')}
            </div>
          )}

          {diagnosticsLoading && !diagnosticsData ? (
            <div className="text-xs text-[#6E6557] py-4">Running initial database and secret diagnostics...</div>
          ) : diagnosticsData ? (
            <div className="space-y-5">
              {/* Prominent Currently Using Database Banner */}
              <div
                className={`p-4 rounded-xl border space-y-3 ${
                  diagnosticsData.databaseBackend.effective.fallbackActive
                    ? 'bg-amber-50/80 border-amber-300'
                    : 'bg-[#F4EFE4] border-[#C6A45B]/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {diagnosticsData.databaseBackend.effective.fallbackActive ? (
                      <AlertTriangle className="h-4 w-4 text-amber-700" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    )}
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#4A4236]">
                      Currently Using:
                    </span>
                    <span className="text-sm font-semibold text-[#1C1915]">
                      {diagnosticsData.databaseBackend.effective.summaryLabel}
                    </span>
                  </div>
                  {diagnosticsData.databaseBackend.preference.updatedAt && (
                    <span className="text-[10px] font-mono text-[#6E6557]">
                      Updated {new Date(diagnosticsData.databaseBackend.preference.updatedAt).toLocaleString()}
                      {diagnosticsData.databaseBackend.preference.updatedBy
                        ? ` by ${diagnosticsData.databaseBackend.preference.updatedBy}`
                        : ''}
                    </span>
                  )}
                </div>

                {diagnosticsData.databaseBackend.effective.fallbackReason && (
                  <div className="text-xs text-amber-900 bg-amber-100/70 border border-amber-200 rounded-lg px-3 py-2">
                    {diagnosticsData.databaseBackend.effective.fallbackReason}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-white/90 rounded-lg border border-[#C6A45B]/30 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wide text-[#6E6557]">Selected Mode</div>
                    <div className="font-semibold text-[#1C1915] mt-0.5">
                      PostgreSQL 16
                    </div>
                  </div>
                  <div className="bg-white/90 rounded-lg border border-[#C6A45B]/30 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wide text-[#6E6557]">Worker Queue Engine</div>
                    <div className="font-semibold text-[#1C1915] mt-0.5">
                      {diagnosticsData.databaseBackend.effective.activeQueueDbLabel}
                    </div>
                  </div>
                  <div className="bg-white/90 rounded-lg border border-[#C6A45B]/30 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wide text-[#6E6557]">Main App Data (30 tables)</div>
                    <div className="font-semibold text-[#1C1915] mt-0.5">
                      {diagnosticsData.databaseBackend.effective.activeAppDbLabel}
                    </div>
                  </div>
                </div>
              </div>

              {/* Databases Grid */}
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6557] mb-2">
                  Database Connectivity
                </h3>
                <div className="grid grid-cols-1 gap-4 text-xs">
                  {/* PostgreSQL-Only Diagnostics */}

                  {/* PostgreSQL Card */}
                  <div className="p-4 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-[#1C1915]">
                        <Database className="h-3.5 w-3.5 text-[#9A7225]" />
                        <span>PostgreSQL (VPS)</span>
                        {diagnosticsData.databaseBackend.effective.activeAppDb === 'postgres' && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                            In Use (App + Queue)
                          </span>
                        )}
                      </div>
                      {!diagnosticsData.databases.postgres.configured ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFE9DC] border border-[#C6A45B]/40 text-[#6E6557] text-[11px] font-medium">
                          Not Configured
                        </span>
                      ) : diagnosticsData.databases.postgres.ok ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-medium">
                          <CheckCircle2 className="h-3 w-3" />
                          Connected ({diagnosticsData.databases.postgres.latencyMs ?? 0}ms)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 text-red-800 text-[11px] font-medium">
                          <XCircle className="h-3 w-3" />
                          Unreachable
                        </span>
                      )}
                    </div>

                    {diagnosticsData.databases.postgres.configured && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#4A4236] font-mono">
                        <span>Host: {diagnosticsData.databases.postgres.targetHost || '—'}</span>
                        <span>DB: {diagnosticsData.databases.postgres.databaseName || '—'}</span>
                        <span>SSL: {diagnosticsData.databases.postgres.sslEnabled ? 'ON' : 'OFF'}</span>
                        {diagnosticsData.databases.postgres.serverVersion && (
                          <span>{diagnosticsData.databases.postgres.serverVersion}</span>
                        )}
                        {diagnosticsData.databases.postgres.tableCount !== null && (
                          <span>Tables: {diagnosticsData.databases.postgres.tableCount}</span>
                        )}
                        {diagnosticsData.databases.postgres.idempotencyUniqueIndexPresent !== null && (
                          <span
                            className={
                              diagnosticsData.databases.postgres.idempotencyUniqueIndexPresent
                                ? 'text-emerald-800 font-semibold'
                                : 'text-red-700 font-semibold'
                            }
                          >
                            UNIQUE Idempotency:{' '}
                            {diagnosticsData.databases.postgres.idempotencyUniqueIndexPresent ? 'Present' : 'Missing'}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="text-[11px] text-[#4A4236]">{diagnosticsData.databases.postgres.message}</div>
                  </div>
                </div>
              </div>

              {/* API Token Validity */}
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6557] mb-2">
                  API Token Validity ({diagnosticsData.tokens.length})
                </h3>
                <div className="border border-[#C6A45B]/30 rounded-lg divide-y divide-[#C6A45B]/20 text-xs max-h-64 overflow-y-auto">
                  {diagnosticsData.tokens.map((tok) => {
                    const badge = !tok.configured
                      ? { label: 'Unconfigured', cls: 'bg-[#EFE9DC] text-[#6E6557]', Icon: AlertTriangle }
                      : tok.pausedReason
                        ? { label: 'Paused', cls: 'bg-amber-100 text-amber-800', Icon: AlertTriangle }
                        : tok.valid === true
                          ? { label: 'Valid', cls: 'bg-emerald-100 text-emerald-800', Icon: CheckCircle2 }
                          : tok.valid === false
                            ? { label: 'Invalid', cls: 'bg-red-100 text-red-800', Icon: XCircle }
                            : { label: 'Pending', cls: 'bg-[#EFE9DC] text-[#4A4236]', Icon: AlertTriangle };
                    const BadgeIcon = badge.Icon;

                    return (
                      <div key={tok.id} className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 font-medium text-[#1C1915]">
                            <span className="uppercase text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F4EFE4] border border-[#C6A45B]/30 text-[#9A7225]">
                              {tok.platform}
                            </span>
                            <span className="truncate">{tok.label}</span>
                            {!tok.enabled && (
                              <span className="text-[10px] text-[#6E6557]">(disabled)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6E6557] mt-0.5">
                            {tok.pausedReason ? `${tok.pausedReason} · ` : ''}
                            {tok.statusText}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right text-[10px] font-mono text-[#6E6557]">
                            {tok.lastVerifiedAt && (
                              <div>Checked: {new Date(tok.lastVerifiedAt).toLocaleString()}</div>
                            )}
                            {tok.tokenExpiresAt && (
                              <div>Expires: {new Date(tok.tokenExpiresAt).toLocaleDateString()}</div>
                            )}
                          </div>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${badge.cls}`}>
                            <BadgeIcon className="h-3 w-3" />
                            {badge.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Production Secret Health */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#9A7225]" />
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6557]">
                    Production Environment &amp; Secret Health
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  {diagnosticsData.secrets.map((sec) => {
                    const cls = sec.configured
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : sec.requiredForProduction
                        ? 'bg-red-50/70 border-red-200'
                        : 'bg-[#F4EFE4] border-[#C6A45B]/30';
                    const badgeCls = sec.configured
                      ? 'text-emerald-800'
                      : sec.requiredForProduction
                        ? 'text-red-800'
                        : 'text-amber-800';
                    return (
                      <div key={sec.key} className={`p-3 rounded-lg border space-y-1 ${cls}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#1C1915] truncate">{sec.key}</span>
                          <span className={`text-[10px] font-semibold shrink-0 ${badgeCls}`}>
                            {sec.configured ? 'SET' : sec.requiredForProduction ? 'MISSING' : 'OPTIONAL'}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[#4A4236]">{sec.label}</div>
                        <div className="text-[10px] text-[#6E6557] leading-snug">{sec.note}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
          </div>
        </div>
      )}

      {/* Admin Database Backups & Audit Trail */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1C1915]">Database Backups (PostgreSQL Snapshot)</h2>
              <button
                type="button"
                onClick={handleCreateBackup}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFE9DC] border border-[#C6A45B]/35 text-xs text-[#1C1915]"
              >
                <Database className="h-3.5 w-3.5 text-[#9A7225]" />
                <span>Create Verified Backup</span>
              </button>
            </div>
            <div className="divide-y divide-[#C6A45B]/20 text-xs max-h-52 overflow-y-auto">
              {(backupsData?.backups || []).length === 0 ? (
                <div className="text-[#6E6557] py-2">No backups created yet.</div>
              ) : (
                (backupsData?.backups || []).map((b) => (
                  <div key={b.fileName} className="py-2 flex justify-between font-mono">
                    <span className="text-[#1C1915] truncate">{b.fileName}</span>
                    <span className="text-[#6E6557]">{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#1C1915]">Recent Security & Operations Audit Log</h2>
            <div className="divide-y divide-[#C6A45B]/20 text-xs max-h-52 overflow-y-auto">
              {(logsData?.logs || []).slice(0, 15).map((l) => (
                <div key={l.id} className="py-2 flex justify-between gap-3">
                  <span className="text-[#1C1915] font-mono">{l.action}</span>
                  <span className="text-[#6E6557] truncate">{l.user_email || 'system'} · {l.created_at}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
