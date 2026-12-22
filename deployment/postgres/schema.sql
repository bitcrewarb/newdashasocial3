-- Dashamarg Astrology Content Factory — Unified PostgreSQL 16 Production Schema
-- Single source of truth covering all 30 tables, multi-brand isolation, 80-account fleet columns,
-- anti-ban metadata, audit tracing, and PostgreSQL-only SKIP LOCKED job queuing.

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'editor')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS locations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  country TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  elevation DOUBLE PRECISION NOT NULL DEFAULT 0,
  timezone TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS daily_astronomy (
  id BIGSERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  location_id TEXT NOT NULL REFERENCES locations(id),
  calculation_backend TEXT NOT NULL,
  ephemeris_version TEXT NOT NULL,
  ayanamsa DOUBLE PRECISION NOT NULL,
  node_mode TEXT NOT NULL,
  calculation_metadata JSONB NOT NULL,
  astronomy_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (date, location_id, node_mode)
);

CREATE TABLE IF NOT EXISTS daily_content (
  id BIGSERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  location_id TEXT NOT NULL REFERENCES locations(id),
  content_type TEXT NOT NULL CHECK (content_type IN ('panchang', 'rashifal', 'numerology', 'article')),
  zodiac_or_number TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('hi', 'en')),
  title TEXT NOT NULL,
  script TEXT NOT NULL,
  captions_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  article_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  content_hash TEXT NOT NULL,
  ruleset_version TEXT NOT NULL,
  generation_manifest JSONB NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft', 'approved', 'published', 'rejected')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (date, location_id, content_type, zodiac_or_number, language)
);

