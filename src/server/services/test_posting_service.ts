import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import type { AppDb } from '../db/app_db';
import { config } from '../config';
import { signPublicAssetToken, signPublicMediaToken } from '../core/crypto_vault';
import {
  buildOAuth1Header,
  formatCompliantPostCopy,
  listPublicSocialAccounts,
  PLATFORM_POLICIES,
  resolvePlatformCredentials,
  saveSocialAccountConfig,
  type SocialPlatform,
} from '../engines/social_publisher';
import { getCarouselSlidePath } from '../engines/carousel_engine';
import { listBrandGroups } from './autopilot_service';
import { runBrandTestGeneration, type BrandTestResponse } from './brand_test_service';
import type { BrandContentTopic } from '../../shared/brandIsolation';
import type { VideoFormat } from '../engines/video_engine';
import { getRedirectUri } from '../core/oauth_helpers';

export interface DiscoveredMetaAccount {
  pageId: string;
  pageName: string;
  pageAccessToken: string;
  instagramAccount?: {
    igUserId: string;
    username: string;
    name: string;
  };
}

export interface MetaDiscoverResult {
  ok: boolean;
  upgradedToLongLived: boolean;
  upgradeNote?: string;
  tokenExpiresInDays?: number;
  grantedPermissions: string[];
  missingPermissions: string[];
  pages: DiscoveredMetaAccount[];
  error?: string;
}

export type TestPostingMediaType = 'image' | 'carousel' | 'video';

export interface TestPostingStep {
  step: string;
  status: 'ok' | 'warning' | 'error' | 'skipped';
  detail: string;
  durationMs?: number;
}

export interface TestPostingCredentialsInput {
  // Instagram
  igUserId?: string;
  accessToken?: string;
  // Facebook
  pageId?: string;
  pageAccessToken?: string;
  // YouTube
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  privacyStatus?: 'unlisted' | 'private' | 'public';
  // X / Twitter
  apiKey?: string;
  apiSecret?: string;
  accessTokenSecret?: string;
}

export interface TestPostingVerifyResult {
  ok: boolean;
  platform: SocialPlatform;
  credentialSource: 'custom' | 'saved';
  accountName?: string;
  handle?: string;
  details: string;
  warnings: string[];
  latencyMs: number;
}

export interface TestPostingRunInput {
  mode: 'dry_run' | 'live_post';
  platform: SocialPlatform;
  credentialSource: 'custom' | 'saved';
  credentials?: TestPostingCredentialsInput;
  saveToVault?: boolean;
  mediaType: TestPostingMediaType;
  brandGroupId: number;
  contentType?: BrandContentTopic;
  language?: 'hi' | 'en';
  signOrNumber?: string;
  format?: '4:5' | '1:1' | '16:9' | 'vertical' | 'landscape' | 'square';
  date?: string;
  locationId?: string;
  existingMedia?: {
    renderJobId?: string;
    deckKey?: string;
    slideCount?: number;
    mediaType: TestPostingMediaType;
  };
  customTitle?: string;
  customCaption?: string;
  customDescription?: string;
  customHashtags?: string;
  userId?: number;
}

export interface TestPostingRunResult {
  ok: boolean;
  mode: 'dry_run' | 'live_post';
  platform: SocialPlatform;
  mediaType: TestPostingMediaType;
  steps: TestPostingStep[];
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
  generated?: BrandTestResponse;
  mediaSummary?: {
    deckKey?: string | null;
    renderJobId?: string | null;
    fileCount: number;
    slidesToUpload: number;
  };
  savedToVault?: boolean;
}

function isPublicHttpsUrl(raw: string): boolean {
  if (!raw || !raw.startsWith('https://')) return false;
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '::1' && !host.endsWith('.local');
  } catch {
    return false;
  }
}

function normalizeCreds(raw?: TestPostingCredentialsInput): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && v.trim().length > 0) {
      out[k] = v.trim();
    }
  }
  return out;
}

async function resolveEffectiveCredentials(
  db: AppDb,
  platform: SocialPlatform,
  source: 'custom' | 'saved',
  custom?: TestPostingCredentialsInput
): Promise<{ creds: Record<string, string> | null; source: 'custom' | 'saved'; missingFields: string[] }> {
  const creds = source === 'saved' ? (await resolvePlatformCredentials(db, platform)).creds : normalizeCreds(custom);
  if (!creds) {
    return {
      creds: null,
      source,
      missingFields: getRequiredCredentialFields(platform),
    };
  }
  const missingFields = getRequiredCredentialFields(platform).filter((k) => {
    if (platform === 'instagram' && k === 'accessToken') {
      return !creds.accessToken?.trim() && !creds.pageAccessToken?.trim();
    }
    return !creds[k]?.trim();
  });
  return { creds, source, missingFields };
}

function getRequiredCredentialFields(platform: SocialPlatform): string[] {
  switch (platform) {
    case 'instagram':
      return ['igUserId', 'accessToken'];
    case 'facebook':
      return ['pageId', 'pageAccessToken'];
    case 'youtube':
      return ['clientId', 'clientSecret', 'refreshToken'];
    case 'twitter':
      return ['apiKey', 'apiSecret', 'accessToken', 'accessTokenSecret'];
  }
}

function resolveSafeRenderPath(rawPath: string | null | undefined): string | null {
  if (!rawPath) return null;
  const resolved = path.resolve(rawPath);
  const allowedBase = path.resolve(config.storageDir) + path.sep;
  if (!resolved.startsWith(allowedBase)) return null;
  return fs.existsSync(resolved) ? resolved : null;
}

async function resolveCarouselSlidePaths(db: AppDb, deckKey: string, expectedMax = 10): Promise<string[]> {
  const paths: string[] = [];
  const baseDir = path.resolve(config.carouselsDir) + path.sep;
  for (let i = 1; i <= expectedMax; i++) {
    const p = await getCarouselSlidePath(db, deckKey, i);
    if (!p) break;
    const resolved = path.resolve(p);
    if (resolved.startsWith(baseDir) && fs.existsSync(resolved)) {
      paths.push(resolved);
    }
  }
  return paths;
}

