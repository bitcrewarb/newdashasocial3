import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { AuthenticatedVideoPlayer } from '../components/AuthenticatedVideoPlayer';
import { KeySetupAssistant } from '../components/test-posting/KeySetupAssistant';
import { unwrapVideoJobStatus } from '../shared/brandIsolation';

type SocialPlatform = 'instagram' | 'facebook' | 'youtube' | 'twitter';
type TestMediaType = 'image' | 'carousel' | 'video';

interface SavedAccountView {
  platform: SocialPlatform;
  accountLabel: string;
  isEnabled: boolean;
  configured: boolean;
  source: 'database' | 'environment' | 'none';
  maskedHint: string;
  lastVerifiedAt: string | null;
  lastError: string | null;
}

interface BrandGroupOption {
  id: number;
  name: string;
  groupKey: string;
  languageScope: string;
  contentTypes: string[];
  isEnabled: boolean;
}

interface PlatformPolicy {
  maxHashtags: number;
  maxCaptionLength: number;
  requiresPublicHttpsUrl: boolean;
}

interface TestLogItem {
  id: number;
  action: string;
  platform: string;
  createdAt: string;
  mode?: string;
  mediaType?: string;
  ok: boolean;
  remotePostId?: string;
  remoteUrl?: string;
  error?: string;
}

interface TestPostingOverview {
  savedAccounts: SavedAccountView[];
  brandGroups: BrandGroupOption[];
  policies: Record<SocialPlatform, PlatformPolicy>;
  appUrl: string;
  appUrlIsPublicHttps: boolean;
  callbackUrl?: string;
  oauthConfigured?: {
    youtubeEnv: boolean;
  };
  recentLogs: TestLogItem[];
}

interface GeneratedPreview {
  mediaType: TestMediaType;
  brandGroupId: number;
  brandName: string;
  contentType: string;
  language: 'hi' | 'en';
  title: string;
  caption: string;
  hashtags: string;
  renderJobId?: string | null;
  deck?: {
    deckKey: string;
    slideCount: number;
    format: string;
  };
}

interface VerifyResponse {
  ok: boolean;
  platform: SocialPlatform;
  credentialSource: 'custom' | 'saved';
  accountName?: string;
  handle?: string;
  details: string;
  warnings: string[];
  latencyMs: number;
}

interface StepTrace {
  step: string;
  status: 'ok' | 'warning' | 'error' | 'skipped';
  detail: string;
  durationMs?: number;
}

interface RunResponse {
  ok: boolean;
  mode: 'dry_run' | 'live_post';
  platform: SocialPlatform;
  mediaType: TestMediaType;
  steps: StepTrace[];
  remotePostId?: string;
  remoteUrl?: string;
  error?: string;
  formattedCopy: {
    title: string;
    text: string;
    hashtagsUsed: string[];
    charCount: number;
    charLimit: number;
    hashtagLimit: number;
  };
  generated?: GeneratedPreview;
  mediaSummary?: {
    deckKey?: string | null;
    renderJobId?: string | null;
    fileCount: number;
    slidesToUpload: number;
  };
  savedToVault?: boolean;
}

interface TestPostingPageProps {
  selectedDate: string;
  selectedLocationId: string;
}

const PLATFORM_META: Record<
  SocialPlatform,
  {
    name: string;
    short: string;
    formatsHint: string;
    accent: string;
  }
> = {
  instagram: {
    name: 'Instagram',
    short: 'IG',
    formatsHint: 'Image · Carousel · Reel',
    accent: 'border-pink-400/50 bg-pink-50/70',
  },
  facebook: {
    name: 'Facebook Page',
    short: 'FB',
    formatsHint: 'Photo · Multi-Photo · Video',
    accent: 'border-blue-400/50 bg-blue-50/70',
  },
  youtube: {
    name: 'YouTube',
    short: 'YT',
    formatsHint: 'Video / Shorts only',
    accent: 'border-red-400/50 bg-red-50/70',
  },
  twitter: {
    name: 'X (Twitter)',
    short: 'X',
    formatsHint: 'Image · 4-Slide · Video',
    accent: 'border-neutral-400/60 bg-neutral-100/80',
  },
};

