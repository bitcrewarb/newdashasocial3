export type DiagnosticStatus = 'connected' | 'warning' | 'error' | 'unconfigured';

export interface DiagnosticCheckItem {
  name: string;
  status: 'ok' | 'warn' | 'error';
  message: string;
}

export interface ConnectionDiagnosticsResult {
  ok: boolean;
  status: DiagnosticStatus;
  handle?: string;
  details: string;
  warnings: string[];
  checks: DiagnosticCheckItem[];
  checkedAt: string;
}

export interface BrandSummaryItem {
  id: number;
  groupKey: string;
  name: string;
  description: string;
  languageScope: 'hi' | 'en' | 'common';
  contentTypes: string[];
  signMode: 'top3' | 'all12' | 'triple4' | 'none';
  videoFormat: 'vertical' | 'landscape' | 'square';
  includeVideos: boolean;
  includeCarousels: boolean;
  includeImages: boolean;
  autoGenerateEnabled: boolean;
  autoPostEnabled: boolean;
  logoAssetId: number | null;
  handleLabel: string;
  websiteLabel: string;
  totalAccounts: number;
  connectedAccounts: number;
  warningAccounts: number;
  errorAccounts: number;
  unconfiguredAccounts: number;
  generatedToday: number;
  upcomingScheduled: number;
  publishedTotal: number;
  publishedToday: number;
  failedCount: number;
  skippedCount: number;
  lastError: string | null;
  lastPublishedAt: string | null;
  readinessReady: boolean;
  defaultSchedule: {
    generationTimeIst?: string;
    windowStartIst?: string;
    windowEndIst?: string;
  };
}

export interface BrandAccountCard {
  id: number;
  brandGroupId: number | null;
  platform: 'youtube' | 'instagram' | 'facebook' | 'twitter';
  accountLabel: string;
  handle: string;
  languageScope: 'hi' | 'en' | 'common';
  contentTypes: string[];
  allowedFormats: Array<'video' | 'carousel' | 'image'>;
  configured: boolean;
  isEnabled: boolean;
  isPausedByHealth: boolean;
  policyPaused: boolean;
  consecutiveFailures: number;
  dailyCap: number;
  effectiveDailyCap: number;
  warmupEnabled: boolean;
  warmupStage: string;
  accountAgeDays: number;
  postsLast24h: number;
  queuedCount: number;
  minIntervalMinutes: number;
  windowStartIst: string;
  windowEndIst: string;
  gcpProjectId: string;
  rateLimitUsagePct: number;
  tokenDaysLeft: number | null;
  tokenAlertLevel: string;
  healthStatus: 'healthy' | 'warning' | 'paused' | 'unconfigured';
  lastVerifiedAt: string | null;
  lastPublishedAt: string | null;
  lastPublishedUrl: string | null;
  lastError: string | null;
  lastDiagnostics: ConnectionDiagnosticsResult | null;
  maskedHint: string;
}

export interface BrandContentDestination {
  queueId: number;
  accountId: number | null;
  accountLabel: string;
  platform: string;
  status: string;
  approvalStatus: string;
  dryRun: boolean;
  scheduledForUtc: string;
  scheduledTimeIst: string;
  scheduledDateIst: string;
  publishedAt: string | null;
  remoteUrl: string | null;
  errorMessage: string | null;
}

export interface BrandContentItem {
  uid: string;
  kind: 'video' | 'image' | 'carousel' | 'script';
  id: number | string;
  jobId: string | null;
  deckKey: string | null;
  brandGroupId: number | null;
  brandName: string;
  title: string;
  contentType: string;
  language: string;
  format: string;
  slideCount: number;
  previewUrl: string | null;
  previewSlides: string[];
  downloadUrl: string | null;
  fileExists: boolean;
  status: string;
  progress: number | null;
  errorMessage: string | null;
  approvalStatus: string;
  generationSource: string;
  generationReason: string;
  createdAt: string;
  destinations: BrandContentDestination[];
}

export interface BrandGeneratingJob {
  id: number;
  jobId: string;
  title: string;
  contentType: string;
  language: string;
  format: string;
  status: string;
  progress: number;
  errorMessage: string | null;
  generationReason: string;
  createdAt: string;
}

export interface BrandDashboardPayload {
  brand: BrandSummaryItem;
  accounts: BrandAccountCard[];
  upcomingQueue: Array<Record<string, unknown>>;
  generatingQueue: BrandGeneratingJob[];
  recentErrors: Array<Record<string, unknown>>;
  todayContentCount: number;
  legacyUnassignedCounts: {
    videos: number;
    carousels: number;
    accounts: number;
    queue: number;
  };
}
