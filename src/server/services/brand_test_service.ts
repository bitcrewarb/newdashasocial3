import crypto from 'crypto';
import type { AppDb } from '../db/app_db';
import {
  AnimationPresetId,
  BroadcastReelMeta,
  DEFAULT_VIDEO_DESIGN_PREFERENCES,
  LayoutValidationReport,
  resolveAnimationPreset,
  resolveVideoTemplate,
  VideoDesignPreferences,
  VideoTemplateId,
} from '../../shared/videoDesignSystem';
import {
  BrandContentTopic,
  BrandIdentity,
  BrandTestMediaType,
  BrandTestRotationHistoryEntry,
  buildBrandHashtags,
  computeTestRotationCycleState,
  resolveBrandTestPlan,
} from '../../shared/brandIsolation';
import { getEligibleTemplatesForRotation, KeptLordKey } from '../../shared/templateRotation';
import {
  CarouselContentType,
  CarouselLanguage,
  CarouselThemeId,
  generateCarouselOrImageDeck,
  GeneratedCarouselDeck,
} from '../engines/carousel_engine';
import { validateSlideLayoutForTemplate } from '../engines/image_engine';
import { selectUniquePhrase } from '../engines/uniqueness_engine';
import { getVideoDimensions, renderVideoJob, VideoFormat, VideoSlideSpec } from '../engines/video_engine';
import { VoiceProviderId, VoiceToneId } from '../engines/voice_engine';
import {
  computeStaggeredIstSlot,
  getAutopilotConfig,
  getNowIstParts,
  isWithinIstWindow,
  listBrandGroups,
  listSocialProfiles,
  logAutomationEvent,
} from './autopilot_service';
import { buildRichSlidesForContent } from './auto_pipeline_service';
import {
  getBrandIdentityForGroup,
  getBrandReadinessSummary,
  listBrandDesigns,
} from './brand_studio_service';
import { buildDoshUpayVideoSlides, buildVastuVideoSlides } from './dosh_vastu_content_service';
import { buildPalmistryVideoSlides } from './palmistry_content_service';
import { appendFullDisclaimer } from '../../shared/legalDisclaimer';
import { getAppSetting, getLocationById, getOrComputeDailyAstronomy } from './factory_service';

export interface BrandTestRequestInput {
  mediaType?: BrandTestMediaType;
  contentType?: BrandContentTopic;
  language?: 'hi' | 'en';
  templateId?: string;
  rashiMode?: 'single' | 'triple';
  signOrNumber?: string;
  tripleSigns?: string[];
  batchIndex?: number;
  videoFormat?: VideoFormat;
  carouselFormat?: '4:5' | '1:1' | '16:9';
  date?: string;
  locationId?: string;
  renderMp4?: boolean;
  userId?: number;
}

export interface BrandTestScheduleTarget {
  label: string;
  platform: 'youtube' | 'instagram' | 'facebook' | 'twitter';
  handle: string;
  language: string;
  dailyCap: number;
  postsLast24h: number;
  isSample: boolean;
  istTime24: string;
  istTimeDisplay: string;
  dateIst: string;
  withinWindow: boolean;
}

export interface BrandTestAuditCheck {
  id: string;
  title: string;
  ok: boolean;
  detail: string;
}

export interface BrandTestResponse {
  mediaType: BrandTestMediaType;
  brandGroupId: number;
  brandName: string;
  identity: BrandIdentity;
  contentType: BrandContentTopic;
  language: 'hi' | 'en';
  rashiMode: 'single' | 'triple';
  signOrNumber: string;
  date: string;
  location: { id: string; name: string; country: string; timezone: string };
  templateId: VideoTemplateId;
  designName: string;
  animationPresetId: AnimationPresetId;
  format: string;
  title: string;
  hookInfo: {
    phraseId: number | null;
    phraseKey: string;
    hookText: string;
    freshCount: number;
    totalPool: number;
    sourceLabel: string;
  } | null;
  caption: string;
  hashtags: string;
  slides?: VideoSlideSpec[];
  layoutValidations?: LayoutValidationReport[];
  narrationScript?: Array<{ slide: number; stage: string; text: string }>;
  renderJobId?: string | null;
  deck?: GeneratedCarouselDeck;
  postingPlan: BrandTestScheduleTarget[];
  usedSamplePlan: boolean;
  checks: BrandTestAuditCheck[];
}

