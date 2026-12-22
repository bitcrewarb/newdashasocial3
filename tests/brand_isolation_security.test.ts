import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createInMemoryPostgresDb, initPostgresSchema } from '../src/server/db/database';
import {
  clearBrandFailedItems,
  deleteBrandGroup,
  deleteBrandVideoJob,
  deleteSocialQueueItem,
  getBrandDashboard,
  getBrandsSummary,
  getBrandUnifiedContent,
  listAutomationLogs,
  publishSocialQueueItemNow,
  queueDeckToMatchingAccounts,
  queueVideoToMatchingAccounts,
  saveAutopilotConfig,
  upsertBrandGroup,
  upsertSocialProfile,
  verifySocialProfileConnection,
} from '../src/server/services/autopilot_service';
import { generateCarouselOrImageDeck } from '../src/server/engines/carousel_engine';
import { listPublishAttempts, startPublishAttempt } from '../src/server/services/publish_audit_service';
import { listDeadLetterJobs } from '../src/server/services/worker_pool_service';
import { recoverQueuedRenderJobs } from '../src/server/services/auto_pipeline_service';
import { renderVideoJob } from '../src/server/engines/video_engine';
import { issueAccessToken } from '../src/server/core/security';

test('Brand isolation blocks cross-brand explicit accountIds for decks and videos', async () => {
  const db = await createInMemoryPostgresDb();
  await initPostgresSchema(db);
  await db.run(
    `INSERT INTO locations (id, name, state, country, latitude, longitude, timezone, is_default)
     VALUES ('ludhiana-in', 'Ludhiana', 'Punjab', 'India', 30.901, 75.8573, 'Asia/Kolkata', TRUE)
     ON CONFLICT (id) DO NOTHING`
  );

  const brandA = await upsertBrandGroup(db, {
    name: 'Brand Alpha',
    languageScope: 'hi',
    contentTypes: ['panchang', 'rashifal'],
    includeVideos: true,
    includeCarousels: true,
    includeImages: true,
  });

  const brandB = await upsertBrandGroup(db, {
    name: 'Brand Beta',
    languageScope: 'hi',
    contentTypes: ['panchang', 'rashifal'],
    includeVideos: true,
    includeCarousels: true,
    includeImages: true,
  });

  const accA = await upsertSocialProfile(db, {
    brandGroupId: brandA.id,
    platform: 'instagram',
    accountLabel: 'Alpha IG',
    handle: '@alpha_ig',
    languageScope: 'hi',
    contentTypes: ['panchang', 'rashifal'],
    allowedFormats: ['video', 'carousel', 'image'],
    dailyCap: 5,
    minIntervalMinutes: 30,
    isEnabled: true,
  });

  const accB = await upsertSocialProfile(db, {
    brandGroupId: brandB.id,
    platform: 'instagram',
    accountLabel: 'Beta IG',
    handle: '@beta_ig',
    languageScope: 'hi',
    contentTypes: ['panchang', 'rashifal'],
    allowedFormats: ['video', 'carousel', 'image'],
    dailyCap: 5,
    minIntervalMinutes: 30,
    isEnabled: true,
  });

  const deckA = await generateCarouselOrImageDeck(db, {
    date: '2026-12-22',
    locationId: 'ludhiana-in',
    mediaType: 'image',
    contentType: 'panchang',
    language: 'hi',
    format: '4:5',
    brandGroupId: brandA.id,
    generationSource: 'manual_studio',
    generationReason: 'Isolation test deck for Brand A',
  });
  assert.ok(deckA.filePaths.length > 0, 'Deck should generate image files');

  // Attempt to queue Brand A's deck onto Brand B's account explicitly -> MUST be blocked
  const deckResult = await queueDeckToMatchingAccounts(db, {
    deckId: deckA.id,
    accountIds: [accB.id],
    dateIst: '2026-12-22',
    dryRun: true,
  });
  assert.equal(deckResult.scheduledCount, 0, 'Cross-brand deck queue must schedule 0 posts');
  assert.ok(
    deckResult.skippedReasons.some((r) => r.toLowerCase().includes('brand isolation')),
    `Expected brand isolation skip reason, got: ${deckResult.skippedReasons.join('; ')}`
  );

  // Attempt to queue Brand A's video onto Brand B's account explicitly -> MUST be blocked
  const vidResult = await queueVideoToMatchingAccounts(db, {
    jobId: 'vid_isolation_test_a',
    contentType: 'rashifal',
    signOrNumber: 'mesh',
    language: 'hi',
    format: 'vertical',
    title: 'Alpha Video',
    caption: 'Test',
    hashtags: '#alpha',
    mediaPath: deckA.filePaths[0],
    dateIst: '2026-12-22',
    dryRun: true,
    brandGroupId: brandA.id,
    accountIds: [accB.id],
  });
  assert.equal(vidResult.scheduledCount, 0, 'Cross-brand video queue must schedule 0 posts');
  assert.ok(
    vidResult.skippedReasons.some((r) => r.toLowerCase().includes('brand isolation')),
    `Expected brand isolation skip reason for video, got: ${vidResult.skippedReasons.join('; ')}`
  );

  // Legitimate same-brand queue succeeds
  const okResult = await queueDeckToMatchingAccounts(db, {
    deckId: deckA.id,
    accountIds: [accA.id],
    dateIst: '2026-12-22',
    dryRun: true,
  });
  assert.equal(okResult.scheduledCount, 1, 'Same-brand deck queue should schedule 1 post');

  // Brand summary, dashboard, unified content, logs, attempts, DLQ isolation checks
  const summary = await getBrandsSummary(db);
  assert.equal(summary.brands.length, 2);

  const dashA = await getBrandDashboard(db, brandA.id);
  const dashB = await getBrandDashboard(db, brandB.id);
  assert.ok(dashA && dashB);
  assert.ok(Array.isArray(dashA.generatingQueue), 'Brand dashboard should expose generatingQueue');
  assert.equal(dashA.accounts.length, 1);
  assert.equal(dashA.accounts[0].id, accA.id);
  assert.equal(dashB.accounts.length, 1);
  assert.equal(dashB.accounts[0].id, accB.id);

  // Insert a failed render job for Brand A to verify generatingQueue + failure reason exposure
  await db.run(
    `INSERT INTO render_jobs (
       job_id, brand_group_id, status, progress, format, theme, input_manifest,
       error_message, generation_reason, created_at
     ) VALUES (?, ?, 'FAILED', 45, 'vertical', 'Royal Saffron', ?, ?, ?, CURRENT_TIMESTAMP)`,
    'vid_failed_brand_a',
    brandA.id,
    JSON.stringify({
      title: 'Failed Render Sample',
      contentType: 'rashifal',
      language: 'hi',
      signOrNumber: 'mesh',
    }),
    'FFmpeg exited with code 1 during audio muxing',
    'Scheduled test batch'
  );
  const dashAWithFail = await getBrandDashboard(db, brandA.id);
  assert.ok(dashAWithFail?.generatingQueue.some((j) => j.jobId === 'vid_failed_brand_a' && j.errorMessage?.includes('FFmpeg')));

  const contentA = await getBrandUnifiedContent(db, brandA.id, { kind: 'all', limit: 20 });
  const contentB = await getBrandUnifiedContent(db, brandB.id, { kind: 'all', limit: 20 });
  const deckItemA = contentA.items.find((i) => i.title === deckA.title);
  assert.ok(deckItemA, 'Brand A unified content should include deckA');
  assert.ok(deckItemA.previewUrl?.startsWith('/public-media/carousel/'), `Expected signed carousel previewUrl, got ${deckItemA.previewUrl}`);
  assert.ok(!deckItemA.previewUrl?.includes('/api/v1'), 'previewUrl must not include /api/v1 prefix');
  assert.ok(deckItemA.previewSlides.length >= 1, 'Expected previewSlides populated');
  assert.ok(deckItemA.slideCount >= 1, 'Expected slideCount >= 1');
  assert.ok(deckItemA.downloadUrl?.startsWith('/carousels/'), `Expected /carousels downloadUrl, got ${deckItemA.downloadUrl}`);

  const failedItemA = contentA.items.find((i) => i.jobId === 'vid_failed_brand_a');
  assert.ok(failedItemA, 'Brand A unified content should include failed render job');
  assert.equal(failedItemA.status, 'FAILED');
  assert.equal(failedItemA.progress, 45);
  assert.ok(failedItemA.errorMessage?.includes('FFmpeg'));
  assert.equal(contentB.items.length, 0, 'Brand B must not see Brand A content');

  await startPublishAttempt(db, {
    jobId: 'vid_audit_a',
    accountId: accA.id,
    brandGroupId: brandA.id,
    accountLabel: accA.accountLabel,
    platform: 'instagram',
    mode: 'dry_run',
    mediaType: 'image',
    contentType: 'panchang',
    language: 'hi',
    title: 'Audit A',
    caption: 'Caption',
  });
  const attemptsA = await listPublishAttempts(db, { brandGroupId: brandA.id });
  const attemptsB = await listPublishAttempts(db, { brandGroupId: brandB.id });
  assert.ok(attemptsA.attempts.length >= 1);
  assert.equal(attemptsB.attempts.length, 0);

  const logsA = await listAutomationLogs(db, 50, { brandGroupId: brandA.id });
  assert.ok(logsA.length >= 0);
  const dlqB = await listDeadLetterJobs(db, 50, brandB.id);
  assert.equal(dlqB.length, 0);

  // Connection diagnostics returns structured result even when unconfigured
  const diag = await verifySocialProfileConnection(db, accA.id);
  assert.equal(typeof diag.status, 'string');
  assert.ok(Array.isArray(diag.checks));
  assert.ok(Array.isArray(diag.warnings));

  // Deleting Brand A cancels its scheduled queue items cleanly
  const delRes = await deleteBrandGroup(db, brandA.id);
  assert.equal(delRes.cancelledQueueCount, 1, 'Deleting brand must cancel its scheduled queue rows');

  // Verify access token issuance works with AuthUser role union
  const token = issueAccessToken({ id: 1, email: 'editor@example.com', fullName: 'Editor', role: 'editor' });
  assert.ok(token.length > 20);
  const app = express();
  assert.ok(app);

  // Verify QUEUED render jobs with incomplete manifests are marked FAILED instead of staying stuck at QUEUED 0%
  await db.run(
    `INSERT INTO render_jobs (job_id, job_type, status, progress, format, theme, input_manifest)
     VALUES ('vid_bad_queued_manifest', 'daily_auto_video', 'QUEUED', 0, 'vertical', 'Royal Saffron', '{}')`
  );
  await recoverQueuedRenderJobs(db);
  const badRow = await db.get<{ status: string; error_message: string | null }>(
    `SELECT status, error_message FROM render_jobs WHERE job_id = 'vid_bad_queued_manifest'`
  );
  assert.equal(badRow?.status, 'FAILED');
  assert.ok(badRow?.error_message?.includes('Incomplete render manifest'));

  // Verify pre-render validation errors inside renderVideoJob update render_jobs to FAILED
  await db.run(
    `INSERT INTO render_jobs (job_id, job_type, status, progress, format, theme, input_manifest)
     VALUES ('vid_zero_slides', 'video_render', 'QUEUED', 0, 'vertical', 'Royal Saffron', '{}')`
  );
  await assert.rejects(
    () =>
      renderVideoJob(db, {
        jobId: 'vid_zero_slides',
        title: 'Zero Slides',
        format: 'vertical',
        themeName: 'Royal Saffron',
        slides: [],
        language: 'hi',
        includeAudio: false,
        voiceProvider: 'edge_neural_swara',
      }),
    /zero slides/i
  );
  const zeroRow = await db.get<{ status: string; error_message: string | null }>(
    `SELECT status, error_message FROM render_jobs WHERE job_id = 'vid_zero_slides'`
  );
  assert.equal(zeroRow?.status, 'FAILED');
  assert.ok(zeroRow?.error_message?.toLowerCase().includes('zero slides'));

  await db.close();
});

