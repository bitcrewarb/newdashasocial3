import {
  bigserial,
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  lastLogin: timestamp('last_login', { withTimezone: true }),
});

export const refreshTokens = pgTable('refresh_tokens', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  userId: bigint('user_id', { mode: 'number' })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const locations = pgTable('locations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  state: text('state').notNull(),
  country: text('country').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  elevation: doublePrecision('elevation').notNull().default(0),
  timezone: text('timezone').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
});

export const dailyAstronomy = pgTable(
  'daily_astronomy',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    date: text('date').notNull(),
    locationId: text('location_id')
      .notNull()
      .references(() => locations.id),
    calculationBackend: text('calculation_backend').notNull(),
    ephemerisVersion: text('ephemeris_version').notNull(),
    ayanamsa: doublePrecision('ayanamsa').notNull(),
    nodeMode: text('node_mode').notNull(),
    calculationMetadata: jsonb('calculation_metadata').notNull(),
    astronomyData: jsonb('astronomy_data').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniqAstro: uniqueIndex('daily_astronomy_date_location_id_node_mode_key').on(
      t.date,
      t.locationId,
      t.nodeMode
    ),
  })
);

export const dailyContent = pgTable(
  'daily_content',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    date: text('date').notNull(),
    locationId: text('location_id')
      .notNull()
      .references(() => locations.id),
    contentType: text('content_type').notNull(),
    zodiacOrNumber: text('zodiac_or_number').notNull(),
    language: text('language').notNull(),
    title: text('title').notNull(),
    script: text('script').notNull(),
    captionsJson: jsonb('captions_json').notNull().default({}),
    articleJson: jsonb('article_json').notNull().default({}),
    contentHash: text('content_hash').notNull(),
    rulesetVersion: text('ruleset_version').notNull(),
    generationManifest: jsonb('generation_manifest').notNull(),
    approvalStatus: text('approval_status').notNull().default('draft'),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    lookupIdx: index('idx_pg_daily_content_lookup').on(t.date, t.locationId, t.contentType),
  })
);

export const contentVersions = pgTable('content_versions', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  contentId: bigint('content_id', { mode: 'number' })
    .notNull()
    .references(() => dailyContent.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  script: text('script').notNull(),
  editedBy: bigint('edited_by', { mode: 'number' }).references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const phrases = pgTable('phrases', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  phraseKey: text('phrase_key').notNull().unique(),
  language: text('language').notNull(),
  category: text('category').notNull(),
  sentiment: text('sentiment').notNull(),
  planet: text('planet'),
  house: integer('house'),
  text: text('text').notNull(),
  tags: jsonb('tags').notNull().default([]),
  cooldownDays: integer('cooldown_days').notNull().default(14),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const phraseHistory = pgTable(
  'phrase_history',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    phraseId: bigint('phrase_id', { mode: 'number' })
      .notNull()
      .references(() => phrases.id, { onDelete: 'cascade' }),
    phraseHash: text('phrase_hash').notNull(),
    contentId: bigint('content_id', { mode: 'number' }).references(() => dailyContent.id, {
      onDelete: 'set null',
    }),
    platform: text('platform').notNull().default('script'),
    usedAt: timestamp('used_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    usedIdx: index('idx_pg_phrase_history_used').on(t.phraseId, t.usedAt),
  })
);

export const predictionHistory = pgTable('prediction_history', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  predictionFingerprint: text('prediction_fingerprint').notNull(),
  hookFingerprint: text('hook_fingerprint').notNull(),
  ctaFingerprint: text('cta_fingerprint').notNull(),
  remedyFingerprint: text('remedy_fingerprint').notNull(),
  templateId: text('template_id').notNull(),
  contentId: bigint('content_id', { mode: 'number' }).references(() => dailyContent.id, {
    onDelete: 'cascade',
  }),
  usedAt: timestamp('used_at', { withTimezone: true }).defaultNow().notNull(),
});

export const renderJobs = pgTable(
  'render_jobs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    jobId: text('job_id').notNull().unique(),
    jobType: text('job_type').notNull().default('video_render'),
    status: text('status').notNull(),
    progress: integer('progress').notNull().default(0),
    format: text('format').notNull().default('vertical'),
    theme: text('theme').notNull().default('Royal Saffron'),
    inputManifest: jsonb('input_manifest').notNull(),
    outputPath: text('output_path'),
    validationReport: jsonb('validation_report'),
    errorMessage: text('error_message'),
    retryCount: integer('retry_count').notNull().default(0),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    lockedBy: text('locked_by'),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index('idx_pg_render_jobs_status').on(t.status, t.createdAt),
  })
);

export const mediaAssets = pgTable('media_assets', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  assetType: text('asset_type').notNull(),
  title: text('title').notNull(),
  filePath: text('file_path').notNull(),
  fileHash: text('file_hash').notNull(),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: bigint('user_id', { mode: 'number' }).references(() => users.id, {
      onDelete: 'set null',
    }),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    metadata: jsonb('metadata').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    createdIdx: index('idx_pg_audit_logs_created').on(t.createdAt),
  })
);