function buildPublicCarouselSlideUrl(deckKey: string, slideIndex: number): string {
  const exp = Math.floor(Date.now() / 1000) + 1800;
  const relKey = `${deckKey}/${slideIndex}`;
  const sig = signPublicAssetToken(relKey, exp);
  return `${config.appUrl}/api/v1/public-media/carousel/${encodeURIComponent(deckKey)}/${slideIndex}?exp=${exp}&sig=${sig}`;
}

async function pollIgContainerReady(creationId: string, token: string): Promise<void> {
  for (let i = 0; i < 18; i++) {
    await new Promise((r) => setTimeout(r, 2500));
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(token)}`
    );
    const json = (await res.json().catch(() => ({}))) as { status_code?: string; status?: string };
    if (json.status_code === 'FINISHED') return;
    if (json.status_code === 'ERROR') {
      throw new Error(`Instagram container processing error: ${json.status || 'ERROR'}`);
    }
  }
  throw new Error('Instagram container processing timed out after 45s.');
}

async function waitForVideoRenderJob(
  db: AppDb,
  jobId: string,
  timeoutMs = 150_000
): Promise<{ outputPath: string; format: string }> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const row = await db.get<{ status: string; output_path: string | null; error_message: string | null; format: string }>(
      'SELECT status, output_path, error_message, format FROM render_jobs WHERE job_id = ?',
      jobId
    );
    if (!row) {
      throw new Error(`Render job ${jobId} was not found.`);
    }
    if (row.status === 'COMPLETED') {
      const safe = resolveSafeRenderPath(row.output_path);
      if (!safe) {
        throw new Error(`Rendered video file missing on disk for job ${jobId}.`);
      }
      return { outputPath: safe, format: row.format || 'vertical' };
    }
    if (row.status === 'FAILED') {
      throw new Error(row.error_message || `Video render failed for job ${jobId}.`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Video render timed out for job ${jobId}. Try generating the preview first, then click Post.`);
}

export async function getTestPostingOverview(db: AppDb) {
  const savedAccounts = await listPublicSocialAccounts(db);
  const brandGroups = (await listBrandGroups(db)).map((b) => ({
    id: b.id,
    name: b.name,
    groupKey: b.groupKey,
    languageScope: b.languageScope,
    contentTypes: b.contentTypes,
    isEnabled: b.isEnabled,
  }));
  const recentRows = await db.all<{ id: number; action: string; resource_id: string | null; metadata: string | null; created_at: string }>(
    `SELECT id, action, resource_id, metadata, created_at
     FROM audit_logs
     WHERE action IN ('TEST_POSTING_VERIFY', 'TEST_POSTING_RUN')
     ORDER BY id DESC
     LIMIT 20`
  );

  const recentLogs = recentRows.map((r) => {
    let meta: Record<string, unknown> = {};
    try {
      meta = JSON.parse(r.metadata || '{}') as Record<string, unknown>;
    } catch {
      meta = {};
    }
    return {
      id: r.id,
      action: r.action,
      platform: r.resource_id || String(meta.platform || ''),
      createdAt: r.created_at,
      mode: meta.mode ? String(meta.mode) : undefined,
      mediaType: meta.mediaType ? String(meta.mediaType) : undefined,
      ok: Boolean(meta.ok),
      remotePostId: meta.remotePostId ? String(meta.remotePostId) : undefined,
      remoteUrl: meta.remoteUrl ? String(meta.remoteUrl) : undefined,
      error: meta.error ? String(meta.error) : undefined,
    };
  });

  return {
    savedAccounts,
    brandGroups,
    policies: PLATFORM_POLICIES,
    appUrl: config.appUrl || '',
    appUrlIsPublicHttps: isPublicHttpsUrl(config.appUrl),
    callbackUrl: getRedirectUri('/auth/callback'),
    oauthConfigured: {
      youtubeEnv: Boolean(process.env['YOUTUBE_CLIENT_ID'] && process.env['YOUTUBE_CLIENT_SECRET']),
    },
    recentLogs,
  };
}

const META_RECOMMENDED_PERMISSIONS = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
  'instagram_basic',
  'instagram_content_publish',
];