test('Deleting and clearing failed items enforces strict brand isolation', async () => {
  const db = await createInMemoryPostgresDb();
  await initPostgresSchema(db);

  const brandA = await upsertBrandGroup(db, {
    name: 'Delete Scope A',
    languageScope: 'hi',
    contentTypes: ['panchang'],
    includeVideos: true,
    includeCarousels: true,
    includeImages: true,
  });
  const brandB = await upsertBrandGroup(db, {
    name: 'Delete Scope B',
    languageScope: 'hi',
    contentTypes: ['panchang'],
    includeVideos: true,
    includeCarousels: true,
    includeImages: true,
  });

  await db.run(
    `INSERT INTO render_jobs (job_id, brand_group_id, status, progress, format, theme, input_manifest, error_message)
     VALUES
       ('fail_a_1', ?, 'FAILED', 10, 'vertical', 'Royal Saffron', '{"title":"Fail A1"}', 'Render error A'),
       ('fail_b_1', ?, 'FAILED', 10, 'vertical', 'Royal Saffron', '{"title":"Fail B1"}', 'Render error B')`,
    brandA.id,
    brandB.id
  );

  await db.run(
    `INSERT INTO social_publish_queue (
       job_id, brand_group_id, platform, media_type, content_type, zodiac_or_number, language_scope, format, title, caption,
       media_path, scheduled_date_ist, scheduled_for_utc, status, error_message
     ) VALUES
       ('fail_a_1', ?, 'youtube', 'video', 'panchang', 'daily', 'hi', 'vertical', 'Fail Queue A', 'Cap', '/tmp/a.mp4', '2026-12-22', NOW(), 'FAILED', 'Upload error'),
       ('uploading_a_1', ?, 'youtube', 'video', 'panchang', 'daily', 'hi', 'vertical', 'Uploading A', 'Cap', '/tmp/a2.mp4', '2026-12-22', NOW(), 'UPLOADING', NULL),
       ('fail_b_1', ?, 'youtube', 'video', 'panchang', 'daily', 'hi', 'vertical', 'Fail Queue B', 'Cap', '/tmp/b.mp4', '2026-12-22', NOW(), 'FAILED', 'Upload error B')`,
    brandA.id,
    brandA.id,
    brandB.id
  );

  const uploadingRow = await db.get<{ id: number }>(
    `SELECT id FROM social_publish_queue WHERE job_id = 'uploading_a_1'`
  );
  assert.ok(uploadingRow);
  await assert.rejects(() => deleteSocialQueueItem(db, uploadingRow.id), /actively uploading/i);

  const clearRes = await clearBrandFailedItems(db, brandA.id);
  assert.equal(clearRes.deletedVideos, 1);
  assert.equal(clearRes.deletedQueueItems, 1);

  const remainingA = await db.all(`SELECT job_id FROM render_jobs WHERE brand_group_id = ?`, brandA.id);
  const remainingB = await db.all(`SELECT job_id FROM render_jobs WHERE brand_group_id = ?`, brandB.id);
  assert.equal(remainingA.length, 0, 'Brand A failed render job should be deleted');
  assert.equal(remainingB.length, 1, 'Brand B failed render job must remain untouched');

  const delB = await deleteBrandVideoJob(db, 'fail_b_1');
  assert.equal(delB.deleted, true);
  assert.equal(delB.deletedQueueItems, 1);
  const afterDelB = await db.all(`SELECT job_id FROM render_jobs WHERE brand_group_id = ?`, brandB.id);
  assert.equal(afterDelB.length, 0);

  await db.close();
});