export const socialAccounts = pgTable('social_accounts', {
  platform: text('platform').primaryKey(),
  accountLabel: text('account_label').notNull().default(''),
  isEnabled: boolean('is_enabled').notNull().default(false),
  encryptedCredentials: jsonb('encrypted_credentials').notNull().default({}),
  maskedHint: text('masked_hint').notNull().default(''),
  dailyCap: integer('daily_cap').notNull().default(6),
  minIntervalMinutes: integer('min_interval_minutes').notNull().default(45),
  defaultFormat: text('default_format').notNull().default('vertical'),
  tosComplianceAck: boolean('tos_compliance_ack').notNull().default(true),
  lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
  lastError: text('last_error'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const socialAccountProfiles = pgTable(
  'social_account_profiles',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    profileKey: text('profile_key').notNull().unique(),
    platform: text('platform').notNull(),
    accountLabel: text('account_label').notNull().default(''),
    handle: text('handle').notNull().default(''),
    languageScope: text('language_scope').notNull().default('hi'),
    contentTypesJson: jsonb('content_types_json')
      .notNull()
      .default(['panchang', 'rashifal', 'numerology', 'knowledge']),
    allowedFormatsJson: jsonb('allowed_formats_json')
      .notNull()
      .default(['video', 'carousel', 'image']),
    encryptedCredentials: jsonb('encrypted_credentials').notNull().default({}),
    maskedHint: text('masked_hint').notNull().default(''),
    dailyCap: integer('daily_cap').notNull().default(5),
    minIntervalMinutes: integer('min_interval_minutes').notNull().default(60),
    windowStartIst: text('window_start_ist').notNull().default('06:00'),
    windowEndIst: text('window_end_ist').notNull().default('20:00'),
    jitterMinutes: integer('jitter_minutes').notNull().default(8),
    defaultFormat: text('default_format').notNull().default('vertical'),
    isEnabled: boolean('is_enabled').notNull().default(false),
    isPausedByHealth: boolean('is_paused_by_health').notNull().default(false),
    consecutiveFailures: integer('consecutive_failures').notNull().default(0),
    tosComplianceAck: boolean('tos_compliance_ack').notNull().default(true),
    tokenExpiresAt: timestamp('token_expires_at', { withTimezone: true }),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    lastError: text('last_error'),
    gcpProjectId: text('gcp_project_id').notNull().default('default'),
    warmupEnabled: boolean('warmup_enabled').notNull().default(true),
    warmupStartedAt: timestamp('warmup_started_at', { withTimezone: true }),
    accountNiche: text('account_niche').notNull().default(''),
    watermarkLabel: text('watermark_label').notNull().default(''),
    restDaysJson: jsonb('rest_days_json').notNull().default([]),
    hashtagPackJson: jsonb('hashtag_pack_json').notNull().default([]),
    ctaVariant: text('cta_variant').notNull().default(''),
    policyPaused: boolean('policy_paused').notNull().default(false),
    rateLimitUsagePct: integer('rate_limit_usage_pct').notNull().default(0),
    rateLimitResetAt: timestamp('rate_limit_reset_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    platformIdx: index('idx_pg_social_profiles_platform').on(t.platform, t.isEnabled),
  })
);

export const socialPublishQueue = pgTable(
  'social_publish_queue',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    jobId: text('job_id').notNull(),
    accountId: bigint('account_id', { mode: 'number' }).references(() => socialAccountProfiles.id, {
      onDelete: 'set null',
    }),
    platform: text('platform').notNull(),
    contentType: text('content_type').notNull(),
    zodiacOrNumber: text('zodiac_or_number').notNull(),
    title: text('title').notNull(),
    caption: text('caption').notNull(),
    hashtags: text('hashtags').notNull().default(''),
    mediaPath: text('media_path').notNull(),
    mediaType: text('media_type').notNull().default('video'),
    mediaPathsJson: jsonb('media_paths_json').notNull().default([]),
    format: text('format').notNull().default('vertical'),
    languageScope: text('language_scope').notNull().default('hi'),
    contentHash: text('content_hash').notNull().default(''),
    approvalStatus: text('approval_status').notNull().default('approved'),
    dryRun: boolean('dry_run').notNull().default(false),
    scheduledDateIst: text('scheduled_date_ist').notNull().default(''),
    scheduledForUtc: timestamp('scheduled_for_utc', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('SCHEDULED'),
    remotePostId: text('remote_post_id'),
    remoteUrl: text('remote_url'),
    errorMessage: text('error_message'),
    errorClass: text('error_class').notNull().default('NONE'),
    attempts: integer('attempts').notNull().default(0),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    idempotencyKey: text('idempotency_key'),
    correlationId: text('correlation_id'),
    lockedBy: text('locked_by'),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    dueIdx: index('idx_pg_social_queue_due').on(t.status, t.scheduledForUtc),
    accountPubIdx: index('idx_pg_social_queue_account_pub').on(t.accountId, t.publishedAt),
    approvalIdx: index('idx_pg_social_queue_approval').on(t.approvalStatus, t.status),
  })
);

export const imageCarousels = pgTable(
  'image_carousels',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    deckKey: text('deck_key').notNull().unique(),
    date: text('date').notNull(),
    locationId: text('location_id').notNull().default('ludhiana-in'),
    mediaType: text('media_type').notNull(),
    contentType: text('content_type').notNull(),
    signOrNumber: text('sign_or_number').notNull(),
    language: text('language').notNull(),
    format: text('format').notNull().default('4:5'),
    templateTheme: text('template_theme').notNull().default('royal_gold'),
    title: text('title').notNull(),
    caption: text('caption').notNull().default(''),
    hashtags: text('hashtags').notNull().default(''),
    slideCount: integer('slide_count').notNull().default(1),
    slidesJson: jsonb('slides_json').notNull().default([]),
    filePathsJson: jsonb('file_paths_json').notNull().default([]),
    contentHash: text('content_hash').notNull(),
    approvalStatus: text('approval_status').notNull().default('pending_review'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    dateIdx: index('idx_pg_carousels_date').on(t.date, t.contentType, t.language),
  })
);