export async function discoverMetaAccounts(params: {
  userAccessToken: string;
  appId?: string;
  appSecret?: string;
}): Promise<MetaDiscoverResult> {
  let effectiveUserToken = params.userAccessToken.trim();
  let upgradedToLongLived = false;
  let upgradeNote: string | undefined;
  let tokenExpiresInDays: number | undefined;

  if (!effectiveUserToken) {
    return {
      ok: false,
      upgradedToLongLived: false,
      grantedPermissions: [],
      missingPermissions: META_RECOMMENDED_PERMISSIONS,
      pages: [],
      error: 'Please paste a Meta User Access Token first.',
    };
  }

  // Optional: Upgrade short-lived user token to a 60-day long-lived user token
  // so the Page Access Tokens returned by /me/accounts do not expire after 1 hour.
  const appId = params.appId?.trim();
  const appSecret = params.appSecret?.trim();
  if (appId && appSecret) {
    try {
      const exParams = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: appId,
        client_secret: appSecret,
        fb_exchange_token: effectiveUserToken,
      });
      const exRes = await fetch(`https://graph.facebook.com/v21.0/oauth/access_token?${exParams.toString()}`);
      const exJson = (await exRes.json().catch(() => ({}))) as {
        access_token?: string;
        expires_in?: number;
        error?: { message?: string };
      };
      if (exRes.ok && exJson.access_token) {
        effectiveUserToken = exJson.access_token;
        upgradedToLongLived = true;
        if (typeof exJson.expires_in === 'number' && exJson.expires_in > 0) {
          tokenExpiresInDays = Math.round(exJson.expires_in / 86400);
        }
        upgradeNote = tokenExpiresInDays
          ? `Upgraded to a ~${tokenExpiresInDays}-day user token; fetched Page tokens are long-lived.`
          : 'Upgraded to a long-lived user token; fetched Page tokens are long-lived.';
      } else {
        upgradeNote = `Long-lived upgrade skipped (${exJson.error?.message || 'check App ID & App Secret'}). Proceeding with the entered token.`;
      }
    } catch {
      upgradeNote = 'Long-lived upgrade could not be completed. Proceeding with the entered token.';
    }
  } else if (appId || appSecret) {
    upgradeNote = 'Provide both Meta App ID and App Secret together if you want automatic long-lived token exchange.';
  }

  try {
    const accountsParams = new URLSearchParams({
      fields: 'id,name,access_token,instagram_business_account{id,username,name}',
      limit: '50',
      access_token: effectiveUserToken,
    });
    const accRes = await fetch(`https://graph.facebook.com/v21.0/me/accounts?${accountsParams.toString()}`);
    const accJson = (await accRes.json().catch(() => ({}))) as {
      data?: Array<{
        id?: string;
        name?: string;
        access_token?: string;
        instagram_business_account?: { id?: string; username?: string; name?: string };
      }>;
      error?: { message?: string };
    };
    if (!accRes.ok || !Array.isArray(accJson.data)) {
      throw new Error(accJson.error?.message || 'Meta rejected the User Access Token. Check that it is valid and has pages_show_list.');
    }

    const pages: DiscoveredMetaAccount[] = accJson.data
      .filter((p) => Boolean(p.id && p.access_token))
      .map((p) => ({
        pageId: String(p.id),
        pageName: String(p.name || `Page ${p.id}`),
        pageAccessToken: String(p.access_token),
        instagramAccount: p.instagram_business_account?.id
          ? {
              igUserId: String(p.instagram_business_account.id),
              username: String(p.instagram_business_account.username || ''),
              name: String(p.instagram_business_account.name || p.instagram_business_account.username || 'Instagram Business'),
            }
          : undefined,
      }));

    // Non-fatal permission check to help the user spot missing scopes quickly
    let grantedPermissions: string[] = [];
    try {
      const permRes = await fetch(
        `https://graph.facebook.com/v21.0/me/permissions?access_token=${encodeURIComponent(effectiveUserToken)}`
      );
      const permJson = (await permRes.json().catch(() => ({}))) as {
        data?: Array<{ permission?: string; status?: string }>;
      };
      if (permRes.ok && Array.isArray(permJson.data)) {
        grantedPermissions = permJson.data
          .filter((item) => item.status === 'granted' && item.permission)
          .map((item) => String(item.permission));
      }
    } catch {
      grantedPermissions = [];
    }

    const missingPermissions = grantedPermissions.length
      ? META_RECOMMENDED_PERMISSIONS.filter((perm) => !grantedPermissions.includes(perm))
      : [];

    if (!pages.length) {
      return {
        ok: false,
        upgradedToLongLived,
        upgradeNote,
        tokenExpiresInDays,
        grantedPermissions,
        missingPermissions,
        pages: [],
        error:
          'No Facebook Pages were returned for this token. Make sure you selected at least one Page in Graph API Explorer and included pages_show_list.',
      };
    }

    return {
      ok: true,
      upgradedToLongLived,
      upgradeNote,
      tokenExpiresInDays,
      grantedPermissions,
      missingPermissions,
      pages,
    };
  } catch (err) {
    return {
      ok: false,
      upgradedToLongLived,
      upgradeNote,
      tokenExpiresInDays,
      grantedPermissions: [],
      missingPermissions: [],
      pages: [],
      error: err instanceof Error ? err.message : 'Failed to fetch Facebook Pages and Instagram accounts from Meta.',
    };
  }
}