test('publishSocialQueueItemNow publishes a scheduled post immediately and removes it from queued state', async () => {
  const db = await createInMemoryPostgresDb();
  await initPostgresSchema(db);
  await db.run(
    `INSERT INTO locations (id, name, state, country, latitude, longitude, timezone, is_default)
     VALUES ('ludhiana-in', 'Ludhiana', 'Punjab', 'India', 30.901, 75.8573, 'Asia/Kolkata', TRUE)
     ON CONFLICT (id) DO NOTHING`
  );

  const brand = await upsertBrandGroup(db, {
    name: 'Instant Post Brand',
    languageScope: 'hi',
    contentTypes: ['panchang'],
    includeVideos: true,
    includeCarousels: true,
    includeImages: true,
    autoPostEnabled: false,
  });

  const acc = await upsertSocialProfile(db, {
    brandGroupId: brand.id,
    platform: 'instagram',
    accountLabel: 'Instant IG',
    handle: '@instant_ig',
    languageScope: 'hi',
    contentTypes: ['panchang'],
    allowedFormats: ['image', 'carousel'],
    dailyCap: 5,
    minIntervalMinutes: 30,
    isEnabled: true,
  });

  const deck = await generateCarouselOrImageDeck(db, {
    date: '2026-12-22',
    locationId: 'ludhiana-in',
    mediaType: 'image',
    contentType: 'panchang',
    language: 'hi',
    format: '4:5',
    brandGroupId: brand.id,
    generationSource: 'manual_studio',
    generationReason: 'Instant publish test',
  });

  const queued = await queueDeckToMatchingAccounts(db, {
    deckId: deck.id,
    accountIds: [acc.id],
    dateIst: '2026-12-22',
    dryRun: true,
  });
  assert.equal(queued.scheduledCount, 1);

  const qRow = await db.get<{ id: number; status: string }>(
    `SELECT id, status FROM social_publish_queue WHERE brand_group_id = ?`,
    brand.id
  );
  assert.ok(qRow);
  assert.equal(qRow.status, 'SCHEDULED');

  const pubRes = await publishSocialQueueItemNow(db, qRow.id);
  assert.equal(pubRes.found, true);
  assert.equal(pubRes.ok, true);
  assert.equal(pubRes.status, 'PUBLISHED');

  const dash = await getBrandDashboard(db, brand.id);
  assert.equal(dash?.upcomingQueue.length, 0, 'Published post must no longer appear in upcomingQueue');

  const content = await getBrandUnifiedContent(db, brand.id, { kind: 'all', limit: 20 });
  const item = content.items.find((i) => i.deckKey === deck.deckKey);
  assert.ok(item);
  assert.equal(item.destinations[0]?.status, 'PUBLISHED');

  // When global Dry Run is turned OFF (Live), Post Now must NOT simulate dry-run even on rows previously queued with dry_run=1
  await saveAutopilotConfig(db, { dryRun: false });
  const deck2 = await generateCarouselOrImageDeck(db, {
    date: '2026-12-23',
    locationId: 'ludhiana-in',
    mediaType: 'image',
    contentType: 'panchang',
    language: 'hi',
    format: '4:5',
    brandGroupId: brand.id,
    generationSource: 'manual_studio',
    generationReason: 'Live override test',
  });
  const queued2 = await queueDeckToMatchingAccounts(db, {
    deckId: deck2.id,
    accountIds: [acc.id],
    dateIst: '2026-12-23',
    dryRun: true,
  });
  assert.equal(queued2.scheduledCount, 1);
  const qRow2 = await db.get<{ id: number }>(
    `SELECT id FROM social_publish_queue WHERE brand_group_id = ? AND status = 'SCHEDULED'`,
    brand.id
  );
  assert.ok(qRow2);
  const liveAttempt = await publishSocialQueueItemNow(db, qRow2.id);
  assert.notEqual(liveAttempt.outcome, 'dry_run_simulated', 'Post Now must not dry-run when global Dry Run is OFF');
  assert.equal(liveAttempt.dryRun, false);

  await db.close();
});


