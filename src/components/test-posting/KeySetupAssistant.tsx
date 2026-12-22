import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Wand2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

export type SocialPlatform = 'instagram' | 'facebook' | 'youtube' | 'twitter';

interface DiscoveredMetaPage {
  pageId: string;
  pageName: string;
  pageAccessToken: string;
  instagramAccount?: {
    igUserId: string;
    username: string;
    name: string;
  };
}

interface MetaDiscoverResponse {
  ok: boolean;
  upgradedToLongLived: boolean;
  upgradeNote?: string;
  tokenExpiresInDays?: number;
  grantedPermissions: string[];
  missingPermissions: string[];
  pages: DiscoveredMetaPage[];
  error?: string;
}

interface YouTubeOAuthUrlResponse {
  url: string;
  redirectUri: string;
}

interface YouTubeOAuthClaimResponse {
  claimed: boolean;
  ok?: boolean;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
  accountName?: string;
  handle?: string;
  savedToVault?: boolean;
  error?: string;
}

interface KeySetupAssistantProps {
  platform: SocialPlatform;
  isAdmin: boolean;
  callbackUrl: string;
  youtubeEnvConfigured: boolean;
  youtubeClientId: string;
  youtubeClientSecret: string;
  saveToVault: boolean;
  onApplyFacebookPage: (pageId: string, pageAccessToken: string, pageName: string) => void;
  onApplyInstagramAccount: (igUserId: string, accessToken: string, label: string) => void;
  onApplyYouTubeOAuth: (data: {
    clientId?: string;
    clientSecret?: string;
    refreshToken: string;
    accountName?: string;
    savedToVault?: boolean;
  }) => void;
}

interface PlatformGuide {
  title: string;
  badge: string;
  steps: string[];
  permissions?: string[];
  links: Array<{ label: string; url: string }>;
}

const GUIDES: Record<SocialPlatform, PlatformGuide> = {
  facebook: {
    title: 'How to get Facebook Page ID & Token',
    badge: 'Auto-Fetch Available',
    steps: [
      'Open Meta Developers and create (or select) a Business app.',
      'Open Graph API Explorer, pick your app, select "User Token", and add the permissions listed below.',
      'Click "Generate Access Token" and tick the Facebook Page(s) you manage.',
      'Paste that single User Access Token into the Auto-Fetch box below — we automatically pull your Page ID and Page Access Token.',
      'Tip: Also enter your Meta App ID & App Secret in the optional section to auto-upgrade to a long-lived Page token (so it does not expire in 1 hour).',
    ],
    permissions: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts'],
    links: [
      { label: 'Meta Developers Apps', url: 'https://developers.facebook.com/apps/' },
      { label: 'Graph API Explorer', url: 'https://developers.facebook.com/tools/explorer/' },
      { label: 'Access Token Debugger', url: 'https://developers.facebook.com/tools/debug/accesstoken/' },
    ],
  },
  instagram: {
    title: 'How to get Instagram Business ID & Token',
    badge: 'Auto-Fetch Available',
    steps: [
      'Make sure your Instagram account is a Business or Creator account linked to a Facebook Page.',
      'Open Graph API Explorer, select your Meta app, choose "User Token", and add the permissions listed below.',
      'Click "Generate Access Token" and select both your Facebook Page and linked Instagram account.',
      'Paste that single User Access Token into the Auto-Fetch box below — we automatically find your linked Instagram Business Account ID and token.',
      'Tip: Add your Meta App ID & App Secret below to automatically upgrade to a long-lived token.',
    ],
    permissions: ['pages_show_list', 'pages_read_engagement', 'instagram_basic', 'instagram_content_publish'],
    links: [
      { label: 'Meta Developers Apps', url: 'https://developers.facebook.com/apps/' },
      { label: 'Graph API Explorer', url: 'https://developers.facebook.com/tools/explorer/' },
      { label: 'Access Token Debugger', url: 'https://developers.facebook.com/tools/debug/accesstoken/' },
    ],
  },
  youtube: {
    title: 'How to get YouTube OAuth Keys',
    badge: 'Auto-Connect Available',
    steps: [
      'Open Google Cloud Console and enable "YouTube Data API v3" for your project.',
      'Configure the OAuth consent screen (External, add your Google account as a Test User while in testing mode).',
      'Go to Credentials → Create Credentials → OAuth client ID → Web application.',
      'Paste the Redirect URI shown below under "Authorized redirect URIs" and save.',
      'Copy the Client ID and Client Secret into the fields above, then click "Auto-Connect Google" below to fetch your Refresh Token automatically.',
    ],
    permissions: [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
    ],
    links: [
      { label: 'Google Cloud Credentials', url: 'https://console.cloud.google.com/apis/credentials' },
      { label: 'OAuth Playground (Backup)', url: 'https://developers.google.com/oauthplayground/' },
    ],
  },
  twitter: {
    title: 'How to get X (Twitter) API Keys',
    badge: 'Manual Setup Once',
    steps: [
      'Open the X Developer Portal and create a Project & App.',
      'Inside User Authentication Settings, enable OAuth 1.0a and set App Permissions to "Read and Write" (required for posting).',
      'Go to "Keys and tokens" and copy API Key and API Secret.',
      'Generate "Access Token and Secret" (re-generate them if you changed permissions to Read and Write afterwards).',
      'Paste all 4 keys above and tick "Also save these keys securely in the app vault" so you never need to enter them again.',
    ],
    permissions: ['OAuth 1.0a — Read and Write'],
    links: [
      { label: 'X Developer Portal', url: 'https://developer.x.com/en/portal/dashboard' },
    ],
  },
};