export async function verifyTestPostingCredentials(
  db: AppDb,
  params: {
    platform: SocialPlatform;
    credentialSource: 'custom' | 'saved';
    credentials?: TestPostingCredentialsInput;
  }
): Promise<TestPostingVerifyResult> {
  const started = Date.now();
  const warnings: string[] = [];
  const resolved = await resolveEffectiveCredentials(db, params.platform, params.credentialSource, params.credentials);

  if (!resolved.creds || resolved.missingFields.length > 0) {
    return {
      ok: false,
      platform: params.platform,
      credentialSource: params.credentialSource,
      details:
        params.credentialSource === 'saved'
          ? `No complete saved credentials found for ${params.platform}. Missing: ${resolved.missingFields.join(', ')}.`
          : `Please fill in all required fields for ${params.platform}: ${resolved.missingFields.join(', ')}.`,
      warnings,
      latencyMs: Date.now() - started,
    };
  }

  const creds = resolved.creds;
  try {
    if (params.platform === 'youtube') {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          refresh_token: creds.refreshToken,
          grant_type: 'refresh_token',
        }),
      });
      const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string; error_description?: string; error?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(tokenJson.error_description || tokenJson.error || 'Google OAuth refresh token was rejected.');
      }
      const chanRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const chanJson = (await chanRes.json().catch(() => ({}))) as {
        items?: Array<{ snippet?: { title?: string; customUrl?: string } }>;
        error?: { message?: string };
      };
      if (!chanRes.ok || !chanJson.items?.length) {
        throw new Error(chanJson.error?.message || 'Connected to Google, but no YouTube channel was returned for this token.');
      }
      const title = chanJson.items[0].snippet?.title || 'YouTube Channel';
      const customUrl = chanJson.items[0].snippet?.customUrl || '';
      warnings.push('YouTube API accepts videos only (not images or carousels).');
      return {
        ok: true,
        platform: 'youtube',
        credentialSource: params.credentialSource,
        accountName: title,
        handle: customUrl || title,
        details: `Connected to YouTube channel: ${title}`,
        warnings,
        latencyMs: Date.now() - started,
      };
    }

    if (params.platform === 'facebook') {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(creds.pageId)}?fields=id,name&access_token=${encodeURIComponent(creds.pageAccessToken)}`
      );
      const data = (await res.json().catch(() => ({}))) as { id?: string; name?: string; error?: { message?: string } };
      if (!res.ok || !data.id) {
        throw new Error(data.error?.message || 'Facebook Page ID or Access Token was rejected.');
      }
      return {
        ok: true,
        platform: 'facebook',
        credentialSource: params.credentialSource,
        accountName: data.name || `Page ${data.id}`,
        handle: data.name || data.id,
        details: `Connected to Facebook Page: ${data.name || data.id}`,
        warnings,
        latencyMs: Date.now() - started,
      };
    }

    if (params.platform === 'instagram') {
      const igToken = creds.accessToken || creds.pageAccessToken || '';
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(creds.igUserId)}?fields=id,username,name&access_token=${encodeURIComponent(igToken)}`
      );
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        username?: string;
        name?: string;
        error?: { message?: string };
      };
      if (!res.ok || !data.id) {
        throw new Error(data.error?.message || 'Instagram Business Account ID or Access Token was rejected.');
      }
      if (!isPublicHttpsUrl(config.appUrl)) {
        warnings.push(
          'Live Instagram publishing requires APP_URL to be a public HTTPS URL so Meta servers can pull generated media files.'
        );
      }
      const handle = data.username ? `@${data.username}` : `IG ${data.id}`;
      return {
        ok: true,
        platform: 'instagram',
        credentialSource: params.credentialSource,
        accountName: data.name || handle,
        handle,
        details: `Connected to Instagram Business account: ${handle}`,
        warnings,
        latencyMs: Date.now() - started,
      };
    }

    // X / Twitter
    const url = 'https://api.twitter.com/2/users/me';
    const authHeader = buildOAuth1Header({
      method: 'GET',
      url,
      apiKey: creds.apiKey,
      apiSecret: creds.apiSecret,
      accessToken: creds.accessToken,
      accessTokenSecret: creds.accessTokenSecret,
    });
    const res = await fetch(url, { headers: { Authorization: authHeader } });
    const data = (await res.json().catch(() => ({}))) as { data?: { username?: string; name?: string }; detail?: string; title?: string };
    if (!res.ok || !data.data?.username) {
      throw new Error(data.detail || data.title || 'X (Twitter) OAuth 1.0a credentials were rejected.');
    }
    const handle = `@${data.data.username}`;
    warnings.push('X (Twitter) limits posts to 270 chars, 3 hashtags, and up to 4 carousel images.');
    return {
      ok: true,
      platform: 'twitter',
      credentialSource: params.credentialSource,
      accountName: data.data.name || handle,
      handle,
      details: `Connected to X account: ${handle}`,
      warnings,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      ok: false,
      platform: params.platform,
      credentialSource: params.credentialSource,
      details: err instanceof Error ? err.message : String(err),
      warnings,
      latencyMs: Date.now() - started,
    };
  }
}

function buildComposedCopyBody(caption: string, description: string, platform: SocialPlatform): string {
  const cleanCap = caption.trim();
  const cleanDesc = description.trim();
  if (!cleanDesc || cleanDesc === cleanCap) return cleanCap;
  if (platform === 'youtube') {
    return cleanCap ? `${cleanCap}\n\n${cleanDesc}` : cleanDesc;
  }
  if (platform === 'facebook' || platform === 'instagram') {
    return cleanCap ? `${cleanCap}\n\n${cleanDesc}` : cleanDesc;
  }
  // X/Twitter is strict 270 chars, keep concise caption
  return cleanCap || cleanDesc;
}