const RASHI_OPTIONS = [
  { value: 'all12', label: 'All 12 Signs (Digest)' },
  { value: 'mesh', label: 'Mesh (Aries)' },
  { value: 'vrishabh', label: 'Vrishabh (Taurus)' },
  { value: 'mithun', label: 'Mithun (Gemini)' },
  { value: 'kark', label: 'Kark (Cancer)' },
  { value: 'singh', label: 'Singh (Leo)' },
  { value: 'kanya', label: 'Kanya (Virgo)' },
  { value: 'tula', label: 'Tula (Libra)' },
  { value: 'vrishchik', label: 'Vrishchik (Scorpio)' },
  { value: 'dhanu', label: 'Dhanu (Sagittarius)' },
  { value: 'makar', label: 'Makar (Capricorn)' },
  { value: 'kumbh', label: 'Kumbh (Aquarius)' },
  { value: 'meen', label: 'Meen (Pisces)' },
];

const MULANK_OPTIONS = [
  { value: 'all9', label: 'All 9 Numbers (Digest)' },
  ...Array.from({ length: 9 }, (_, i) => ({
    value: `mulank-${i + 1}`,
    label: `Mulank ${i + 1}`,
  })),
];

function isSafeHttpsUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

export const TestPostingPage: React.FC<TestPostingPageProps> = ({
  selectedDate,
  selectedLocationId,
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const { data: overview, refetch: refetchOverview } = useQuery({
    queryKey: ['test-posting-overview'],
    queryFn: () => apiFetch<TestPostingOverview>('/test-posting/overview'),
  });

  const [platform, setPlatform] = useState<SocialPlatform>('facebook');
  const [credentialSource, setCredentialSource] = useState<'custom' | 'saved'>('custom');
  const [saveToVault, setSaveToVault] = useState(false);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  // Credentials live strictly in React memory — never written to localStorage/sessionStorage
  const [credsByPlatform, setCredsByPlatform] = useState<Record<SocialPlatform, Record<string, string>>>({
    instagram: { igUserId: '', accessToken: '' },
    facebook: { pageId: '', pageAccessToken: '' },
    youtube: { clientId: '', clientSecret: '', refreshToken: '', privacyStatus: 'unlisted' },
    twitter: { apiKey: '', apiSecret: '', accessToken: '', accessTokenSecret: '' },
  });

  // Content generator options
  const [mediaType, setMediaType] = useState<TestMediaType>('carousel');
  const [brandGroupId, setBrandGroupId] = useState<number>(1);
  const [language, setLanguage] = useState<'hi' | 'en'>('hi');
  const [signOrNumber, setSignOrNumber] = useState<string>('all12');
  const [format, setFormat] = useState<'4:5' | '1:1' | '16:9' | 'vertical' | 'landscape' | 'square'>('4:5');

  // Preview + editable copy state
  const [preview, setPreview] = useState<GeneratedPreview | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [mp4Status, setMp4Status] = useState<{ status: string; progress: number; error: string | null } | null>(null);

  const [customTitle, setCustomTitle] = useState('');
  const [customCaption, setCustomCaption] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [customHashtags, setCustomHashtags] = useState('');

  // Status / results
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [generating, setGenerating] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunResponse | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmLivePost, setConfirmLivePost] = useState(false);

  const selectedBrand = useMemo(
    () => overview?.brandGroups.find((b) => b.id === brandGroupId) || overview?.brandGroups[0],
    [overview, brandGroupId]
  );

  const savedForPlatform = useMemo(
    () => overview?.savedAccounts.find((a) => a.platform === platform),
    [overview, platform]
  );

  const policy = overview?.policies[platform] || {
    maxHashtags: 10,
    maxCaptionLength: 2100,
    requiresPublicHttpsUrl: platform === 'instagram',
  };

  useEffect(() => {
    if (overview?.brandGroups?.length && !overview.brandGroups.some((b) => b.id === brandGroupId)) {
      setBrandGroupId(overview.brandGroups[0].id);
    }
  }, [overview, brandGroupId]);

  // Keep format compatible with media type
  useEffect(() => {
    if (mediaType === 'video' && (format === '4:5' || format === '1:1' || format === '16:9')) {
      setFormat('vertical');
    } else if (mediaType !== 'video' && (format === 'vertical' || format === 'landscape' || format === 'square')) {
      setFormat('4:5');
    }
  }, [mediaType, format]);

  // Default sign/number based on brand topic
  useEffect(() => {
    const topic = selectedBrand?.contentTypes?.[0];
    if (topic === 'rashifal') {
      setSignOrNumber(mediaType === 'image' ? 'mesh' : 'all12');
    } else if (topic === 'numerology') {
      setSignOrNumber(mediaType === 'image' ? 'mulank-1' : 'all9');
    } else {
      setSignOrNumber('daily');
    }
  }, [selectedBrand?.groupKey, mediaType]);

  // Poll video render job when a video preview is queued
  useEffect(() => {
    const jobId = preview?.renderJobId;
    if (!jobId) {
      setMp4Status(null);
      return;
    }
    let cancelled = false;
    setMp4Status({ status: 'QUEUED', progress: 0, error: null });

    const poll = async () => {
      try {
        const res = await apiFetch<unknown>(`/videos/jobs/${encodeURIComponent(jobId)}`);
        const parsed = unwrapVideoJobStatus(res);
        if (!cancelled) setMp4Status(parsed);
        if (parsed.status === 'COMPLETED' || parsed.status === 'FAILED' || parsed.status === 'CANCELLED') {
          return;
        }
      } catch {
        // retry on transient network error
      }
      if (!cancelled) {
        window.setTimeout(poll, 1800);
      }
    };
    void poll();
    return () => {
      cancelled = true;
    };
  }, [preview?.renderJobId]);

  const setCredField = (field: string, value: string) => {
    setCredsByPlatform((prev) => ({
      ...prev,
      [platform]: { ...prev[platform], [field]: value },
    }));
  };

  const toggleReveal = (field: string) => {
    setShowSecrets((prev) => ({ ...prev, [`${platform}:${field}`]: !prev[`${platform}:${field}`] }));
  };

  const parsedHashtagCount = useMemo(() => {
    const tags = customHashtags
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.startsWith('#') && t.length > 1);
    return new Set(tags).size;
  }, [customHashtags]);

  const previewCharCount = useMemo(() => {
    const parts = [customCaption.trim(), customDescription.trim(), customHashtags.trim()].filter(Boolean);
    return parts.join('\n\n').length;
  }, [customCaption, customDescription, customHashtags]);

  const currentTopic = selectedBrand?.contentTypes?.[0] || 'rashifal';

  const handlePlatformSwitch = (next: SocialPlatform) => {
    setPlatform(next);
    setVerifyResult(null);
    setRunResult(null);
    setActionError(null);
    setConfirmLivePost(false);
    if (next === 'youtube' && mediaType !== 'video') {
      setMediaType('video');
    }
  };

  const handleVerifyConnection = async () => {
    setActionError(null);
    setVerifyResult(null);
    setVerifying(true);
    try {
      const res = await apiFetch<VerifyResponse>('/test-posting/verify', {
        method: 'POST',
        body: JSON.stringify({
          platform,
          credentialSource,
          credentials: credentialSource === 'custom' ? credsByPlatform[platform] : undefined,
        }),
      });
      setVerifyResult(res);
      void refetchOverview();
    } catch (err: any) {
      setVerifyResult({
        ok: false,
        platform,
        credentialSource,
        details: err?.message || 'Connection test failed.',
        warnings: [],
        latencyMs: 0,
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleGeneratePreview = async () => {
    setActionError(null);
    setRunResult(null);
    setGenerating(true);
    try {
      const data = await apiFetch<GeneratedPreview>('/test-posting/generate', {
        method: 'POST',
        body: JSON.stringify({
          brandGroupId,
          mediaType,
          contentType: currentTopic,
          language,
          signOrNumber,
          format,
          date: selectedDate,
          locationId: selectedLocationId,
        }),
      });
      setPreview(data);
      setSlideIdx(0);
      setCustomTitle(data.title || '');
      setCustomCaption(data.caption || '');
      setCustomDescription('');
      setCustomHashtags(data.hashtags || '');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to generate preview content.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRun = async (mode: 'dry_run' | 'live_post') => {
    if (mode === 'live_post' && !confirmLivePost) {
      setActionError('Please tick the confirmation box before sending a live test post.');
      return;
    }
    setActionError(null);
    setRunResult(null);
    setRunning(true);
    try {
      const payload = {
        mode,
        platform,
        credentialSource,
        credentials: credentialSource === 'custom' ? credsByPlatform[platform] : undefined,
        saveToVault: credentialSource === 'custom' && saveToVault,
        mediaType,
        brandGroupId,
        contentType: currentTopic,
        language,
        signOrNumber,
        format,
        date: selectedDate,
        locationId: selectedLocationId,
        existingMedia:
          preview && preview.mediaType === mediaType
            ? {
                mediaType: preview.mediaType,
                renderJobId: preview.renderJobId || undefined,
                deckKey: preview.deck?.deckKey || undefined,
                slideCount: preview.deck?.slideCount || undefined,
              }
            : undefined,
        customTitle: customTitle.trim() || undefined,
        customCaption: customCaption.trim() || undefined,
        customDescription: customDescription.trim() || undefined,
        customHashtags: customHashtags.trim() || undefined,
      };
      const res = await apiFetch<RunResponse>('/test-posting/run', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setRunResult(res);
      if (res.generated) {
        setPreview(res.generated);
        setSlideIdx(0);
        if (!customTitle.trim()) setCustomTitle(res.generated.title || '');
        if (!customCaption.trim()) setCustomCaption(res.generated.caption || '');
        if (!customHashtags.trim()) setCustomHashtags(res.generated.hashtags || '');
      }
      if (mode === 'live_post' && res.ok) {
        setConfirmLivePost(false);
      }
      void refetchOverview();
    } catch (err: any) {
      setActionError(err?.message || 'Test posting run failed.');
    } finally {
      setRunning(false);
    }
  };

  const renderSecretInput = (field: string, label: string, placeholder: string, isSecret = true) => {
    const revealed = Boolean(showSecrets[`${platform}:${field}`]);
    return (
      <div className="space-y-1">
        <label className="text-[11px] font-medium text-[#4A4236]">{label}</label>
        <div className="relative">
          <input
            type={isSecret && !revealed ? 'password' : 'text'}
            value={credsByPlatform[platform][field] || ''}
            onChange={(e) => setCredField(field, e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            className="w-full px-3 py-2 pr-9 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915] font-mono focus:outline-none focus:border-[#9A7225]"
          />
          {isSecret && (
            <button
              type="button"
              onClick={() => toggleReveal(field)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6557] hover:text-[#1C1915]"
              aria-label={revealed ? `Hide ${label}` : `Show ${label}`}
            >
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Test Posting</h1>
          <p className="text-sm text-[#6E6557] mt-1">
            Enter API keys for Instagram, Facebook, YouTube, or X, generate a preview (image, carousel, or video), edit the caption &amp; hashtags, and run a dry-run or live test post.
          </p>
        </div>
        {!isAdmin && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300/60 text-xs text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Admin access is required to verify API keys and send test posts.</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Platform, Credentials & Content Setup */}
        <div className="xl:col-span-5 space-y-5">
          {/* 1. Platform Selector */}
          <section className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#9A7225]">1. Select Social Platform</div>
            <div className="grid grid-cols-2 gap-2.5">
              {(Object.keys(PLATFORM_META) as SocialPlatform[]).map((p) => {
                const meta = PLATFORM_META[p];
                const active = platform === p;
                const saved = overview?.savedAccounts.find((a) => a.platform === p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePlatformSwitch(p)}
                    className={`text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'border-[#9A7225] bg-[#F8F5EE] ring-1 ring-[#9A7225]/40'
                        : 'border-[#C6A45B]/25 bg-white hover:bg-[#FAF7F1]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#1C1915]">{meta.name}</span>
                      {saved?.configured && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Saved
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#6E6557] mt-1">{meta.formatsHint}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. API Credentials */}
          <section className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#9A7225]">
                2. {PLATFORM_META[platform].name} API Details
              </div>
              <div className="inline-flex rounded-lg border border-[#C6A45B]/35 bg-[#F8F5EE] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCredentialSource('custom')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    credentialSource === 'custom' ? 'bg-white text-[#1C1915] shadow-xs' : 'text-[#6E6557]'
                  }`}
                >
                  Enter Test Keys
                </button>
                <button
                  type="button"
                  onClick={() => setCredentialSource('saved')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    credentialSource === 'saved' ? 'bg-white text-[#1C1915] shadow-xs' : 'text-[#6E6557]'
                  }`}
                >
                  Use Saved
                </button>
              </div>
            </div>

            {platform === 'instagram' && !overview?.appUrlIsPublicHttps && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300/60 text-[11px] text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  Instagram live posting needs a public HTTPS <code className="font-mono">APP_URL</code> so Meta servers can pull generated media. You can still verify your keys and run Dry-Run checks right now.
                </span>
              </div>
            )}

            {credentialSource === 'saved' ? (
              <div className="rounded-lg border border-[#C6A45B]/25 bg-[#FAF7F1] p-3 text-xs space-y-1">
                {savedForPlatform?.configured ? (
                  <>
                    <div className="font-medium text-[#1C1915]">
                      {savedForPlatform.accountLabel} ({savedForPlatform.source})
                    </div>
                    <div className="text-[#6E6557] font-mono text-[11px]">
                      Saved hint: {savedForPlatform.maskedHint || 'Configured'}
                    </div>
                  </>
                ) : (
                  <div className="text-amber-800">
                    No saved keys found for {PLATFORM_META[platform].name} yet. Switch to &ldquo;Enter Test Keys&rdquo; above to test with new credentials.
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {platform === 'instagram' && (
                  <>
                    {renderSecretInput('igUserId', 'Instagram Business Account ID', '17841400000000000', false)}
                    {renderSecretInput('accessToken', 'Meta Graph Access Token', 'EAAG...')}
                  </>
                )}
                {platform === 'facebook' && (
                  <>
                    {renderSecretInput('pageId', 'Facebook Page ID', '100000000000000', false)}
                    {renderSecretInput('pageAccessToken', 'Page Access Token', 'EAAG...')}
                  </>
                )}
                {platform === 'youtube' && (
                  <>
                    {renderSecretInput('clientId', 'Google OAuth Client ID', '123456-abc.apps.googleusercontent.com', false)}
                    {renderSecretInput('clientSecret', 'Google OAuth Client Secret', 'GOCSPX-...')}
                    {renderSecretInput('refreshToken', 'OAuth Refresh Token', '1//0g...')}
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-[#4A4236]">Test Video Privacy</label>
                      <select
                        value={credsByPlatform.youtube.privacyStatus || 'unlisted'}
                        onChange={(e) => setCredField('privacyStatus', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
                      >
                        <option value="unlisted">Unlisted (Recommended for testing)</option>
                        <option value="private">Private</option>
                        <option value="public">Public</option>
                      </select>
                    </div>
                  </>
                )}
                {platform === 'twitter' && (
                  <>
                    {renderSecretInput('apiKey', 'API Key (Consumer Key)', 'Enter X API Key')}
                    {renderSecretInput('apiSecret', 'API Secret (Consumer Secret)', 'Enter X API Secret')}
                    {renderSecretInput('accessToken', 'Access Token', 'Enter X Access Token')}
                    {renderSecretInput('accessTokenSecret', 'Access Token Secret', 'Enter X Access Token Secret')}
                  </>
                )}

                <label className="flex items-center gap-2 text-[11px] text-[#4A4236] pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToVault}
                    onChange={(e) => setSaveToVault(e.target.checked)}
                    className="rounded border-[#C6A45B]"
                  />
                  <span>Also save these keys securely in the app vault if verification succeeds</span>
                </label>

                <KeySetupAssistant
                  platform={platform}
                  isAdmin={isAdmin}
                  callbackUrl={overview?.callbackUrl || ''}
                  youtubeEnvConfigured={Boolean(overview?.oauthConfigured?.youtubeEnv)}
                  youtubeClientId={credsByPlatform.youtube.clientId || ''}
                  youtubeClientSecret={credsByPlatform.youtube.clientSecret || ''}
                  saveToVault={saveToVault}
                  onApplyFacebookPage={(pageId, pageAccessToken) => {
                    setCredsByPlatform((prev) => ({
                      ...prev,
                      facebook: { ...prev.facebook, pageId, pageAccessToken },
                    }));
                    setVerifyResult(null);
                  }}
                  onApplyInstagramAccount={(igUserId, accessToken) => {
                    setCredsByPlatform((prev) => ({
                      ...prev,
                      instagram: { ...prev.instagram, igUserId, accessToken },
                    }));
                    setVerifyResult(null);
                  }}
                  onApplyYouTubeOAuth={({ clientId, clientSecret, refreshToken, savedToVault: saved }) => {
                    setCredsByPlatform((prev) => ({
                      ...prev,
                      youtube: {
                        ...prev.youtube,
                        ...(clientId ? { clientId } : {}),
                        ...(clientSecret ? { clientSecret } : {}),
                        refreshToken,
                      },
                    }));
                    setVerifyResult(null);
                    if (saved) {
                      void refetchOverview();
                    }
                  }}
                />
              </div>
            )}

            <button
              type="button"
              disabled={!isAdmin || verifying}
              onClick={handleVerifyConnection}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#EFE9DC] hover:bg-[#E5DCC7] border border-[#C6A45B]/50 text-xs font-semibold text-[#1C1915] disabled:opacity-50 transition-colors"
            >
              {verifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5 text-[#9A7225]" />}
              <span>Test API Connection</span>
            </button>

            {verifyResult && (
              <div
                className={`p-3 rounded-lg border text-xs space-y-1 ${
                  verifyResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {verifyResult.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
                  <span>{verifyResult.ok ? 'Connection Verified' : 'Connection Failed'}</span>
                  {verifyResult.latencyMs > 0 && (
                    <span className="ml-auto font-mono text-[10px] opacity-75">{verifyResult.latencyMs}ms</span>
                  )}
                </div>
                <div>{verifyResult.details}</div>
                {verifyResult.warnings.map((w, i) => (
                  <div key={i} className="text-[11px] text-amber-800 pt-0.5">
                    Note: {w}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Content Generator Options */}
          <section className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#9A7225]">3. Generate Content</div>

            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'image', label: 'Image', icon: ImageIcon },
                { id: 'carousel', label: 'Carousel', icon: Layers },
                { id: 'video', label: 'Video MP4', icon: Film },
              ] as const).map((item) => {
                const Icon = item.icon;
                const disabledForYt = platform === 'youtube' && item.id !== 'video';
                const active = mediaType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabledForYt}
                    onClick={() => setMediaType(item.id)}
                    className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#9A7225] bg-[#F8F5EE] text-[#1C1915]'
                        : 'border-[#C6A45B]/25 bg-white text-[#4A4236] hover:bg-[#FAF7F1]'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#9A7225]' : 'text-[#6E6557]'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#4A4236]">Brand / Topic</label>
                <select
                  value={brandGroupId}
                  onChange={(e) => setBrandGroupId(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
                >
                  {(overview?.brandGroups || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#4A4236]">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'hi' | 'en')}
                  className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
                >
                  <option value="hi">Hindi (हिन्दी)</option>
                  <option value="en">English</option>
                </select>
              </div>

              {(currentTopic === 'rashifal' || currentTopic === 'numerology') && (
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4A4236]">
                    {currentTopic === 'rashifal' ? 'Zodiac Sign' : 'Mulank'}
                  </label>
                  <select
                    value={signOrNumber}
                    onChange={(e) => setSignOrNumber(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
                  >
                    {(currentTopic === 'rashifal' ? RASHI_OPTIONS : MULANK_OPTIONS).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#4A4236]">Aspect Ratio</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as typeof format)}
                  className="w-full px-2.5 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
                >
                  {mediaType === 'video' ? (
                    <>
                      <option value="vertical">9:16 Vertical (Reels/Shorts)</option>
                      <option value="square">1:1 Square</option>
                      <option value="landscape">16:9 Landscape</option>
                    </>
                  ) : (
                    <>
                      <option value="4:5">4:5 Portrait (IG/FB)</option>
                      <option value="1:1">1:1 Square</option>
                      <option value="16:9">16:9 Wide (X/FB)</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={generating}
              onClick={handleGeneratePreview}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] text-xs font-semibold disabled:opacity-50 transition-colors"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>Generate Content Preview</span>
            </button>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Preview, Editable Copy, Actions & Step Trace */}
        <div className="xl:col-span-7 space-y-5">
          {/* Media Preview */}
          <section className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#9A7225]">4. Content Preview</div>
              {preview?.deck && (
                <span className="text-[11px] font-mono text-[#6E6557]">
                  {preview.deck.slideCount} slide{preview.deck.slideCount > 1 ? 's' : ''}
                </span>
              )}
              {preview?.renderJobId && (
                <span className="text-[11px] font-mono text-[#9A7225]">
                  {mp4Status?.status || 'QUEUED'} ({mp4Status?.progress ?? 0}%)
                </span>
              )}
            </div>

            {!preview ? (
              <div className="h-60 rounded-xl border border-dashed border-[#C6A45B]/45 bg-[#FAF7F1] flex flex-col items-center justify-center text-center p-6 text-xs text-[#6E6557] gap-2">
                <Sparkles className="h-6 w-6 text-[#C6A45B]" />
                <div>Click &ldquo;Generate Content Preview&rdquo; to build an image, carousel, or video before posting — or click Dry-Run / Live Test Post directly to generate &amp; test in one step.</div>
              </div>
            ) : preview.mediaType === 'video' && preview.renderJobId ? (
              <div className="space-y-2">
                {mp4Status?.status === 'COMPLETED' ? (
                  <AuthenticatedVideoPlayer
                    key={preview.renderJobId}
                    playbackUrlEndpoint={`/videos/${encodeURIComponent(preview.renderJobId)}/playback-url`}
                    fallbackDownloadEndpoint={`/videos/${encodeURIComponent(preview.renderJobId)}/download`}
                    className="w-full rounded-lg border border-[#C6A45B]/35 bg-black max-h-[380px]"
                  />
                ) : mp4Status?.status === 'FAILED' ? (
                  <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    Render error: {mp4Status.error || 'Video render failed.'}
                  </div>
                ) : (
                  <div className="h-52 rounded-lg border border-[#C6A45B]/30 bg-[#FAF7F1] flex flex-col items-center justify-center gap-2 text-xs text-[#6E6557]">
                    <Loader2 className="h-5 w-5 animate-spin text-[#9A7225]" />
                    <span>Rendering MP4 preview... ({mp4Status?.progress ?? 0}%)</span>
                  </div>
                )}
              </div>
            ) : preview.deck ? (
              <div className="space-y-2.5">
                <div className="rounded-xl overflow-hidden border border-[#C6A45B]/35 bg-[#F8F5EE] flex items-center justify-center">
                  <img
                    src={`/api/v1/carousels/${encodeURIComponent(preview.deck.deckKey)}/slide/${slideIdx + 1}`}
                    alt={`Preview slide ${slideIdx + 1}`}
                    className="w-full max-h-[430px] object-contain"
                  />
                </div>
                {preview.deck.slideCount > 1 && (
                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                      disabled={slideIdx === 0}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/35 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Prev</span>
                    </button>
                    <span className="font-mono text-[#6E6557]">
                      Slide {slideIdx + 1} / {preview.deck.slideCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((i) => Math.min(preview.deck!.slideCount - 1, i + 1))}
                      disabled={slideIdx >= preview.deck.slideCount - 1}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8F5EE] border border-[#C6A45B]/35 disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </section>

          {/* Editable Title, Caption, Description & Hashtags */}
          <section className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-semibold uppercase tracking-wide text-[#9A7225]">
                5. Title, Caption, Description &amp; Hashtags
              </div>
              <div className="text-[11px] font-mono text-[#6E6557]">
                {previewCharCount}/{policy.maxCaptionLength} chars · {parsedHashtagCount}/{policy.maxHashtags} tags
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#4A4236]">Title (YouTube &amp; Facebook Video)</label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Auto-generated if left empty"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#4A4236]">Caption / Post Text</label>
              <textarea
                rows={3}
                value={customCaption}
                onChange={(e) => setCustomCaption(e.target.value)}
                placeholder="Auto-generated if left empty (required disclaimer is appended automatically for compliance)"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#4A4236]">Extra Description (Optional — appended on YouTube/FB/IG)</label>
              <textarea
                rows={2}
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                placeholder="Add extra details, links, or call-to-action..."
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#4A4236]">Hashtags</label>
              <input
                type="text"
                value={customHashtags}
                onChange={(e) => setCustomHashtags(e.target.value)}
                placeholder="#Rashifal #VedicAstrology #DailyHoroscope"
                className="w-full px-3 py-2 rounded-lg bg-white border border-[#C6A45B]/40 text-xs text-[#1C1915] font-mono"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-[#4A4236] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmLivePost}
                onChange={(e) => setConfirmLivePost(e.target.checked)}
                className="mt-0.5 rounded border-[#C6A45B]"
              />
              <span>
                Confirm live test post: I understand clicking <strong>Live Test Post</strong> will publish this content to my selected {PLATFORM_META[platform].name} account.
              </span>
            </label>

            {actionError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{actionError}</div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={!isAdmin || running}
                onClick={() => handleRun('dry_run')}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#EFE9DC] hover:bg-[#E5DCC7] border border-[#C6A45B]/55 text-xs font-semibold text-[#1C1915] disabled:opacity-50 transition-colors"
              >
                {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5 text-[#9A7225]" />}
                <span>Dry-Run Check (No Post)</span>
              </button>

              <button
                type="button"
                disabled={!isAdmin || running || !confirmLivePost}
                onClick={() => handleRun('live_post')}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1C1915] hover:bg-[#332D25] text-[#F8F5EE] text-xs font-semibold disabled:opacity-45 transition-colors"
              >
                {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5 text-[#D99B32]" />}
                <span>{preview && preview.mediaType === mediaType ? 'Post Preview Live' : 'Generate & Live Test Post'}</span>
              </button>
            </div>
          </section>

          {/* Step-by-Step Result Trace */}
          {runResult && (
            <section className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  {runResult.ok ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className="text-sm font-semibold text-[#1C1915]">
                    {runResult.mode === 'dry_run'
                      ? runResult.ok
                        ? 'Dry-Run Passed'
                        : 'Dry-Run Failed'
                      : runResult.ok
                        ? 'Live Test Post Published'
                        : 'Live Test Post Failed'}
                  </span>
                </div>
                {runResult.remoteUrl && isSafeHttpsUrl(runResult.remoteUrl) && (
                  <a
                    href={runResult.remoteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <span>Open Live Post</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="space-y-2">
                {runResult.steps.map((st, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[#C6A45B]/20 bg-[#FAF7F1] text-xs"
                  >
                    {st.status === 'ok' && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />}
                    {st.status === 'warning' && <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />}
                    {st.status === 'error' && <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />}
                    {st.status === 'skipped' && <ShieldCheck className="h-4 w-4 text-[#9A7225] shrink-0 mt-0.5" />}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[#1C1915] flex items-center justify-between gap-2">
                        <span>{st.step}</span>
                        {st.durationMs !== undefined && (
                          <span className="font-mono text-[10px] text-[#6E6557]">{st.durationMs}ms</span>
                        )}
                      </div>
                      <div className="text-[#4A4236] break-words mt-0.5">{st.detail}</div>
                    </div>
                  </div>
                ))}
              </div>

              {runResult.formattedCopy.text && (
                <div className="space-y-1 pt-1">
                  <div className="text-[11px] font-medium text-[#6E6557]">
                    Final Formatted Post Copy ({runResult.formattedCopy.charCount}/{runResult.formattedCopy.charLimit} chars)
                  </div>
                  <pre className="whitespace-pre-wrap text-[11px] bg-[#F8F5EE] border border-[#C6A45B]/25 rounded-lg p-3 text-[#1C1915] font-sans max-h-40 overflow-y-auto">
                    {runResult.formattedCopy.text}
                  </pre>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Recent Test History */}
      {overview && overview.recentLogs.length > 0 && (
        <section className="bg-white border border-[#C6A45B]/35 rounded-xl p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#9A7225]">Recent Test History</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#C6A45B]/25 text-[#6E6557]">
                  <th className="py-2 pr-4 font-medium">Time</th>
                  <th className="py-2 pr-4 font-medium">Platform</th>
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 pr-4 font-medium">Format</th>
                  <th className="py-2 pr-4 font-medium">Result</th>
                  <th className="py-2 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6A45B]/15">
                {overview.recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-4 font-mono text-[11px] text-[#6E6557] whitespace-nowrap">{log.createdAt}</td>
                    <td className="py-2 pr-4 font-medium capitalize text-[#1C1915]">{log.platform}</td>
                    <td className="py-2 pr-4 text-[#4A4236]">
                      {log.action === 'TEST_POSTING_VERIFY'
                        ? 'Key Check'
                        : log.mode === 'live_post'
                          ? 'Live Post'
                          : 'Dry-Run'}
                    </td>
                    <td className="py-2 pr-4 capitalize text-[#4A4236]">{log.mediaType || '—'}</td>
                    <td className="py-2 pr-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium ${
                          log.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {log.ok ? 'OK' : 'Failed'}
                      </span>
                    </td>
                    <td className="py-2 text-[#4A4236] max-w-xs truncate">
                      {log.remoteUrl && isSafeHttpsUrl(log.remoteUrl) ? (
                        <a
                          href={log.remoteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#9A7225] hover:underline inline-flex items-center gap-1"
                        >
                          <span>View Post</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        log.error || log.remotePostId || '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