CREATE TABLE IF NOT EXISTS content_versions (
  id BIGSERIAL PRIMARY KEY,
  content_id BIGINT NOT NULL REFERENCES daily_content(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  script TEXT NOT NULL,
  edited_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS phrases (
  id BIGSERIAL PRIMARY KEY,
  phrase_key TEXT NOT NULL UNIQUE,
  language TEXT NOT NULL CHECK (language IN ('hi', 'en')),
  category TEXT NOT NULL,
  sentiment TEXT NOT NULL CHECK (sentiment IN ('positive', 'neutral', 'cautious')),
  planet TEXT,
  house INTEGER,
  text TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  cooldown_days INTEGER NOT NULL DEFAULT 14,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  brand_category_id BIGINT,
  brand_group_id BIGINT
);

CREATE TABLE IF NOT EXISTS phrase_history (
  id BIGSERIAL PRIMARY KEY,
  phrase_id BIGINT NOT NULL REFERENCES phrases(id) ON DELETE CASCADE,
  phrase_hash TEXT NOT NULL,
  content_id BIGINT REFERENCES daily_content(id) ON DELETE SET NULL,
  platform TEXT NOT NULL DEFAULT 'script',
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  brand_group_id BIGINT
);

CREATE TABLE IF NOT EXISTS prediction_history (
  id BIGSERIAL PRIMARY KEY,
  prediction_fingerprint TEXT NOT NULL,
  hook_fingerprint TEXT NOT NULL,
  cta_fingerprint TEXT NOT NULL,
  remedy_fingerprint TEXT NOT NULL,
  template_id TEXT NOT NULL,
  content_id BIGINT REFERENCES daily_content(id) ON DELETE CASCADE,
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  brand_group_id BIGINT
);

CREATE TABLE IF NOT EXISTS render_jobs (
  id BIGSERIAL PRIMARY KEY,
  job_id TEXT NOT NULL UNIQUE,
  job_type TEXT NOT NULL DEFAULT 'video_render',
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'QUEUED', 'RUNNING', 'RETRYING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  progress INTEGER NOT NULL DEFAULT 0,
  format TEXT NOT NULL DEFAULT 'vertical',
  theme TEXT NOT NULL DEFAULT 'Royal Saffron',
  input_manifest JSONB NOT NULL,
  output_path TEXT,
  validation_report JSONB,
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  locked_by TEXT,
  locked_until TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media_assets (
  id BIGSERIAL PRIMARY KEY,
  asset_type TEXT NOT NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_hash TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_accounts (
  platform TEXT PRIMARY KEY CHECK (platform IN ('youtube', 'instagram', 'facebook', 'twitter')),
  account_label TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  encrypted_credentials JSONB NOT NULL DEFAULT '{}'::jsonb,
  masked_hint TEXT NOT NULL DEFAULT '',
  daily_cap INTEGER NOT NULL DEFAULT 6,
  min_interval_minutes INTEGER NOT NULL DEFAULT 45,
  default_format TEXT NOT NULL DEFAULT 'vertical',
  tos_compliance_ack BOOLEAN NOT NULL DEFAULT TRUE,
  last_verified_at TIMESTAMPTZ,
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_account_profiles (
  id BIGSERIAL PRIMARY KEY,
  profile_key TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL CHECK (platform IN ('youtube', 'instagram', 'facebook', 'twitter')),
  account_label TEXT NOT NULL DEFAULT '',
  handle TEXT NOT NULL DEFAULT '',
  language_scope TEXT NOT NULL DEFAULT 'hi' CHECK (language_scope IN ('hi', 'en', 'common')),
  content_types_json JSONB NOT NULL DEFAULT '["panchang","rashifal","numerology","knowledge"]'::jsonb,
  allowed_formats_json JSONB NOT NULL DEFAULT '["video","carousel","image"]'::jsonb,
  encrypted_credentials JSONB NOT NULL DEFAULT '{}'::jsonb,
  masked_hint TEXT NOT NULL DEFAULT '',
  daily_cap INTEGER NOT NULL DEFAULT 5,
  min_interval_minutes INTEGER NOT NULL DEFAULT 60,
  window_start_ist TEXT NOT NULL DEFAULT '06:00',
  window_end_ist TEXT NOT NULL DEFAULT '20:00',
  jitter_minutes INTEGER NOT NULL DEFAULT 8,
  default_format TEXT NOT NULL DEFAULT 'vertical',
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_paused_by_health BOOLEAN NOT NULL DEFAULT FALSE,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  tos_compliance_ack BOOLEAN NOT NULL DEFAULT TRUE,
  token_expires_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  last_error TEXT,
  gcp_project_id TEXT NOT NULL DEFAULT 'default',
  warmup_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  warmup_started_at TIMESTAMPTZ,
  account_niche TEXT NOT NULL DEFAULT '',
  watermark_label TEXT NOT NULL DEFAULT '',
  rest_days_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  hashtag_pack_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cta_variant TEXT NOT NULL DEFAULT '',
  policy_paused BOOLEAN NOT NULL DEFAULT FALSE,
  rate_limit_usage_pct INTEGER NOT NULL DEFAULT 0,
  rate_limit_reset_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  brand_group_id BIGINT
);

CREATE TABLE IF NOT EXISTS social_publish_queue (
  id BIGSERIAL PRIMARY KEY,
  job_id TEXT NOT NULL,
  account_id BIGINT REFERENCES social_account_profiles(id) ON DELETE SET NULL,
  brand_group_id BIGINT,
  category_id BIGINT,
  platform TEXT NOT NULL CHECK (platform IN ('youtube', 'instagram', 'facebook', 'twitter')),
  content_type TEXT NOT NULL,
  zodiac_or_number TEXT NOT NULL,
  title TEXT NOT NULL,
  caption TEXT NOT NULL,
  hashtags TEXT NOT NULL DEFAULT '',
  media_path TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'video',
  media_paths_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  format TEXT NOT NULL DEFAULT 'vertical',
  language_scope TEXT NOT NULL DEFAULT 'hi',
  content_hash TEXT NOT NULL DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'approved',
  dry_run BOOLEAN NOT NULL DEFAULT FALSE,
  scheduled_date_ist TEXT NOT NULL DEFAULT '',
  scheduled_for_utc TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'UPLOADING', 'PUBLISHED', 'FAILED', 'CANCELLED', 'SKIPPED_CAP')),
  remote_post_id TEXT,
  remote_url TEXT,
  error_message TEXT,
  error_class TEXT NOT NULL DEFAULT 'NONE',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  idempotency_key TEXT,
  correlation_id TEXT,
  locked_by TEXT,
  locked_until TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS image_carousels (
  id BIGSERIAL PRIMARY KEY,
  deck_key TEXT NOT NULL UNIQUE,
  date TEXT NOT NULL,
  location_id TEXT NOT NULL DEFAULT 'ludhiana-in',
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'carousel')),
  content_type TEXT NOT NULL CHECK (content_type IN ('panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry')),
  sign_or_number TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('hi', 'en', 'common')),
  format TEXT NOT NULL DEFAULT '4:5',
  template_theme TEXT NOT NULL DEFAULT 'royal_gold',
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT NOT NULL DEFAULT '',
  slide_count INTEGER NOT NULL DEFAULT 1,
  slides_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  file_paths_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  content_hash TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (approval_status IN ('pending_review', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  brand_group_id BIGINT,
  category_id BIGINT
);

CREATE TABLE IF NOT EXISTS knowledge_entries (
  id BIGSERIAL PRIMARY KEY,
  entry_key TEXT NOT NULL UNIQUE,
  topic_category TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('hi', 'en', 'common')),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  slides_json JSONB NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  hashtags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS automation_runs (
  id BIGSERIAL PRIMARY KEY,
  run_key TEXT NOT NULL UNIQUE,
  run_type TEXT NOT NULL,
  date_ist TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('RUNNING', 'COMPLETED', 'DRY_RUN', 'FAILED', 'SKIPPED')),
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS automation_logs (
  id BIGSERIAL PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  category TEXT NOT NULL,
  account_id BIGINT,
  platform TEXT,
  message TEXT NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS youtube_quota_usage (
  date_utc TEXT NOT NULL,
  account_id BIGINT NOT NULL DEFAULT 0,
  gcp_project_id TEXT NOT NULL DEFAULT 'default',
  units_used INTEGER NOT NULL DEFAULT 0,
  uploads_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (date_utc, account_id)
);

CREATE TABLE IF NOT EXISTS publish_attempts (
  id BIGSERIAL PRIMARY KEY,
  correlation_id TEXT NOT NULL,
  run_id TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('live', 'dry_run', 'simulation')),
  queue_id BIGINT,
  job_id TEXT NOT NULL,
  account_id BIGINT,
  account_label TEXT NOT NULL DEFAULT '',
  account_handle TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'video',
  content_type TEXT NOT NULL DEFAULT 'panchang',
  language TEXT NOT NULL DEFAULT 'hi',
  template_id TEXT NOT NULL DEFAULT '',
  deity_key TEXT NOT NULL DEFAULT '',
  content_hash TEXT NOT NULL DEFAULT '',
  similarity_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  title TEXT NOT NULL DEFAULT '',
  caption_preview TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('RUNNING', 'PUBLISHED', 'SIMULATED_OK', 'SKIPPED', 'RETRYING', 'FAILED', 'POLICY_STOPPED')),
  api_endpoint TEXT NOT NULL DEFAULT '',
  http_method TEXT NOT NULL DEFAULT '',
  http_status INTEGER,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  rate_limit_headers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  remote_post_id TEXT,
  remote_url TEXT,
  error_class TEXT NOT NULL DEFAULT 'NONE',
  error_code TEXT,
  error_message TEXT,
  retry_number INTEGER NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS publish_step_events (
  id BIGSERIAL PRIMARY KEY,
  attempt_id BIGINT NOT NULL REFERENCES publish_attempts(id) ON DELETE CASCADE,
  correlation_id TEXT NOT NULL,
  step_name TEXT NOT NULL,
  step_status TEXT NOT NULL CHECK (step_status IN ('ok', 'warn', 'error', 'skipped')),
  message TEXT NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Multi-Brand Isolation & Expanded Knowledge Tables (7 tables)
CREATE TABLE IF NOT EXISTS content_categories (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  content_source TEXT NOT NULL DEFAULT 'custom' CHECK (content_source IN ('panchang', 'rashifal', 'numerology', 'knowledge', 'dosh_upay', 'vastu', 'palmistry', 'custom')),
  description TEXT NOT NULL DEFAULT '',
  assigned_brand_id BIGINT UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS brand_groups (
  id BIGSERIAL PRIMARY KEY,
  group_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  language_scope TEXT NOT NULL DEFAULT 'hi' CHECK (language_scope IN ('hi', 'en', 'common')),
  content_types_json JSONB NOT NULL DEFAULT '["panchang","rashifal","numerology","knowledge"]'::jsonb,
  sign_mode TEXT NOT NULL DEFAULT 'triple4' CHECK (sign_mode IN ('top3', 'all12', 'triple4', 'none')),
  video_format TEXT NOT NULL DEFAULT 'vertical' CHECK (video_format IN ('vertical', 'landscape', 'square')),
  voice_provider TEXT NOT NULL DEFAULT '',
  include_videos BOOLEAN NOT NULL DEFAULT TRUE,
  include_carousels BOOLEAN NOT NULL DEFAULT TRUE,
  include_images BOOLEAN NOT NULL DEFAULT TRUE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  auto_generate_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  auto_post_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  category_id BIGINT REFERENCES content_categories(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  brand_wordmark TEXT NOT NULL DEFAULT '',
  handle_label TEXT NOT NULL DEFAULT '',
  website_label TEXT NOT NULL DEFAULT '',
  cta_tagline TEXT NOT NULL DEFAULT '',
  cta_subscribe_label TEXT NOT NULL DEFAULT '',
  cta_subscribe_sub TEXT NOT NULL DEFAULT '',
  hashtag_base TEXT NOT NULL DEFAULT '',
  rotation_pool TEXT NOT NULL DEFAULT 'all',
  rotation_lord_key TEXT NOT NULL DEFAULT 'all',
  avoid_same_day_repeats BOOLEAN NOT NULL DEFAULT TRUE,
  avoid_prev_day_streak BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS brand_designs (
  design_key TEXT PRIMARY KEY,
  brand_group_id BIGINT NOT NULL REFERENCES brand_groups(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  deity_key TEXT NOT NULL DEFAULT '',
  is_light_theme BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS category_designs (
  design_key TEXT PRIMARY KEY,
  category_id BIGINT NOT NULL REFERENCES content_categories(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  deity_key TEXT NOT NULL DEFAULT '',
  is_light_theme BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dosh_upay_entries (
  id BIGSERIAL PRIMARY KEY,
  entry_key TEXT NOT NULL UNIQUE,
  brand_group_id BIGINT,
  discipline TEXT NOT NULL CHECK (discipline IN ('astrology', 'numerology')),
  category TEXT NOT NULL,
  sub_topic TEXT NOT NULL DEFAULT '',
  severity_label TEXT NOT NULL DEFAULT 'moderate',
  planet_or_number TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  name_en TEXT NOT NULL,
  summary_hi TEXT NOT NULL,
  summary_en TEXT NOT NULL,
  symptom_hi TEXT NOT NULL,
  symptom_en TEXT NOT NULL,
  remedy_1_hi TEXT NOT NULL,
  remedy_1_en TEXT NOT NULL,
  remedy_2_hi TEXT NOT NULL,
  remedy_2_en TEXT NOT NULL,
  mantra_hi TEXT NOT NULL,
  mantra_en TEXT NOT NULL,
  best_day_hi TEXT NOT NULL,
  best_day_en TEXT NOT NULL,
  caution_hi TEXT NOT NULL,
  caution_en TEXT NOT NULL,
  tags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cooldown_days INTEGER NOT NULL DEFAULT 45,
  last_used_at TIMESTAMPTZ,
  use_count INTEGER NOT NULL DEFAULT 0,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vastu_rules_entries (
  id BIGSERIAL PRIMARY KEY,
  entry_key TEXT NOT NULL UNIQUE,
  brand_group_id BIGINT,
  zone TEXT NOT NULL,
  element TEXT NOT NULL,
  category TEXT NOT NULL,
  sub_topic TEXT NOT NULL DEFAULT '',
  rule_type TEXT NOT NULL CHECK (rule_type IN ('do', 'dont', 'tip', 'correction')),
  title_hi TEXT NOT NULL,
  title_en TEXT NOT NULL,
  rule_hi TEXT NOT NULL,
  rule_en TEXT NOT NULL,
  why_hi TEXT NOT NULL,
  why_en TEXT NOT NULL,
  correction_hi TEXT NOT NULL,
  correction_en TEXT NOT NULL,
  best_direction_hi TEXT NOT NULL,
  best_direction_en TEXT NOT NULL,
  avoid_note_hi TEXT NOT NULL,
  avoid_note_en TEXT NOT NULL,
  tags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cooldown_days INTEGER NOT NULL DEFAULT 45,
  last_used_at TIMESTAMPTZ,
  use_count INTEGER NOT NULL DEFAULT 0,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS palmistry_entries (
  id BIGSERIAL PRIMARY KEY,
  entry_key TEXT NOT NULL UNIQUE,
  brand_group_id BIGINT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('en', 'hi')),
  pillar TEXT NOT NULL CHECK (pillar IN ('lines', 'mounts', 'marks', 'digits', 'shapes_nails', 'dual_combos')),
  category TEXT NOT NULL,
  sub_topic TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  palm_feature_key TEXT NOT NULL,
  target_mount_key TEXT,
  mark_key TEXT,
  hand_side TEXT NOT NULL DEFAULT 'right' CHECK (hand_side IN ('right', 'left', 'dual')),
  zoom_mode TEXT NOT NULL DEFAULT 'full' CHECK (zoom_mode IN ('full', 'closeup')),
  where_to_look TEXT NOT NULL DEFAULT '',
  meaning TEXT NOT NULL DEFAULT '',
  variation_note TEXT NOT NULL DEFAULT '',
  dominant_check TEXT NOT NULL DEFAULT '',
  takeaway TEXT NOT NULL DEFAULT '',
  caution TEXT NOT NULL DEFAULT '',
  short_caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT NOT NULL DEFAULT '',
  cooldown_days INTEGER NOT NULL DEFAULT 45,
  last_used_at TIMESTAMPTZ,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Non-destructive column upgrades for existing PostgreSQL installs
ALTER TABLE render_jobs
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS locked_by TEXT,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

ALTER TABLE phrases
  ADD COLUMN IF NOT EXISTS brand_category_id BIGINT,
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT;

ALTER TABLE phrase_history
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT;

ALTER TABLE prediction_history
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT;

ALTER TABLE social_account_profiles
  ADD COLUMN IF NOT EXISTS gcp_project_id TEXT NOT NULL DEFAULT 'default',
  ADD COLUMN IF NOT EXISTS warmup_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS warmup_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS account_niche TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS watermark_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rest_days_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS hashtag_pack_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cta_variant TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS policy_paused BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS rate_limit_usage_pct INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rate_limit_reset_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT;

ALTER TABLE social_publish_queue
  ADD COLUMN IF NOT EXISTS account_id BIGINT,
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT,
  ADD COLUMN IF NOT EXISTS category_id BIGINT,
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'video',
  ADD COLUMN IF NOT EXISTS media_paths_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS language_scope TEXT NOT NULL DEFAULT 'hi',
  ADD COLUMN IF NOT EXISTS content_hash TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS dry_run BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS scheduled_date_ist TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS correlation_id TEXT,
  ADD COLUMN IF NOT EXISTS locked_by TEXT,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS error_class TEXT NOT NULL DEFAULT 'NONE';

ALTER TABLE image_carousels
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT,
  ADD COLUMN IF NOT EXISTS category_id BIGINT;

ALTER TABLE youtube_quota_usage
  ADD COLUMN IF NOT EXISTS gcp_project_id TEXT NOT NULL DEFAULT 'default';

-- Performance, Multi-Brand Isolation & SKIP LOCKED Queue Indexes
CREATE INDEX IF NOT EXISTS idx_pg_daily_content_lookup ON daily_content (date, location_id, content_type);
CREATE INDEX IF NOT EXISTS idx_pg_phrase_history_used ON phrase_history (phrase_id, used_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_render_jobs_status ON render_jobs (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_render_jobs_queue ON render_jobs (status, next_retry_at, locked_until, created_at)
  WHERE status IN ('PENDING', 'QUEUED', 'RETRYING');
CREATE INDEX IF NOT EXISTS idx_pg_audit_logs_created ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_social_queue_due ON social_publish_queue (status, scheduled_for_utc);
CREATE INDEX IF NOT EXISTS idx_pg_social_queue_claim ON social_publish_queue (platform, scheduled_for_utc, locked_until)
  WHERE status = 'SCHEDULED' AND approval_status = 'approved';
CREATE INDEX IF NOT EXISTS idx_pg_social_queue_account_pub ON social_publish_queue (account_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_social_queue_platform_pub ON social_publish_queue (platform, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_social_queue_approval ON social_publish_queue (approval_status, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_social_queue_idempotency_unique ON social_publish_queue (idempotency_key)
  WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
CREATE INDEX IF NOT EXISTS idx_pg_social_profiles_platform ON social_account_profiles (platform, is_enabled);
CREATE INDEX IF NOT EXISTS idx_pg_social_profiles_brand ON social_account_profiles (brand_group_id);
CREATE INDEX IF NOT EXISTS idx_pg_carousels_date ON image_carousels (date, content_type, language);
CREATE INDEX IF NOT EXISTS idx_pg_automation_logs_created ON automation_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_yt_quota_project ON youtube_quota_usage (date_utc, gcp_project_id);
CREATE INDEX IF NOT EXISTS idx_pg_publish_attempts_mode_created ON publish_attempts (mode, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_publish_attempts_platform ON publish_attempts (platform, status);
CREATE INDEX IF NOT EXISTS idx_pg_publish_attempts_account ON publish_attempts (account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_publish_attempts_corr ON publish_attempts (correlation_id);
CREATE INDEX IF NOT EXISTS idx_pg_publish_attempts_run ON publish_attempts (run_id);
CREATE INDEX IF NOT EXISTS idx_pg_publish_steps_attempt ON publish_step_events (attempt_id, id ASC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_brand_groups_category_unique ON brand_groups (category_id)
  WHERE category_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pg_brand_designs_brand ON brand_designs (brand_group_id, is_active);
CREATE INDEX IF NOT EXISTS idx_pg_category_designs_cat ON category_designs (category_id, is_active);
CREATE INDEX IF NOT EXISTS idx_pg_dosh_upay_brand ON dosh_upay_entries (brand_group_id, is_active);
CREATE INDEX IF NOT EXISTS idx_pg_vastu_rules_brand ON vastu_rules_entries (brand_group_id, is_active);
CREATE INDEX IF NOT EXISTS idx_pg_palmistry_brand ON palmistry_entries (brand_group_id, language, is_active);

-- =============================================================================
-- Additive v2 Migrations: Complete Brand Isolation, Provenance & Diagnostics
-- =============================================================================
ALTER TABLE brand_groups
  ADD COLUMN IF NOT EXISTS logo_asset_id BIGINT,
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS default_schedule_json JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE social_account_profiles
  ADD COLUMN IF NOT EXISTS last_published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_diagnostics_json JSONB;

ALTER TABLE render_jobs
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT,
  ADD COLUMN IF NOT EXISTS generation_source TEXT NOT NULL DEFAULT 'manual_studio',
  ADD COLUMN IF NOT EXISTS generation_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE media_assets
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT,
  ADD COLUMN IF NOT EXISTS generation_source TEXT NOT NULL DEFAULT 'manual_studio',
  ADD COLUMN IF NOT EXISTS generation_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE daily_content
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT,
  ADD COLUMN IF NOT EXISTS generation_source TEXT NOT NULL DEFAULT 'manual_studio',
  ADD COLUMN IF NOT EXISTS generation_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE image_carousels
  ADD COLUMN IF NOT EXISTS generation_source TEXT NOT NULL DEFAULT 'manual_studio',
  ADD COLUMN IF NOT EXISTS generation_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE automation_logs
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT;

ALTER TABLE publish_attempts
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT;

ALTER TABLE automation_runs
  ADD COLUMN IF NOT EXISTS brand_group_id BIGINT;

CREATE INDEX IF NOT EXISTS idx_pg_render_jobs_brand ON render_jobs (brand_group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_media_assets_brand ON media_assets (brand_group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_daily_content_brand ON daily_content (brand_group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_carousels_brand ON image_carousels (brand_group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_social_queue_brand ON social_publish_queue (brand_group_id, status, scheduled_for_utc);
CREATE INDEX IF NOT EXISTS idx_pg_automation_logs_brand ON automation_logs (brand_group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_publish_attempts_brand ON publish_attempts (brand_group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pg_automation_runs_brand ON automation_runs (brand_group_id, started_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_render_jobs_brand_group') THEN
    ALTER TABLE render_jobs ADD CONSTRAINT fk_render_jobs_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_media_assets_brand_group') THEN
    ALTER TABLE media_assets ADD CONSTRAINT fk_media_assets_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_daily_content_brand_group') THEN
    ALTER TABLE daily_content ADD CONSTRAINT fk_daily_content_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_image_carousels_brand_group') THEN
    ALTER TABLE image_carousels ADD CONSTRAINT fk_image_carousels_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_social_queue_brand_group') THEN
    ALTER TABLE social_publish_queue ADD CONSTRAINT fk_social_queue_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_automation_logs_brand_group') THEN
    ALTER TABLE automation_logs ADD CONSTRAINT fk_automation_logs_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_publish_attempts_brand_group') THEN
    ALTER TABLE publish_attempts ADD CONSTRAINT fk_publish_attempts_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_automation_runs_brand_group') THEN
    ALTER TABLE automation_runs ADD CONSTRAINT fk_automation_runs_brand_group
      FOREIGN KEY (brand_group_id) REFERENCES brand_groups(id) ON DELETE SET NULL;
  END IF;
END $$;