async function publishDirectWithCreds(params: {
  platform: SocialPlatform;
  creds: Record<string, string>;
  mediaType: TestPostingMediaType;
  title: string;
  formattedText: string;
  hashtagsUsed: string[];
  mediaPaths: string[];
  format: string;
  jobOrDeckKey: string;
}): Promise<{ remotePostId: string; remoteUrl: string }> {
  const { platform, creds, mediaType, title, formattedText, hashtagsUsed, mediaPaths, format, jobOrDeckKey } = params;

  if (platform === 'instagram') {
    if (!isPublicHttpsUrl(config.appUrl)) {
      throw new Error(
        'Instagram Graph API requires a public HTTPS APP_URL so Meta servers can pull generated media files. Set APP_URL in your deployment environment first.'
      );
    }
    const igId = creds.igUserId;
    const token = creds.accessToken || creds.pageAccessToken || '';

    if (mediaType === 'video') {
      const exp = Math.floor(Date.now() / 1000) + 1800;
      const sig = signPublicMediaToken(jobOrDeckKey, exp);
      const videoUrl = `${config.appUrl}/api/v1/public-media/${encodeURIComponent(jobOrDeckKey)}?exp=${exp}&sig=${sig}`;
      const createRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          media_type: 'REELS',
          video_url: videoUrl,
          caption: formattedText,
          share_to_feed: 'true',
          access_token: token,
        }),
      });
      const createJson = (await createRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!createRes.ok || !createJson.id) throw new Error(createJson.error?.message || 'Instagram Reels container failed.');
      await pollIgContainerReady(createJson.id, token);
      const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ creation_id: createJson.id, access_token: token }),
      });
      const pubJson = (await pubRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!pubRes.ok || !pubJson.id) throw new Error(pubJson.error?.message || 'Instagram Reels publish failed.');
      return { remotePostId: pubJson.id, remoteUrl: `https://www.instagram.com/reel/${pubJson.id}/` };
    }

    if (mediaType === 'image') {
      const imageUrl = buildPublicCarouselSlideUrl(jobOrDeckKey, 1);
      const createRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ image_url: imageUrl, caption: formattedText, access_token: token }),
      });
      const createJson = (await createRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!createRes.ok || !createJson.id) throw new Error(createJson.error?.message || 'Instagram Image container failed.');
      await pollIgContainerReady(createJson.id, token);
      const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ creation_id: createJson.id, access_token: token }),
      });
      const pubJson = (await pubRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!pubRes.ok || !pubJson.id) throw new Error(pubJson.error?.message || 'Instagram Image publish failed.');
      return { remotePostId: pubJson.id, remoteUrl: `https://www.instagram.com/p/${pubJson.id}/` };
    }

    // Instagram Carousel (2-10 PNG slides)
    const slideCount = Math.min(10, mediaPaths.length);
    if (slideCount < 2) {
      throw new Error('Instagram carousels require at least 2 slides.');
    }
    const childIds: string[] = [];
    for (let i = 1; i <= slideCount; i++) {
      const imageUrl = buildPublicCarouselSlideUrl(jobOrDeckKey, i);
      const childRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ image_url: imageUrl, is_carousel_item: 'true', access_token: token }),
      });
      const childJson = (await childRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!childRes.ok || !childJson.id) throw new Error(childJson.error?.message || `Instagram carousel slide ${i} failed.`);
      childIds.push(childJson.id);
    }
    const parentRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        caption: formattedText,
        access_token: token,
      }),
    });
    const parentJson = (await parentRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!parentRes.ok || !parentJson.id) throw new Error(parentJson.error?.message || 'Instagram carousel container failed.');
    await pollIgContainerReady(parentJson.id, token);
    const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ creation_id: parentJson.id, access_token: token }),
    });
    const pubJson = (await pubRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || !pubJson.id) throw new Error(pubJson.error?.message || 'Instagram carousel publish failed.');
    return { remotePostId: pubJson.id, remoteUrl: `https://www.instagram.com/p/${pubJson.id}/` };
  }

  if (platform === 'facebook') {
    const pageId = creds.pageId;
    const token = creds.pageAccessToken;

    if (mediaType === 'video') {
      const videoBlob = await fs.openAsBlob(mediaPaths[0], { type: 'video/mp4' });
      const fd = new FormData();
      fd.append('access_token', token);
      fd.append('title', title.slice(0, 120));
      fd.append('description', formattedText);
      fd.append('source', videoBlob, `${jobOrDeckKey}.mp4`);
      const res = await fetch(`https://graph-video.facebook.com/v21.0/${encodeURIComponent(pageId)}/videos`, { method: 'POST', body: fd });
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!res.ok || !json.id) throw new Error(json.error?.message || 'Facebook Page video upload failed.');
      return { remotePostId: json.id, remoteUrl: `https://www.facebook.com/${pageId}/videos/${json.id}` };
    }

    if (mediaType === 'image') {
      const imageBlob = await fs.openAsBlob(mediaPaths[0], { type: 'image/png' });
      const fd = new FormData();
      fd.append('access_token', token);
      fd.append('caption', formattedText);
      fd.append('source', imageBlob, `${jobOrDeckKey}.png`);
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`, { method: 'POST', body: fd });
      const json = (await res.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string } };
      if (!res.ok || !json.id) throw new Error(json.error?.message || 'Facebook Page photo upload failed.');
      return { remotePostId: json.post_id || json.id, remoteUrl: `https://www.facebook.com/${json.post_id || json.id}` };
    }

    // Facebook multi-photo carousel
    const attachedIds: string[] = [];
    for (const imgPath of mediaPaths.slice(0, 10)) {
      const imageBlob = await fs.openAsBlob(imgPath, { type: 'image/png' });
      const fd = new FormData();
      fd.append('access_token', token);
      fd.append('published', 'false');
      fd.append('source', imageBlob, 'slide.png');
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`, { method: 'POST', body: fd });
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!res.ok || !json.id) throw new Error(json.error?.message || 'Facebook unpublished photo upload failed.');
      attachedIds.push(json.id);
    }
    const body = new URLSearchParams({ access_token: token, message: formattedText });
    attachedIds.forEach((id, idx) => body.append(`attached_media[${idx}]`, JSON.stringify({ media_fbid: id })));
    const feedRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const feedJson = (await feedRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!feedRes.ok || !feedJson.id) throw new Error(feedJson.error?.message || 'Facebook multi-photo post failed.');
    return { remotePostId: feedJson.id, remoteUrl: `https://www.facebook.com/${feedJson.id}` };
  }

  if (platform === 'youtube') {
    if (mediaType !== 'video') {
      throw new Error('YouTube Data API v3 supports video uploads only (choose Video / MP4).');
    }
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        refresh_token: creds.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string; error_description?: string };
    if (!tokenRes.ok || !tokenJson.access_token) throw new Error(tokenJson.error_description || 'YouTube OAuth refresh failed.');

    const mp4Path = mediaPaths[0];
    const mp4Size = fs.statSync(mp4Path).size;
    const isVert = format === 'vertical' || format === '4:5';
    const ytTitle = (isVert && !title.includes('#Shorts') ? `${title} #Shorts` : title).slice(0, 100);
    const privacyStatus =
      creds.privacyStatus === 'public' || creds.privacyStatus === 'private' ? creds.privacyStatus : 'unlisted';

    const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(mp4Size),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify({
        snippet: {
          title: ytTitle,
          description: formattedText,
          tags: hashtagsUsed.map((t) => t.replace(/^#/, '')),
          categoryId: '22',
        },
        status: {
          privacyStatus,
          selfDeclaredMadeForKids: false,
        },
      }),
    });
    const uploadUrl = initRes.headers.get('location');
    if (!initRes.ok || !uploadUrl) {
      const errTxt = await initRes.text().catch(() => '');
      throw new Error(`YouTube resumable upload init failed: ${errTxt.slice(0, 200)}`);
    }
    const streamBody = Readable.toWeb(fs.createReadStream(mp4Path)) as unknown as BodyInit;
    const upRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(mp4Size) },
      body: streamBody,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });
    const upJson = (await upRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!upRes.ok || !upJson.id) throw new Error(upJson.error?.message || 'YouTube MP4 upload failed.');
    return {
      remotePostId: upJson.id,
      remoteUrl: isVert ? `https://www.youtube.com/shorts/${upJson.id}` : `https://www.youtube.com/watch?v=${upJson.id}`,
    };
  }

  // X / Twitter (v1.1 media upload + v2 tweet)
  const uploadUrl = 'https://upload.twitter.com/1.1/media/upload.json';
  const mediaIds: string[] = [];

  if (mediaType === 'video') {
    const mp4Path = mediaPaths[0];
    const totalBytes = fs.statSync(mp4Path).size;
    const initParams = { command: 'INIT', total_bytes: String(totalBytes), media_type: 'video/mp4', media_category: 'tweet_video' };
    const initRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: buildOAuth1Header({
          method: 'POST',
          url: uploadUrl,
          apiKey: creds.apiKey,
          apiSecret: creds.apiSecret,
          accessToken: creds.accessToken,
          accessTokenSecret: creds.accessTokenSecret,
          extraParams: initParams,
        }),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(initParams),
    });
    const initJson = (await initRes.json().catch(() => ({}))) as { media_id_string?: string; errors?: Array<{ message?: string }> };
    if (!initRes.ok || !initJson.media_id_string) {
      throw new Error(initJson.errors?.[0]?.message || 'X (Twitter) video INIT failed.');
    }
    const mediaId = initJson.media_id_string;
    const chunkSize = 2 * 1024 * 1024;
    const fileFd = fs.openSync(mp4Path, 'r');
    try {
      const chunkBuf = Buffer.allocUnsafe(chunkSize);
      let seg = 0;
      for (let off = 0; off < totalBytes; off += chunkSize) {
        const readLen = Math.min(chunkSize, totalBytes - off);
        const bytesRead = fs.readSync(fileFd, chunkBuf, 0, readLen, off);
        const slice = Uint8Array.prototype.slice.call(chunkBuf, 0, bytesRead) as Uint8Array<ArrayBuffer>;
        const fd = new FormData();
        fd.append('command', 'APPEND');
        fd.append('media_id', mediaId);
        fd.append('segment_index', String(seg++));
        fd.append('media', new Blob([slice], { type: 'video/mp4' }), 'video.mp4');
        const appRes = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            Authorization: buildOAuth1Header({
              method: 'POST',
              url: uploadUrl,
              apiKey: creds.apiKey,
              apiSecret: creds.apiSecret,
              accessToken: creds.accessToken,
              accessTokenSecret: creds.accessTokenSecret,
            }),
          },
          body: fd,
        });
        if (!appRes.ok) throw new Error(`X (Twitter) video APPEND failed (HTTP ${appRes.status}).`);
      }
    } finally {
      fs.closeSync(fileFd);
    }

    const finParams = { command: 'FINALIZE', media_id: mediaId };
    const finRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: buildOAuth1Header({
          method: 'POST',
          url: uploadUrl,
          apiKey: creds.apiKey,
          apiSecret: creds.apiSecret,
          accessToken: creds.accessToken,
          accessTokenSecret: creds.accessTokenSecret,
          extraParams: finParams,
        }),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(finParams),
    });
    const finJson = (await finRes.json().catch(() => ({}))) as {
      processing_info?: { state?: string; check_after_secs?: number; error?: { message?: string } };
    };
    if (!finRes.ok) throw new Error('X (Twitter) video FINALIZE failed.');
    let procInfo = finJson.processing_info;
    let poll = 0;
    while (procInfo && (procInfo.state === 'pending' || procInfo.state === 'in_progress')) {
      if (++poll > 18) throw new Error('X (Twitter) video processing timed out.');
      const waitSec = Math.max(2, Math.min(10, procInfo.check_after_secs || 3));
      await new Promise((r) => setTimeout(r, waitSec * 1000));
      const statusParams = { command: 'STATUS', media_id: mediaId };
      const stRes = await fetch(`${uploadUrl}?${new URLSearchParams(statusParams).toString()}`, {
        method: 'GET',
        headers: {
          Authorization: buildOAuth1Header({
            method: 'GET',
            url: uploadUrl,
            apiKey: creds.apiKey,
            apiSecret: creds.apiSecret,
            accessToken: creds.accessToken,
            accessTokenSecret: creds.accessTokenSecret,
            extraParams: statusParams,
          }),
        },
      });
      const stJson = (await stRes.json().catch(() => ({}))) as {
        processing_info?: { state?: string; check_after_secs?: number; error?: { message?: string } };
      };
      if (!stRes.ok) throw new Error(`X (Twitter) STATUS check failed (HTTP ${stRes.status}).`);
      procInfo = stJson.processing_info;
      if (procInfo?.state === 'failed') {
        throw new Error(procInfo.error?.message || 'X (Twitter) video transcoding failed.');
      }
    }
    mediaIds.push(mediaId);
  } else {
    for (const imgPath of mediaPaths.slice(0, 4)) {
      const imageBlob = await fs.openAsBlob(imgPath, { type: 'image/png' });
      const fd = new FormData();
      fd.append('media', imageBlob, 'slide.png');
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: buildOAuth1Header({
            method: 'POST',
            url: uploadUrl,
            apiKey: creds.apiKey,
            apiSecret: creds.apiSecret,
            accessToken: creds.accessToken,
            accessTokenSecret: creds.accessTokenSecret,
          }),
        },
        body: fd,
      });
      const json = (await res.json().catch(() => ({}))) as { media_id_string?: string; errors?: Array<{ message?: string }> };
      if (!res.ok || !json.media_id_string) {
        throw new Error(json.errors?.[0]?.message || 'X (Twitter) image upload failed.');
      }
      mediaIds.push(json.media_id_string);
    }
  }

  const tweetUrl = 'https://api.twitter.com/2/tweets';
  const tweetRes = await fetch(tweetUrl, {
    method: 'POST',
    headers: {
      Authorization: buildOAuth1Header({
        method: 'POST',
        url: tweetUrl,
        apiKey: creds.apiKey,
        apiSecret: creds.apiSecret,
        accessToken: creds.accessToken,
        accessTokenSecret: creds.accessTokenSecret,
      }),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: formattedText,
      media: { media_ids: mediaIds },
    }),
  });
  const tweetJson = (await tweetRes.json().catch(() => ({}))) as { data?: { id?: string }; detail?: string; title?: string };
  if (!tweetRes.ok || !tweetJson.data?.id) {
    throw new Error(tweetJson.detail || tweetJson.title || 'X (Twitter) tweet creation failed.');
  }
  return { remotePostId: tweetJson.data.id, remoteUrl: `https://x.com/i/web/status/${tweetJson.data.id}` };
}