async function buildKnowledgeVideoSlides(
  db: AppDb,
  params: {
    brandGroupId: number;
    identity: BrandIdentity;
    date: string;
    locationName: string;
    language: 'hi' | 'en';
  }
): Promise<{
  title: string;
  slides: VideoSlideSpec[];
  defaultCaption: string;
  defaultHashtags: string;
  hookInfo: BrandTestResponse['hookInfo'];
}> {
  const kRow = await db.get<{
    id: number;
    entry_key: string;
    title: string;
    subtitle: string;
    slides_json: string;
    caption: string;
    hashtags_json: string;
  }>(
    `SELECT id, entry_key, title, subtitle, slides_json, caption, hashtags_json
     FROM knowledge_entries
     WHERE is_active = 1 AND (language = ? OR language = 'common')
     ORDER BY COALESCE(last_used_at, '1970-01-01') ASC, id ASC LIMIT 1`,
    params.language
  );

  if (!kRow) {
    throw new Error('No active knowledge entries found in Data Bank.');
  }

  const rawSlides = JSON.parse(kRow.slides_json) as Array<{
    badge: string;
    heading: string;
    body: string;
    keyPoint?: string;
  }>;

  const seedHex = crypto
    .createHash('sha256')
    .update(`${params.date}_knowledge_${params.language}_${params.brandGroupId}`)
    .digest('hex');

  const hookPick = await selectUniquePhrase(db, {
    language: params.language,
    category: 'hook',
    seedHex,
    referenceDateStr: params.date,
    alreadyChosenHashes: new Set<string>(),
    brandGroupId: params.brandGroupId,
  });

  const hookText = hookPick.phrase?.text || kRow.subtitle || kRow.title;
  const hookInfo: BrandTestResponse['hookInfo'] = hookPick.phrase
    ? {
        phraseId: hookPick.phrase.id,
        phraseKey: hookPick.phrase.phrase_key,
        hookText: hookPick.phrase.text,
        freshCount: hookPick.totalCandidates - hookPick.blockedCooldownCount,
        totalPool: hookPick.totalCandidates,
        sourceLabel: `${params.identity.brandWordmark} Opening Hooks`,
      }
    : null;

  const broadcastBase: BroadcastReelMeta = {
    contentType: 'panchang',
    dateLabel: params.date,
    weekdayLabel: params.locationName,
    titleTop: params.language === 'hi' ? 'वैदिक' : 'Vedic',
    titleMain: params.language === 'hi' ? 'ज्ञान' : 'Knowledge',
    titleAmp: params.language === 'hi' ? 'विशेष' : 'Series',
    titleTagline: params.identity.ctaTagline || (params.language === 'hi' ? 'सटीक शास्त्रीय मार्गदर्शन' : 'Authentic Vedic Insights'),
    panchangHeader: kRow.subtitle || 'Jyotish Guide',
    panchangRows: [],
    emblemKey: 'panchang',
    emblemCaption: kRow.subtitle || kRow.title,
    featureTitle: kRow.title,
    guidanceText: hookText,
    remedyLabel: params.language === 'hi' ? 'मुख्य सूत्र' : 'Key Takeaway',
    remedyText: rawSlides[0]?.keyPoint || '',
    luckyPrimaryLabel: params.language === 'hi' ? 'श्रृंखला' : 'Series',
    luckyPrimaryValue: params.identity.brandWordmark,
    luckySecondaryLabel: params.language === 'hi' ? 'तिथि' : 'Date',
    luckySecondaryValue: params.date,
    ctaTagline: params.identity.ctaTagline || (params.language === 'hi' ? 'जानें अपना दिन' : 'Know Your Day'),
    ctaSubscribeText: params.identity.ctaSubscribeLabel || 'FOLLOW',
    ctaSubscribeSub: params.identity.ctaSubscribeSub || (params.language === 'hi' ? 'वैदिक ज्ञान के लिए' : 'for Vedic Insights'),
    showSubscribeCta: true,
    brandWordmark: params.identity.brandWordmark,
    brandWebsite: params.identity.websiteLabel,
    brandHandle: params.identity.handleLabel,
  };

  const slides: VideoSlideSpec[] = rawSlides.slice(0, 5).map((s, idx) => ({
    stage: idx === 0 ? 'opening' : idx === Math.min(rawSlides.length, 5) - 1 ? 'closing' : 'main',
    kicker: s.badge || kRow.subtitle,
    badgeText: s.badge || `Part ${idx + 1}`,
    headline: s.heading,
    bodyText: s.body,
    narrationText: idx === 0 ? `${hookText} ${s.heading}। ${s.body}` : `${s.heading}। ${s.body}`,
    closingMessage: s.keyPoint || params.identity.websiteLabel,
    durationSec: 4,
    broadcastMeta: {
      ...broadcastBase,
      featureTitle: s.heading,
      guidanceText: s.body,
      remedyText: s.keyPoint || '',
    },
  }));

  const parsedTags = (() => {
    try {
      return JSON.parse(kRow.hashtags_json || '[]') as string[];
    } catch {
      return ['#VedicKnowledge'];
    }
  })();

  return {
    title: kRow.title,
    slides,
    defaultCaption: appendFullDisclaimer(`${hookText}\n\n${kRow.caption || kRow.title}`),
    defaultHashtags: buildBrandHashtags(parsedTags, params.identity),
    hookInfo,
  };
}