export const knowledgeEntries = pgTable('knowledge_entries', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  entryKey: text('entry_key').notNull().unique(),
  topicCategory: text('topic_category').notNull(),
  language: text('language').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  slidesJson: jsonb('slides_json').notNull(),
  caption: text('caption').notNull().default(''),
  hashtagsJson: jsonb('hashtags_json').notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const automationRuns = pgTable('automation_runs', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  runKey: text('run_key').notNull().unique(),
  runType: text('run_type').notNull(),
  dateIst: text('date_ist').notNull(),
  status: text('status').notNull(),
  summaryJson: jsonb('summary_json').notNull().default({}),
  startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const automationLogs = pgTable(
  'automation_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    level: text('level').notNull(),
    category: text('category').notNull(),
    accountId: bigint('account_id', { mode: 'number' }),
    platform: text('platform'),
    message: text('message').notNull(),
    detailsJson: jsonb('details_json').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    createdIdx: index('idx_pg_automation_logs_created').on(t.createdAt),
  })
);

export const youtubeQuotaUsage = pgTable(
  'youtube_quota_usage',
  {
    dateUtc: text('date_utc').notNull(),
    accountId: bigint('account_id', { mode: 'number' }).notNull().default(0),
    gcpProjectId: text('gcp_project_id').notNull().default('default'),
    unitsUsed: integer('units_used').notNull().default(0),
    uploadsCount: integer('uploads_count').notNull().default(0),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.dateUtc, t.accountId] }),
    projIdx: index('idx_pg_yt_quota_project').on(t.dateUtc, t.gcpProjectId),
  })
);

export const publishAttempts = pgTable(
  'publish_attempts',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    correlationId: text('correlation_id').notNull(),
    runId: text('run_id'),
    mode: text('mode').notNull(),
    queueId: bigint('queue_id', { mode: 'number' }),
    jobId: text('job_id').notNull(),
    accountId: bigint('account_id', { mode: 'number' }),
    accountLabel: text('account_label').notNull().default(''),
    accountHandle: text('account_handle').notNull().default(''),
    platform: text('platform').notNull(),
    mediaType: text('media_type').notNull().default('video'),
    contentType: text('content_type').notNull().default('panchang'),
    language: text('language').notNull().default('hi'),
    templateId: text('template_id').notNull().default(''),
    deityKey: text('deity_key').notNull().default(''),
    contentHash: text('content_hash').notNull().default(''),
    similarityScore: doublePrecision('similarity_score').notNull().default(0),
    title: text('title').notNull().default(''),
    captionPreview: text('caption_preview').notNull().default(''),
    status: text('status').notNull(),
    apiEndpoint: text('api_endpoint').notNull().default(''),
    httpMethod: text('http_method').notNull().default(''),
    httpStatus: integer('http_status'),
    latencyMs: integer('latency_ms').notNull().default(0),
    rateLimitHeadersJson: jsonb('rate_limit_headers_json').notNull().default({}),
    remotePostId: text('remote_post_id'),
    remoteUrl: text('remote_url'),
    errorClass: text('error_class').notNull().default('NONE'),
    errorCode: text('error_code'),
    errorMessage: text('error_message'),
    retryNumber: integer('retry_number').notNull().default(0),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => ({
    corrIdx: index('idx_pg_publish_attempts_corr').on(t.correlationId),
    modeCreatedIdx: index('idx_pg_publish_attempts_mode_created').on(t.mode, t.createdAt),
    platformIdx: index('idx_pg_publish_attempts_platform').on(t.platform, t.status),
  })
);

export const publishStepEvents = pgTable(
  'publish_step_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    attemptId: bigint('attempt_id', { mode: 'number' })
      .notNull()
      .references(() => publishAttempts.id, { onDelete: 'cascade' }),
    correlationId: text('correlation_id').notNull(),
    stepName: text('step_name').notNull(),
    stepStatus: text('step_status').notNull(),
    message: text('message').notNull(),
    detailsJson: jsonb('details_json').notNull().default({}),
    latencyMs: integer('latency_ms').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    attemptIdx: index('idx_pg_publish_steps_attempt').on(t.attemptId, t.id),
  })
);