export async function runTestPostingFlow(
  db: AppDb,
  input: TestPostingRunInput
): Promise<TestPostingRunResult> {
  const steps: TestPostingStep[] = [];
  const policy = PLATFORM_POLICIES[input.platform];
  let generated: BrandTestResponse | undefined;
  let savedToVault = false;

  const emptyFormatted = {
    title: input.customTitle || '',
    text: '',
    hashtagsUsed: [],
    charCount: 0,
    charLimit: policy.maxCaptionLength,
    hashtagLimit: policy.maxHashtags,
  };

  // Step 1: Validate & verify credentials
  const credStart = Date.now();
  const resolved = await resolveEffectiveCredentials(db, input.platform, input.credentialSource, input.credentials);
  if (!resolved.creds || resolved.missingFields.length > 0) {
    const msg = `Missing required ${input.platform} credentials: ${resolved.missingFields.join(', ')}.`;
    steps.push({ step: 'Credentials Check', status: 'error', detail: msg, durationMs: Date.now() - credStart });
    return {
      ok: false,
      mode: input.mode,
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      error: msg,
      formattedCopy: emptyFormatted,
    };
  }

  const verify = await verifyTestPostingCredentials(db, {
    platform: input.platform,
    credentialSource: input.credentialSource,
    credentials: input.credentials,
  });
  if (!verify.ok) {
    steps.push({ step: 'Credentials Check', status: 'error', detail: verify.details, durationMs: Date.now() - credStart });
    return {
      ok: false,
      mode: input.mode,
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      error: verify.details,
      formattedCopy: emptyFormatted,
    };
  }
  steps.push({
    step: 'Credentials Check',
    status: verify.warnings.length > 0 ? 'warning' : 'ok',
    detail: verify.warnings.length > 0 ? `${verify.details} (${verify.warnings[0]})` : verify.details,
    durationMs: Date.now() - credStart,
  });

  // Optional: Save verified custom credentials to encrypted vault
  if (input.saveToVault && input.credentialSource === 'custom' && input.credentials) {
    await saveSocialAccountConfig(db, {
      platform: input.platform,
      accountLabel: verify.accountName || verify.handle || `${input.platform.toUpperCase()} Channel`,
      isEnabled: true,
      credentials: resolved.creds,
      dailyCap: policy.recommendedDailyCap,
      minIntervalMinutes: policy.recommendedIntervalMinutes,
      defaultFormat: 'vertical',
      tosComplianceAck: true,
    });
    savedToVault = true;
    steps.push({ step: 'Save to Encrypted Vault', status: 'ok', detail: `Saved ${input.platform} keys securely (AES-256-GCM).` });
  }

  // Step 2: Check platform media compatibility
  if (input.platform === 'youtube' && input.mediaType !== 'video') {
    const msg = 'YouTube Data API v3 accepts video (MP4/Shorts) uploads only. Switch Media Type to Video.';
    steps.push({ step: 'Compatibility Check', status: 'error', detail: msg });
    return {
      ok: false,
      mode: input.mode,
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      error: msg,
      formattedCopy: emptyFormatted,
      savedToVault,
    };
  }
  if (input.mode === 'live_post' && input.platform === 'instagram' && !isPublicHttpsUrl(config.appUrl)) {
    const msg =
      'Instagram live posting requires a public HTTPS APP_URL so Meta servers can pull generated media files. Run Dry-Run Check here, or set APP_URL in your deployment environment.';
    steps.push({ step: 'Compatibility Check', status: 'error', detail: msg });
    return {
      ok: false,
      mode: input.mode,
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      error: msg,
      formattedCopy: emptyFormatted,
      savedToVault,
    };
  }

  // Step 3: Use existing preview media OR generate fresh media now
  let mediaPaths: string[] = [];
  let jobOrDeckKey = '';
  let resolvedFormat = input.format || (input.mediaType === 'video' ? 'vertical' : '4:5');
  let rawTitle = input.customTitle?.trim() || '';
  let rawCaption = input.customCaption?.trim() || '';
  let rawDescription = input.customDescription?.trim() || '';
  let rawHashtags = input.customHashtags?.trim() || '';

  const genStart = Date.now();
  try {
    if (input.existingMedia && input.existingMedia.mediaType === input.mediaType) {
      if (input.mediaType === 'video' && input.existingMedia.renderJobId) {
        const waited = await waitForVideoRenderJob(db, input.existingMedia.renderJobId);
        mediaPaths = [waited.outputPath];
        resolvedFormat = (waited.format as typeof resolvedFormat) || resolvedFormat;
        jobOrDeckKey = input.existingMedia.renderJobId;
        steps.push({
          step: 'Media Ready',
          status: 'ok',
          detail: `Reusing rendered MP4 (${jobOrDeckKey}).`,
          durationMs: Date.now() - genStart,
        });
      } else if (input.existingMedia.deckKey) {
        const maxSlides = input.mediaType === 'image' ? 1 : Math.min(10, input.existingMedia.slideCount || 10);
        mediaPaths = await resolveCarouselSlidePaths(db, input.existingMedia.deckKey, maxSlides);
        if (!mediaPaths.length) throw new Error('Previously generated slides were not found on disk. Please generate again.');
        jobOrDeckKey = input.existingMedia.deckKey;
        steps.push({
          step: 'Media Ready',
          status: 'ok',
          detail: `Reusing ${mediaPaths.length} preview slide(s) (${jobOrDeckKey}).`,
          durationMs: Date.now() - genStart,
        });
      }
    }

    if (!mediaPaths.length) {
      const videoFormat: VideoFormat =
        input.format === 'landscape' || input.format === '16:9'
          ? 'landscape'
          : input.format === 'square' || input.format === '1:1'
            ? 'square'
            : 'vertical';
      const carouselFormat: '4:5' | '1:1' | '16:9' =
        input.format === '1:1' || input.format === 'square'
          ? '1:1'
          : input.format === '16:9' || input.format === 'landscape'
            ? '16:9'
            : '4:5';

      generated = await runBrandTestGeneration(db, input.brandGroupId, {
        mediaType: input.mediaType,
        contentType: input.contentType,
        language: input.language || 'hi',
        signOrNumber: input.signOrNumber,
        videoFormat,
        carouselFormat,
        date: input.date,
        locationId: input.locationId,
        renderMp4: input.mediaType === 'video',
        userId: input.userId,
      });

      if (!rawTitle) rawTitle = generated.title;
      if (!rawCaption) rawCaption = generated.caption;
      if (!rawHashtags) rawHashtags = generated.hashtags;

      if (input.mediaType === 'video') {
        if (!generated.renderJobId) throw new Error('Video generation did not return a render job ID.');
        jobOrDeckKey = generated.renderJobId;
        resolvedFormat = videoFormat;
        if (input.mode === 'live_post') {
          const waited = await waitForVideoRenderJob(db, generated.renderJobId);
          mediaPaths = [waited.outputPath];
          steps.push({
            step: 'Generate Content',
            status: 'ok',
            detail: `Generated and rendered MP4 (${jobOrDeckKey}).`,
            durationMs: Date.now() - genStart,
          });
        } else {
          steps.push({
            step: 'Generate Content',
            status: 'ok',
            detail: `Video render queued (${jobOrDeckKey}). Wait for preview to finish before live upload.`,
            durationMs: Date.now() - genStart,
          });
        }
      } else {
        if (!generated.deck?.deckKey) throw new Error('Image/Carousel generation did not return a deck.');
        jobOrDeckKey = generated.deck.deckKey;
        resolvedFormat = carouselFormat;
        mediaPaths = await resolveCarouselSlidePaths(db, jobOrDeckKey, input.mediaType === 'image' ? 1 : 10);
        if (!mediaPaths.length) throw new Error('Generated slide PNG files could not be verified on disk.');
        steps.push({
          step: 'Generate Content',
          status: 'ok',
          detail: `Generated ${mediaPaths.length} slide(s) (${jobOrDeckKey}).`,
          durationMs: Date.now() - genStart,
        });
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    steps.push({ step: 'Generate Content', status: 'error', detail: msg, durationMs: Date.now() - genStart });
    return {
      ok: false,
      mode: input.mode,
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      error: msg,
      formattedCopy: emptyFormatted,
      generated,
      savedToVault,
    };
  }

  // Step 4: Format compliant caption, description & hashtags
  const composedBody = buildComposedCopyBody(rawCaption, rawDescription, input.platform);
  const formatted = formatCompliantPostCopy({
    platform: input.platform,
    caption: composedBody,
    hashtags: rawHashtags,
  });
  const slidesToUpload =
    input.mediaType === 'video' ? 1 : input.platform === 'twitter' ? Math.min(4, mediaPaths.length) : Math.min(10, mediaPaths.length);

  steps.push({
    step: 'Copy & Hashtags Formatted',
    status: 'ok',
    detail: `${formatted.text.length}/${policy.maxCaptionLength} chars · ${formatted.hashtagsUsed.length}/${policy.maxHashtags} hashtags · ${slidesToUpload} media file(s).`,
  });

  const formattedCopy = {
    title: rawTitle || `${input.platform.toUpperCase()} Test Post`,
    text: formatted.text,
    hashtagsUsed: formatted.hashtagsUsed,
    charCount: formatted.text.length,
    charLimit: policy.maxCaptionLength,
    hashtagLimit: policy.maxHashtags,
  };

  if (input.mode === 'dry_run') {
    steps.push({
      step: 'Publish to Platform',
      status: 'skipped',
      detail: 'Dry-run mode active — credentials, media, and formatted copy passed all checks without posting live.',
    });
    return {
      ok: true,
      mode: 'dry_run',
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      formattedCopy,
      generated,
      mediaSummary: {
        deckKey: input.mediaType === 'video' ? null : jobOrDeckKey,
        renderJobId: input.mediaType === 'video' ? jobOrDeckKey : null,
        fileCount: mediaPaths.length,
        slidesToUpload,
      },
      savedToVault,
    };
  }

  // Step 5: Live post!
  const pubStart = Date.now();
  try {
    const published = await publishDirectWithCreds({
      platform: input.platform,
      creds: resolved.creds,
      mediaType: input.mediaType,
      title: formattedCopy.title,
      formattedText: formatted.text,
      hashtagsUsed: formatted.hashtagsUsed,
      mediaPaths: mediaPaths.slice(0, slidesToUpload),
      format: resolvedFormat,
      jobOrDeckKey,
    });
    steps.push({
      step: 'Publish to Platform',
      status: 'ok',
      detail: `Published successfully! Post ID: ${published.remotePostId}`,
      durationMs: Date.now() - pubStart,
    });
    return {
      ok: true,
      mode: 'live_post',
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      remotePostId: published.remotePostId,
      remoteUrl: published.remoteUrl,
      formattedCopy,
      generated,
      mediaSummary: {
        deckKey: input.mediaType === 'video' ? null : jobOrDeckKey,
        renderJobId: input.mediaType === 'video' ? jobOrDeckKey : null,
        fileCount: mediaPaths.length,
        slidesToUpload,
      },
      savedToVault,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    steps.push({
      step: 'Publish to Platform',
      status: 'error',
      detail: msg,
      durationMs: Date.now() - pubStart,
    });
    return {
      ok: false,
      mode: 'live_post',
      platform: input.platform,
      mediaType: input.mediaType,
      steps,
      error: msg,
      formattedCopy,
      generated,
      mediaSummary: {
        deckKey: input.mediaType === 'video' ? null : jobOrDeckKey,
        renderJobId: input.mediaType === 'video' ? jobOrDeckKey : null,
        fileCount: mediaPaths.length,
        slidesToUpload,
      },
      savedToVault,
    };
  }
}