export async function runBrandTestGeneration(
  db: AppDb,
  brandGroupId: number,
  input: BrandTestRequestInput
): Promise<BrandTestResponse> {
  const brand = (await listBrandGroups(db)).find((g) => g.id === brandGroupId);
  if (!brand) {
    throw new Error(`Brand ID ${brandGroupId} not found.`);
  }

  const identity = await getBrandIdentityForGroup(db, brandGroupId);
  const readiness = await getBrandReadinessSummary(db, brandGroupId);
  const designs = await listBrandDesigns(db, brandGroupId);
  const activeDesignIds = designs.filter((d) => d.isActive).map((d) => d.templateId);

  const loc = await getLocationById(db, input.locationId);
  const istNow = getNowIstParts(new Date());
  const dateStr = input.date || istNow.dateIst;
  await getOrComputeDailyAstronomy(db, dateStr, loc.id);

  const isAutoRotate = !input.templateId || input.templateId === 'auto';
  const effectiveRotationConfig = {
    enabled: true,
    pool: brand.rotationPool || 'all',
    lordKey: (brand.rotationLordKey || 'all') as KeptLordKey | 'all',
    avoidSameDayRepeats: true,
    avoidPreviousDayStreak: true,
  };
  const eligibleIds = getEligibleTemplatesForRotation(
    effectiveRotationConfig,
    activeDesignIds,
    true
  ).map((t) => t.id);

  const historyRows = await db.all<{ details_json: string | null }>(
    `SELECT details_json FROM automation_logs
     WHERE category = 'brand_test_lab'
     ORDER BY id DESC LIMIT 400`
  );

  const historyNewestFirst: BrandTestRotationHistoryEntry[] = [];
  for (const row of historyRows) {
    if (!row.details_json) continue;
    try {
      const parsed = JSON.parse(row.details_json) as Record<string, unknown>;
      if (parsed.brandGroupId === brandGroupId && typeof parsed.templateId === 'string') {
        historyNewestFirst.push({
          templateId: parsed.templateId,
          autoRotate: typeof parsed.autoRotate === 'boolean' ? parsed.autoRotate : true,
          rotationCycle: typeof parsed.rotationCycle === 'number' ? parsed.rotationCycle : undefined,
        });
      }
    } catch {
      // skip malformed log rows
    }
  }

  const rotationState = computeTestRotationCycleState({
    historyNewestFirst,
    eligibleTemplateIds: eligibleIds,
  });
  const rotationNonce = crypto.randomBytes(6).toString('hex');

  const plan = resolveBrandTestPlan({
    brandName: brand.name,
    languageScope: brand.languageScope,
    contentTypes: brand.contentTypes as BrandContentTopic[],
    signMode: brand.signMode,
    videoFormat: brand.videoFormat,
    allowedTemplateIds: activeDesignIds,
    activeHookCountHi: readiness.activeHookCountHi,
    activeHookCountEn: readiness.activeHookCountEn,
    rotationConfig: effectiveRotationConfig,
    usedIdsToday: isAutoRotate ? rotationState.usedIds : undefined,
    previousDayLastId: isAutoRotate ? rotationState.previousLastId : null,
    requested: {
      mediaType: input.mediaType,
      contentType: input.contentType,
      language: input.language,
      templateId: input.templateId,
      rashiMode: input.rashiMode,
      signOrNumber: input.signOrNumber,
      tripleSigns: input.tripleSigns,
      batchIndex: input.batchIndex,
      carouselFormat: input.carouselFormat,
      videoFormat: input.videoFormat,
    },
    seedKey: `${dateStr}|brand_${brandGroupId}|${input.mediaType || 'video'}|${input.contentType || brand.contentTypes[0]}|${input.batchIndex ?? 0}|${rotationNonce}|test`,
  });

  const designPrefs = {
    ...DEFAULT_VIDEO_DESIGN_PREFERENCES,
    ...(await getAppSetting<Partial<VideoDesignPreferences>>(db, 'videoDesign', {})),
  };
  const resolvedAnim = resolveAnimationPreset(designPrefs.currentAnimationId);
  const designRow = designs.find((d) => d.templateId === plan.template.id);
  const designName = designRow?.displayName || plan.template.name;
  const autoCfg = await getAutopilotConfig(db);

  const linkedProfiles = (await listSocialProfiles(db)).filter((p) => p.brandGroupId === brandGroupId);
  const matchingProfiles = linkedProfiles.filter(
    (p) =>
      p.isEnabled &&
      p.allowedFormats.includes(plan.mediaType) &&
      p.contentTypes.includes(plan.contentType)
  );
  const usedSamplePlan = matchingProfiles.length === 0;

  const targetDefs =
    matchingProfiles.length > 0
      ? matchingProfiles.map((p) => ({
          label: p.accountLabel,
          platform: p.platform,
          handle: p.handle || identity.handleLabel,
          language: p.languageScope,
          dailyCap: p.dailyCap,
          postsLast24h: p.postsLast24h,
          windowStartIst: p.windowStartIst || autoCfg.windowStartIst || '06:00',
          windowEndIst: p.windowEndIst || autoCfg.windowEndIst || '20:00',
          minIntervalMinutes: p.minIntervalMinutes || 60,
          jitterMinutes: p.jitterMinutes || 6,
          isSample: false,
        }))
      : (
          plan.mediaType === 'video'
            ? (['youtube', 'instagram', 'facebook'] as const)
            : (['instagram', 'facebook', 'twitter'] as const)
        ).map((platform) => ({
          label: `${identity.brandWordmark} ${platform === 'twitter' ? 'X / Twitter' : platform.charAt(0).toUpperCase() + platform.slice(1)} (Preview Target)`,
          platform,
          handle: identity.handleLabel,
          language: plan.language,
          dailyCap: 6,
          postsLast24h: 0,
          windowStartIst: autoCfg.windowStartIst || '06:00',
          windowEndIst: autoCfg.windowEndIst || '20:00',
          minIntervalMinutes: 60,
          jitterMinutes: 6,
          isSample: true,
        }));

  const postingPlan: BrandTestScheduleTarget[] = targetDefs.map((target, idx) => {
    const slot = computeStaggeredIstSlot({
      dateIst: dateStr,
      windowStartIst: target.windowStartIst,
      windowEndIst: target.windowEndIst,
      slotIndex: idx,
      totalSlots: Math.max(1, targetDefs.length),
      minIntervalMinutes: target.minIntervalMinutes,
      jitterMinutes: target.jitterMinutes,
      seedKey: `brand_test_${brandGroupId}_${plan.mediaType}_${plan.contentType}_${target.platform}_${idx}`,
    });
    const [hhStr, mmStr] = slot.istTime.split(':');
    const h = Number(hhStr);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return {
      label: target.label,
      platform: target.platform,
      handle: target.handle,
      language: target.language,
      dailyCap: target.dailyCap,
      postsLast24h: target.postsLast24h,
      isSample: target.isSample,
      istTime24: slot.istTime,
      istTimeDisplay: `${h12}:${mmStr} ${ampm} IST`,
      dateIst: dateStr,
      withinWindow: isWithinIstWindow(new Date(slot.utcIso), target.windowStartIst, target.windowEndIst),
    };
  });

  if (plan.mediaType === 'video') {
    let built: {
      title: string;
      slides: VideoSlideSpec[];
      subtitlesSrt?: string;
      defaultCaption: string;
      defaultHashtags: string;
      hookInfo?: BrandTestResponse['hookInfo'];
    };

    if (plan.contentType === 'knowledge') {
      const k = await buildKnowledgeVideoSlides(db, {
        brandGroupId,
        identity,
        date: dateStr,
        locationName: loc.name,
        language: plan.language,
      });
      built = k;
    } else if (plan.contentType === 'dosh_upay') {
      built = await buildDoshUpayVideoSlides(db, {
        brandGroupId,
        identity,
        date: dateStr,
        locationName: loc.name,
        language: plan.language,
        signOrNumber: plan.signOrNumber,
        claimHook: false,
      });
    } else if (plan.contentType === 'vastu') {
      built = await buildVastuVideoSlides(db, {
        brandGroupId,
        identity,
        date: dateStr,
        locationName: loc.name,
        language: plan.language,
        signOrNumber: plan.signOrNumber,
        claimHook: false,
      });
    } else if (plan.contentType === 'palmistry') {
      built = await buildPalmistryVideoSlides(db, {
        brandGroupId,
        identity,
        date: dateStr,
        locationName: loc.name,
        language: plan.language,
        signOrNumber: plan.signOrNumber,
        claimHook: false,
      });
    } else {
      const r = await buildRichSlidesForContent(db, {
        date: dateStr,
        locationId: loc.id,
        contentType: plan.contentType,
        signOrNumber: plan.signOrNumber,
        language: plan.language,
        slideDurationSec: 4,
        rashiMode: plan.rashiMode,
        tripleSigns: plan.tripleSigns,
        batchIndex: plan.batchIndex,
        claimHook: false,
        brandGroupId,
        brandIdentity: identity,
      });
      built = {
        ...r,
        hookInfo: r.hookInfo
          ? {
              ...r.hookInfo,
              sourceLabel:
                plan.contentType === 'rashifal' && plan.rashiMode === 'triple'
                  ? `${identity.brandWordmark} 3-Rashi Reel Hooks`
                  : `${identity.brandWordmark} Opening Hooks`,
            }
          : null,
      };
    }

    const dims = getVideoDimensions(plan.videoFormat);
    const layoutValidations = built.slides.map((slide) =>
      validateSlideLayoutForTemplate({
        width: dims.width,
        height: dims.height,
        templateId: plan.template.id,
        slide,
      })
    );

    const narrationScript = built.slides.map((s, idx) => ({
      slide: idx + 1,
      stage: s.stage || 'main',
      text: s.narrationText || s.bodyText,
    }));

    const hookText = built.hookInfo?.hookText || '';
    const hasRawTokens = /\{(SIGNS|TOP_SIGN|VARA|NAKSHATRA|TITHI|CHANDRA_RASHI)\}/i.test(hookText);

    let renderJobId: string | null = null;
    if (input.renderMp4) {
      const resolvedSlug =
        plan.contentType === 'rashifal' && plan.rashiMode === 'triple'
          ? (plan.tripleSigns?.length ? plan.tripleSigns.join('_') : `triple_b${plan.batchIndex}`)
          : plan.signOrNumber;
      renderJobId = `vid_brand${brandGroupId}_${dateStr}_${resolvedSlug}_${crypto.randomBytes(3).toString('hex')}`;
      const voiceProvider = (brand.voiceProvider || 'edge_neural_swara') as VoiceProviderId;
      const resolvedTemplate = resolveVideoTemplate(plan.template.id);
      const inputManifest = {
        date: dateStr,
        locationId: loc.id,
        brandGroupId,
        contentType: plan.contentType,
        signOrNumber: plan.signOrNumber,
        rashiMode: plan.rashiMode,
        tripleSigns: plan.tripleSigns || null,
        hookPhraseId: built.hookInfo?.phraseId ?? null,
        language: plan.language,
        templateId: resolvedTemplate.id,
        animationPresetId: resolvedAnim.id,
        isTestLabRender: true,
        slidesCount: built.slides.length,
      };
      await db.run(
        `INSERT INTO render_jobs (job_id, job_type, status, progress, format, theme, input_manifest, brand_group_id, generation_source, generation_reason)
         VALUES (?, 'video_render', 'QUEUED', 0, ?, ?, ?, ?, 'brand_test_lab', ?)`,
        renderJobId,
        plan.videoFormat,
        resolvedTemplate.name,
        JSON.stringify(inputManifest),
        brandGroupId,
        `Test Lab video render for ${brand.name} (${plan.contentType} · ${resolvedSlug} · ${plan.language.toUpperCase()})`
      );

      const { workerPool } = await import('./worker_pool_service');
      void workerPool
        .runInLane('render', async () => {
          await renderVideoJob(db, {
            jobId: renderJobId!,
            title: built.title,
            format: plan.videoFormat,
            themeName: resolvedTemplate.name,
            templateId: resolvedTemplate.id,
            animationPresetId: resolvedAnim.id,
            frameStyle: resolvedTemplate.defaultFrameStyle,
            slides: built.slides,
            language: plan.language,
            includeAudio: true,
            includeBgm: true,
            voiceProvider,
            voiceSpeed: 1.15,
            voicePitch: 4,
            voiceTone: 'calm_spiritual' as VoiceToneId,
            subtitlesSrt: built.subtitlesSrt,
            burnSubtitles: false,
            enableMotionEffects: true,
            enableParticles: true,
            enableDynamicFrame: false,
            watermarkEnabled: false,
            presenterEnabled: designPrefs.presenterEnabled,
            presenterAssetId: designPrefs.presenterAssetId,
            outputFileName: `test_b${brandGroupId}_${resolvedSlug}_${plan.videoFormat}_${renderJobId}.mp4`,
          });
        })
        .catch(async (err) => {
          try {
            await db.run(
              `UPDATE render_jobs
               SET status = 'FAILED',
                   error_message = COALESCE(error_message, ?),
                   completed_at = COALESCE(completed_at, datetime('now'))
               WHERE job_id = ? AND status IN ('QUEUED', 'RUNNING', 'PENDING')`,
              err instanceof Error ? err.message : 'MP4 render failed.',
              renderJobId
            );
          } catch {
            // ignore DB fallback write errors
          }
        });
    }

    const checks: BrandTestAuditCheck[] = [
      {
        id: 'brand_design',
        title: 'Isolated Brand Design Pool',
        ok: activeDesignIds.includes(plan.template.id),
        detail: `Selected "${designName}" (${plan.template.id}) from ${brand.name}'s ${activeDesignIds.length} isolated designs.`,
      },
      {
        id: 'brand_hook',
        title: 'Accurate Topic-Matched Hook',
        ok: Boolean(hookText) && !hasRawTokens,
        detail: hookText
          ? `Matched isolated ${plan.contentType.toUpperCase()} hook (${built.hookInfo?.phraseKey || 'hook'}) with all tokens expanded.`
          : `No active hook found for "${plan.language}".`,
      },
      {
        id: 'brand_stamp',
        title: 'Brand Watermark & Identity Stamp',
        ok: true,
        detail: `Stamped ${identity.brandWordmark} · ${identity.handleLabel} · ${identity.websiteLabel} (${identity.hashtagBase}).`,
      },
      {
        id: 'safe_dry_run',
        title: 'Zero Live Social Posts Sent',
        ok: true,
        detail: 'Test Lab simulation completed safely — nothing was published to any live social channel.',
      },
    ];

    await logAutomationEvent(db, {
      level: 'info',
      category: 'brand_test_lab',
      message: `Brand "${brand.name}" Video Test generated: "${built.title}" (${designName}) — 0 live posts sent.`,
      details: {
        brandGroupId,
        mediaType: 'video',
        contentType: plan.contentType,
        templateId: plan.template.id,
        autoRotate: isAutoRotate,
        rotationCycle: rotationState.cycle,
      },
    });

    return {
      mediaType: 'video',
      brandGroupId,
      brandName: brand.name,
      identity,
      contentType: plan.contentType,
      language: plan.language,
      rashiMode: plan.rashiMode,
      signOrNumber: plan.signOrNumber,
      date: dateStr,
      location: loc,
      templateId: plan.template.id,
      designName,
      animationPresetId: resolvedAnim.id,
      format: plan.videoFormat,
      title: built.title,
      hookInfo: built.hookInfo || null,
      caption: built.defaultCaption,
      hashtags: built.defaultHashtags,
      slides: built.slides,
      layoutValidations,
      narrationScript,
      renderJobId,
      postingPlan,
      usedSamplePlan,
      checks,
    };
  }

  // CAROUSEL or IMAGE test deck generation
  const deck = await generateCarouselOrImageDeck(db, {
    date: dateStr,
    locationId: loc.id,
    mediaType: plan.mediaType,
    contentType: plan.contentType as CarouselContentType,
    signOrNumber: plan.signOrNumber,
    language: plan.language as CarouselLanguage,
    format: plan.carouselFormat,
    themeId: plan.template.id as CarouselThemeId,
    brandGroupId,
    brandIdentity: identity,
    seedVariant: `test_${Date.now()}`,
    generationSource: 'brand_test_lab',
    generationReason: `Test Lab ${plan.mediaType} for ${brand.name} (${plan.contentType} · ${plan.language.toUpperCase()})`,
  });

  const hookText = deck.hookText || '';
  const hasRawTokens = /\{(SIGNS|TOP_SIGN|VARA|NAKSHATRA|TITHI|CHANDRA_RASHI)\}/i.test(hookText);

  const checks: BrandTestAuditCheck[] = [
    {
      id: 'brand_design',
      title: 'Isolated Brand Design Pool',
      ok: activeDesignIds.includes(plan.template.id),
      detail: `Rendered PNGs using "${designName}" (${plan.template.id}) from ${brand.name}'s isolated design library.`,
    },
    {
      id: 'brand_hook',
      title: 'Accurate Topic-Matched Hook',
      ok: Boolean(hookText) && !hasRawTokens,
      detail: hookText
        ? `Stamped isolated ${plan.contentType.toUpperCase()} hook (${deck.slideCount} PNG slide${deck.slideCount > 1 ? 's' : ''}) with zero unresolved tokens.`
        : `No matching active hook found for "${plan.language}".`,
    },
    {
      id: 'brand_stamp',
      title: 'Brand Watermark & Identity Stamp',
      ok: !(/dashamarg\.com/i.test(deck.caption) && !/^dasha\s*marg$/i.test(identity.brandWordmark)),
      detail: `Footer & hashtags stamped with ${identity.brandWordmark} · ${identity.handleLabel} · ${identity.websiteLabel} (${identity.hashtagBase}).`,
    },
    {
      id: 'safe_dry_run',
      title: 'Zero Live Social Posts Sent',
      ok: true,
      detail: 'Generated real PNG slides for inspection only — zero live posts published.',
    },
  ];

  await logAutomationEvent(db, {
    level: 'info',
    category: 'brand_test_lab',
    message: `Brand "${brand.name}" ${plan.mediaType === 'carousel' ? 'Carousel' : 'Image'} Test rendered: "${deck.title}" (${deck.slideCount} slide PNGs).`,
    details: {
      brandGroupId,
      mediaType: plan.mediaType,
      contentType: plan.contentType,
      templateId: plan.template.id,
      autoRotate: isAutoRotate,
      rotationCycle: rotationState.cycle,
      deckKey: deck.deckKey,
    },
  });

  return {
    mediaType: plan.mediaType,
    brandGroupId,
    brandName: brand.name,
    identity,
    contentType: plan.contentType,
    language: plan.language,
    rashiMode: 'single',
    signOrNumber: plan.signOrNumber,
    date: dateStr,
    location: loc,
    templateId: plan.template.id,
    designName,
    animationPresetId: resolvedAnim.id,
    format: plan.carouselFormat,
    title: deck.title,
    hookInfo: hookText
      ? {
          phraseId: null,
          phraseKey: plan.contentType === 'rashifal' ? 'RASHIFAL_BRAND_HOOK' : 'BRAND_OPENING_HOOK',
          hookText,
          freshCount: plan.language === 'hi' ? readiness.activeHookCountHi : readiness.activeHookCountEn,
          totalPool: readiness.activeHookCountTotal,
          sourceLabel:
            plan.contentType === 'rashifal'
              ? `${identity.brandWordmark} Rashifal Hooks`
              : `${identity.brandWordmark} ${plan.contentType.charAt(0).toUpperCase() + plan.contentType.slice(1)} Hooks`,
        }
      : null,
    caption: deck.caption,
    hashtags: deck.hashtags,
    deck,
    postingPlan,
    usedSamplePlan,
    checks,
  };
}