function isTrustedOAuthOrigin(origin: string): boolean {
  return typeof window !== 'undefined' && origin === window.location.origin;
}

export const KeySetupAssistant: React.FC<KeySetupAssistantProps> = ({
  platform,
  isAdmin,
  callbackUrl,
  youtubeEnvConfigured,
  youtubeClientId,
  youtubeClientSecret,
  saveToVault,
  onApplyFacebookPage,
  onApplyInstagramAccount,
  onApplyYouTubeOAuth,
}) => {
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [copiedPerms, setCopiedPerms] = useState(false);

  // Meta auto-discovery state (strictly in React memory)
  const [metaUserToken, setMetaUserToken] = useState('');
  const [metaAppId, setMetaAppId] = useState('');
  const [metaAppSecret, setMetaAppSecret] = useState('');
  const [showLongLivedOptions, setShowLongLivedOptions] = useState(false);
  const [showMetaToken, setShowMetaToken] = useState(false);
  const [showMetaSecret, setShowMetaSecret] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [metaResult, setMetaResult] = useState<MetaDiscoverResponse | null>(null);
  const [appliedLabel, setAppliedLabel] = useState<string | null>(null);

  // YouTube OAuth popup state
  const [ytConnecting, setYtConnecting] = useState(false);
  const [ytMessage, setYtMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const guide = GUIDES[platform];
  const effectiveRedirectUri =
    callbackUrl || (typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '');

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const claimYouTubeResult = useCallback(async () => {
    try {
      const res = await apiFetch<YouTubeOAuthClaimResponse>('/test-posting/youtube/oauth-claim', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (!res.claimed) return false;
      if (!res.ok || !res.refreshToken) {
        setYtMessage({ ok: false, text: res.error || 'Google authorization did not complete.' });
        return true;
      }
      onApplyYouTubeOAuth({
        clientId: res.clientId,
        clientSecret: res.clientSecret,
        refreshToken: res.refreshToken,
        accountName: res.accountName,
        savedToVault: res.savedToVault,
      });
      setYtMessage({
        ok: true,
        text: res.savedToVault
          ? `Connected ${res.accountName || 'YouTube channel'} — Refresh Token filled & saved to vault.`
          : `Connected ${res.accountName || 'YouTube channel'} — Refresh Token auto-filled above.`,
      });
      return true;
    } catch (err: any) {
      setYtMessage({ ok: false, text: err?.message || 'Could not retrieve YouTube OAuth result.' });
      return true;
    }
  }, [onApplyYouTubeOAuth]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.provider !== 'youtube') return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setYtConnecting(false);
        void claimYouTubeResult();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setYtConnecting(false);
        setYtMessage({ ok: false, text: String(event.data.error || 'Google authorization failed.') });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [claimYouTubeResult, stopPolling]);

  // Clear stale notices when switching platform
  useEffect(() => {
    setAppliedLabel(null);
    setYtMessage(null);
  }, [platform]);

  const handleCopy = async (text: string, which: 'uri' | 'perms') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'uri') {
        setCopiedUri(true);
        window.setTimeout(() => setCopiedUri(false), 1800);
      } else {
        setCopiedPerms(true);
        window.setTimeout(() => setCopiedPerms(false), 1800);
      }
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  const handleMetaDiscover = async () => {
    setAppliedLabel(null);
    setMetaResult(null);
    setDiscovering(true);
    try {
      const res = await apiFetch<MetaDiscoverResponse>('/test-posting/meta-discover', {
        method: 'POST',
        body: JSON.stringify({
          userAccessToken: metaUserToken.trim(),
          appId: metaAppId.trim() || undefined,
          appSecret: metaAppSecret.trim() || undefined,
        }),
      });
      setMetaResult(res);
    } catch (err: any) {
      setMetaResult({
        ok: false,
        upgradedToLongLived: false,
        grantedPermissions: [],
        missingPermissions: [],
        pages: [],
        error: err?.message || 'Failed to fetch accounts from Meta.',
      });
    } finally {
      setDiscovering(false);
    }
  };

  const handleYouTubeConnect = async () => {
    setYtMessage(null);
    setYtConnecting(true);
    try {
      const res = await apiFetch<YouTubeOAuthUrlResponse>('/test-posting/youtube/oauth-url', {
        method: 'POST',
        body: JSON.stringify({
          clientId: youtubeClientId.trim() || undefined,
          clientSecret: youtubeClientSecret.trim() || undefined,
          saveToVault,
        }),
      });
      // Open Google's authorization URL directly in the popup (never a container route)
      const popup = window.open(res.url, 'youtube_oauth_popup', 'width=600,height=700');
      if (!popup) {
        setYtConnecting(false);
        setYtMessage({
          ok: false,
          text: 'Please allow popups for this site so Google sign-in can open.',
        });
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setYtConnecting(false);
        // Re-check server-side handoff in case COOP severed window.opener
        void claimYouTubeResult();
      }, 500);
    } catch (err: any) {
      setYtConnecting(false);
      setYtMessage({
        ok: false,
        text: err?.message || 'Could not start Google authorization.',
      });
    }
  };

  const isMeta = platform === 'facebook' || platform === 'instagram';

  return (
    <div className="space-y-3 pt-1 border-t border-[#C6A45B]/20">
      {/* Auto-Fetch Keys Panel */}
      {isMeta && (
        <div className="rounded-lg border border-[#C6A45B]/35 bg-[#FAF7F1] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1C1915]">
              <Wand2 className="h-3.5 w-3.5 text-[#9A7225]" />
              <span>Auto-Fetch {platform === 'instagram' ? 'IG Account ID' : 'Page ID'} &amp; Token</span>
            </div>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
              1 Token Shortcut
            </span>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-[#4A4236]">
              Paste 1 Meta User Access Token (from Graph API Explorer)
            </label>
            <div className="relative">
              <input
                type={showMetaToken ? 'text' : 'password'}
                value={metaUserToken}
                onChange={(e) => setMetaUserToken(e.target.value)}
                placeholder="EAAGm0PX4ZCps..."
                autoComplete="off"
                spellCheck={false}
                className="w-full px-3 py-1.5 pr-8 rounded-lg bg-white border border-[#C6A45B]/40 text-xs font-mono text-[#1C1915] focus:outline-none focus:border-[#9A7225]"
              />
              <button
                type="button"
                onClick={() => setShowMetaToken((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6E6557] hover:text-[#1C1915]"
                aria-label={showMetaToken ? 'Hide Meta user token' : 'Show Meta user token'}
              >
                {showMetaToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowLongLivedOptions((v) => !v)}
            className="flex items-center gap-1 text-[10px] font-medium text-[#9A7225] hover:underline"
          >
            {showLongLivedOptions ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            <span>Optional: Auto-upgrade to long-lived token (App ID + App Secret)</span>
          </button>

          {showLongLivedOptions && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={metaAppId}
                onChange={(e) => setMetaAppId(e.target.value)}
                placeholder="Meta App ID"
                autoComplete="off"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#C6A45B]/40 text-[11px] font-mono text-[#1C1915]"
              />
              <div className="relative">
                <input
                  type={showMetaSecret ? 'text' : 'password'}
                  value={metaAppSecret}
                  onChange={(e) => setMetaAppSecret(e.target.value)}
                  placeholder="App Secret"
                  autoComplete="off"
                  className="w-full px-2.5 py-1.5 pr-7 rounded-lg bg-white border border-[#C6A45B]/40 text-[11px] font-mono text-[#1C1915]"
                />
                <button
                  type="button"
                  onClick={() => setShowMetaSecret((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6E6557]"
                  aria-label={showMetaSecret ? 'Hide app secret' : 'Show app secret'}
                >
                  {showMetaSecret ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!isAdmin || discovering || metaUserToken.trim().length < 10}
            onClick={handleMetaDiscover}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1915] hover:bg-[#332D25] text-[#F8F5EE] text-[11px] font-semibold disabled:opacity-45 transition-colors"
          >
            {discovering ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5 text-[#D99B32]" />}
            <span>Auto-Fetch Pages &amp; IG Accounts</span>
          </button>

          {metaResult && !metaResult.ok && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-800 flex items-start gap-1.5">
              <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{metaResult.error || 'Could not discover accounts.'}</span>
            </div>
          )}

          {metaResult?.ok && (
            <div className="space-y-2">
              {metaResult.upgradeNote && (
                <div
                  className={`text-[10px] px-2 py-1.5 rounded border ${
                    metaResult.upgradedToLongLived
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {metaResult.upgradeNote}
                </div>
              )}

              {metaResult.missingPermissions.length > 0 && (
                <div className="text-[10px] px-2 py-1.5 rounded border bg-amber-50 border-amber-200 text-amber-800 flex items-start gap-1.5">
                  <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                  <span>
                    Missing permissions: <span className="font-mono">{metaResult.missingPermissions.join(', ')}</span>
                  </span>
                </div>
              )}

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {metaResult.pages.map((page) => (
                  <div
                    key={page.pageId}
                    className="p-2 rounded-lg bg-white border border-[#C6A45B]/30 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1C1915] truncate">{page.pageName}</div>
                      <div className="text-[10px] text-[#6E6557] font-mono truncate">
                        Page ID: {page.pageId}
                      </div>
                      {page.instagramAccount ? (
                        <div className="text-[10px] text-emerald-700 font-mono truncate">
                          IG: {page.instagramAccount.username ? `@${page.instagramAccount.username}` : page.instagramAccount.igUserId}
                        </div>
                      ) : platform === 'instagram' ? (
                        <div className="text-[10px] text-amber-700">No linked IG Business account</div>
                      ) : null}
                    </div>

                    {platform === 'facebook' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyFacebookPage(page.pageId, page.pageAccessToken, page.pageName);
                          setAppliedLabel(`Filled Facebook Page: ${page.pageName}`);
                        }}
                        className="shrink-0 px-2.5 py-1 rounded bg-[#EFE9DC] hover:bg-[#E5DCC7] border border-[#C6A45B]/50 font-semibold text-[#1C1915]"
                      >
                        Use Page
                      </button>
                    ) : page.instagramAccount ? (
                      <button
                        type="button"
                        onClick={() => {
                          const label = page.instagramAccount!.username
                            ? `@${page.instagramAccount!.username}`
                            : page.instagramAccount!.name;
                          onApplyInstagramAccount(
                            page.instagramAccount!.igUserId,
                            page.pageAccessToken,
                            label
                          );
                          setAppliedLabel(`Filled Instagram: ${label}`);
                        }}
                        className="shrink-0 px-2.5 py-1 rounded bg-[#EFE9DC] hover:bg-[#E5DCC7] border border-[#C6A45B]/50 font-semibold text-[#1C1915]"
                      >
                        Use IG
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>

              {appliedLabel && (
                <div className="text-[11px] text-emerald-700 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{appliedLabel}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {platform === 'youtube' && (
        <div className="rounded-lg border border-[#C6A45B]/35 bg-[#FAF7F1] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1C1915]">
              <Wand2 className="h-3.5 w-3.5 text-[#9A7225]" />
              <span>Auto-Get Refresh Token (Google Sign-In)</span>
            </div>
            {youtubeEnvConfigured && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                Server Keys Ready
              </span>
            )}
          </div>

          <p className="text-[11px] text-[#4A4236]">
            {youtubeEnvConfigured
              ? 'Click below to sign in with Google and auto-fetch your YouTube Refresh Token (uses server credentials or any Client ID/Secret entered above).'
              : 'Enter your Google OAuth Client ID and Client Secret above, add the Redirect URI below in Google Cloud Console, then click to auto-fetch your Refresh Token.'}
          </p>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              readOnly
              value={effectiveRedirectUri}
              className="flex-1 min-w-0 px-2 py-1 rounded bg-white border border-[#C6A45B]/35 text-[10px] font-mono text-[#4A4236]"
              aria-label="OAuth Redirect URI"
            />
            <button
              type="button"
              onClick={() => handleCopy(effectiveRedirectUri, 'uri')}
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-[#C6A45B]/45 text-[10px] font-semibold text-[#1C1915] hover:bg-[#EFE9DC]"
            >
              {copiedUri ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              <span>{copiedUri ? 'Copied' : 'Copy URI'}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={!isAdmin || ytConnecting || (!youtubeEnvConfigured && (!youtubeClientId.trim() || !youtubeClientSecret.trim()))}
            onClick={handleYouTubeConnect}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1915] hover:bg-[#332D25] text-[#F8F5EE] text-[11px] font-semibold disabled:opacity-45 transition-colors"
          >
            {ytConnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5 text-[#D99B32]" />}
            <span>{ytConnecting ? 'Waiting for Google Sign-In...' : 'Auto-Connect Google (Get Refresh Token)'}</span>
          </button>

          {ytMessage && (
            <div
              className={`p-2 rounded-lg border text-[11px] flex items-start gap-1.5 ${
                ytMessage.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {ytMessage.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              )}
              <span>{ytMessage.text}</span>
            </div>
          )}
        </div>
      )}

      {platform === 'twitter' && (
        <div className="rounded-lg border border-[#C6A45B]/30 bg-[#FAF7F1] p-2.5 text-[11px] text-[#4A4236] flex items-start gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-[#9A7225] shrink-0 mt-0.5" />
          <span>
            X (Twitter) does not offer a single-token auto-fetch shortcut for OAuth 1.0a keys. Generate the 4 keys once in the X Developer Portal with <strong>Read and Write</strong> permissions, then save them securely to the app vault.
          </span>
        </div>
      )}

      {/* Collapsible Step-by-Step Guide */}
      <div className="rounded-lg border border-[#C6A45B]/30 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setGuideOpen((o) => !o)}
          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#FAF7F1] transition-colors"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1C1915]">
            <BookOpen className="h-3.5 w-3.5 text-[#9A7225]" />
            <span>{guide.title}</span>
          </span>
          {guideOpen ? (
            <ChevronUp className="h-3.5 w-3.5 text-[#6E6557]" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-[#6E6557]" />
          )}
        </button>

        {guideOpen && (
          <div className="px-3 pb-3 pt-1 border-t border-[#C6A45B]/15 space-y-2.5 text-[11px] text-[#4A4236]">
            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              {guide.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>

            {guide.permissions && guide.permissions.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#1C1915] text-[10px] uppercase tracking-wide">
                    Required Permissions / Scopes
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(guide.permissions!.join(' '), 'perms')}
                    className="inline-flex items-center gap-1 text-[10px] text-[#9A7225] hover:underline"
                  >
                    {copiedPerms ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedPerms ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {guide.permissions.map((perm) => (
                    <code
                      key={perm}
                      className="px-1.5 py-0.5 rounded bg-[#F8F5EE] border border-[#C6A45B]/30 text-[10px] text-[#1C1915] font-mono break-all"
                    >
                      {perm}
                    </code>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-0.5">
              {guide.links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EFE9DC] hover:bg-[#E5DCC7] border border-[#C6A45B]/45 text-[10px] font-semibold text-[#1C1915]"
                >
                  <span>{link.label}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
