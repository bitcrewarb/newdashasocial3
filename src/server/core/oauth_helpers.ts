import crypto from 'node:crypto';
import type { Request, Response } from 'express';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const RESULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_PENDING_RESULTS = 200;

export const STATE_COOKIE_NAME = 'oauth_state_nonce';

export interface PendingOAuthState {
  nonceHash: string;
  expiresAt: number;
  provider: 'youtube';
  userId: number;
  clientId: string;
  clientSecret: string;
  saveToVault: boolean;
}

export interface PendingYouTubeOAuthResult {
  ok: boolean;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
  accountName?: string;
  handle?: string;
  savedToVault: boolean;
  error?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __dashamargOAuthStates?: Map<string, PendingOAuthState>;
  __dashamargYouTubeOAuthResults?: Map<number, PendingYouTubeOAuthResult>;
};

const pendingStates = (globalStore.__dashamargOAuthStates ??= new Map());
const pendingYouTubeResults = (globalStore.__dashamargYouTubeOAuthResults ??= new Map());

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function isHttpsOAuthRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') return proto.split(',')[0].trim() === 'https';
  if (req.secure) return true;
  return getAppUrl().startsWith('https://');
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function setOAuthStateCookie(req: Request, res: Response, nonce: string): void {
  const secure = isHttpsOAuthRequest(req);
  // Deliberately NO Partitioned attribute so the top-level OAuth callback popup receives it
  const cookieAttrs = secure
    ? `HttpOnly; Secure; SameSite=None; Path=/auth/callback; Max-Age=${Math.floor(STATE_TTL_MS / 1000)}`
    : `HttpOnly; SameSite=Lax; Path=/auth/callback; Max-Age=${Math.floor(STATE_TTL_MS / 1000)}`;
  res.append('Set-Cookie', `${STATE_COOKIE_NAME}=${encodeURIComponent(nonce)}; ${cookieAttrs}`);
}

export function clearOAuthStateCookie(req: Request, res: Response): void {
  const secure = isHttpsOAuthRequest(req);
  const cookieAttrs = secure
    ? 'HttpOnly; Secure; SameSite=None; Path=/auth/callback; Max-Age=0'
    : 'HttpOnly; SameSite=Lax; Path=/auth/callback; Max-Age=0';
  res.append('Set-Cookie', `${STATE_COOKIE_NAME}=; ${cookieAttrs}`);
}

export function createOAuthState(payload: Omit<PendingOAuthState, 'nonceHash' | 'expiresAt'>): {
  state: string;
  nonce: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    ...payload,
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): PendingOAuthState | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }
  return entry;
}

export function savePendingYouTubeResult(
  userId: number,
  result: Omit<PendingYouTubeOAuthResult, 'expiresAt'>
): void {
  const now = Date.now();
  for (const [key, entry] of pendingYouTubeResults.entries()) {
    if (entry.expiresAt <= now) pendingYouTubeResults.delete(key);
  }
  while (pendingYouTubeResults.size >= MAX_PENDING_RESULTS) {
    const oldestKey = pendingYouTubeResults.keys().next().value;
    if (oldestKey === undefined) break;
    pendingYouTubeResults.delete(oldestKey);
  }
  pendingYouTubeResults.set(userId, {
    ...result,
    expiresAt: now + RESULT_TTL_MS,
  });
}

export function claimPendingYouTubeResult(userId: number): PendingYouTubeOAuthResult | null {
  const entry = pendingYouTubeResults.get(userId);
  if (!entry) return null;
  pendingYouTubeResults.delete(userId); // Single-use claim
  if (entry.expiresAt <= Date.now()) return null;
  return entry;
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider: 'youtube' }
    : { type: 'OAUTH_AUTH_ERROR', provider: 'youtube', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Google authorization succeeded. This window will close automatically.'
    : 'Authorization did not complete. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Authorization Complete</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #1C1915; background: #F8F5EE;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/test-posting';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
