import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBrandHashtags,
  buildFollowCtaLabel,
  resolveBrandIdentity,
  scopeBrandTemplatePool,
  selectStarterDesignTemplateIds,
  validateBrandReadiness,
} from './brandIsolation';
import { pickRotatedTemplate } from './templateRotation';

describe('brandIsolation pure domain logic', () => {
  it('resolves unique brand identity defaults without leaking Dashamarg into custom brands', () => {
    const brandA = resolveBrandIdentity({ name: 'Surya Gyan' });
    assert.equal(brandA.brandWordmark, 'Surya Gyan');
    assert.equal(brandA.handleLabel, '@suryagyan');
    assert.equal(brandA.websiteLabel, 'suryagyan.com');
    assert.equal(brandA.hashtagBase, '#SuryaGyan');

    const ctaEn = buildFollowCtaLabel(brandA, false);
    const ctaHi = buildFollowCtaLabel(brandA, true);
    assert.equal(ctaEn, 'FOLLOW @suryagyan');
    assert.equal(ctaHi, 'फॉलो करें @suryagyan');

    const tags = buildBrandHashtags(['#Rashifal', '#Dashamarg', '#VedicAstrology'], brandA);
    assert.equal(tags.includes('#Dashamarg'), false);
    assert.equal(tags.includes('#SuryaGyan'), true);
  });

  it('respects explicit custom brand handle, website, and wordmark overrides', () => {
    const custom = resolveBrandIdentity({
      name: 'Brand Two',
      brandWordmark: 'PanchangPro',
      handleLabel: 'panchangpro_hi',
      websiteLabel: 'panchangpro.in',
      hashtagBase: 'PanchangPro',
    });
    assert.equal(custom.brandWordmark, 'PanchangPro');
    assert.equal(custom.handleLabel, '@panchangpro_hi');
    assert.equal(custom.websiteLabel, 'panchangpro.in');
    assert.equal(custom.hashtagBase, '#PanchangPro');
  });

  it('selects accurate starter design packs for 72 all, 36 light, 36 dark, and per-lord', () => {
    assert.equal(selectStarterDesignTemplateIds('all72').length, 72);
    assert.equal(selectStarterDesignTemplateIds('light36').length, 36);
    assert.equal(selectStarterDesignTemplateIds('dark36').length, 36);
    assert.equal(selectStarterDesignTemplateIds('lord', 'ganesh').length, 12);
    assert.equal(selectStarterDesignTemplateIds('lord', 'hanuman').length, 12);
  });

  it('never leaks global templates when strictIsolation is true and brand design pool is empty', () => {
    const emptyPool = scopeBrandTemplatePool([], { enabled: true, pool: 'all', lordKey: 'all' }, true);
    assert.equal(emptyPool.length, 0);

    assert.throws(
      () =>
        pickRotatedTemplate({
          config: { enabled: true, pool: 'all', lordKey: 'all' },
          seedKey: 'brand-empty',
          allowedTemplateIds: [],
          strictAllowedOnly: true,
        }),
      /0 active designs/i
    );
  });

  it('keeps two brands template pools and rotation cycles completely separate', () => {
    const lightIds = selectStarterDesignTemplateIds('light36');
    const darkIds = selectStarterDesignTemplateIds('dark36');
    const lightSet = new Set(lightIds);
    const darkSet = new Set(darkIds);

    const usedA = new Set<string>();
    const usedB = new Set<string>();

    for (let i = 0; i < 6; i++) {
      const pickA = pickRotatedTemplate({
        config: { enabled: true, pool: 'all', lordKey: 'all', avoidSameDayRepeats: true },
        seedKey: `brand_a|item_${i}`,
        usedIdsToday: usedA,
        allowedTemplateIds: lightIds,
        strictAllowedOnly: true,
      });
      assert.equal(lightSet.has(pickA.template.id), true);
      assert.equal(pickA.themeTone, 'light');

      const pickB = pickRotatedTemplate({
        config: { enabled: true, pool: 'all', lordKey: 'all', avoidSameDayRepeats: true },
        seedKey: `brand_b|item_${i}`,
        usedIdsToday: usedB,
        allowedTemplateIds: darkIds,
        strictAllowedOnly: true,
      });
      assert.equal(darkSet.has(pickB.template.id), true);
      assert.equal(pickB.themeTone, 'dark');
    }
    assert.equal(usedA.size, 6);
    assert.equal(usedB.size, 6);
  });

  it('validates per-brand readiness errors cleanly when designs or target-language hooks are missing', () => {
    const missingBoth = validateBrandReadiness({
      brandName: 'Brand X',
      activeDesignCount: 0,
      activeHookCountHi: 0,
      activeHookCountEn: 10,
      languageScope: 'hi',
    });
    assert.equal(missingBoth.ready, false);
    assert.equal(missingBoth.errors.length, 2);

    const missingEn = validateBrandReadiness({
      brandName: 'Brand Common',
      activeDesignCount: 12,
      activeHookCountHi: 15,
      activeHookCountEn: 0,
      languageScope: 'common',
    });
    assert.equal(missingEn.ready, false);
    assert.equal(missingEn.errors.length, 1);

    const readyBrand = validateBrandReadiness({
      brandName: 'Dashamarg Rashifal',
      activeDesignCount: 36,
      activeHookCountHi: 248,
      activeHookCountEn: 0,
      languageScope: 'hi',
    });
    assert.equal(readyBrand.ready, true);
    assert.equal(readyBrand.errors.length, 0);
  });
});

describe('PostgreSQL per-brand isolation integration', () => {
  it('isolates designs, hooks, identity, and hook history strictly by brand_group_id with zero cross-brand fallback', async () => {
    const { createInMemoryPostgresDb } = await import('../server/db/database');
    const {
      upsertBrandGroup,
      deleteBrandGroup,
      runDailyAutopilotGeneration,
    } = await import('../server/services/autopilot_service');
    const {
      addBrandDesign,
      clearBrandDesigns,
      createBrandHook,
      deleteBrandHook,
      getAllowedTemplateIdsForBrand,
      getBrandIdentityForGroup,
      getBrandReadinessSummary,
      importBrandDesignPack,
      listBrandHooks,
    } = await import('../server/services/brand_studio_service');
    const { pickUniqueThreeRashiHook, selectUniquePhrase } = await import('../server/engines/uniqueness_engine');

    const db = await createInMemoryPostgresDb();

    // Seed an unassigned global hook to prove strict brand isolation ignores unassigned/other-brand rows
    await db.run(
      `INSERT INTO phrases (phrase_key, language, category, sentiment, text, tags, cooldown_days, brand_group_id, is_active)
       VALUES ('GLOBAL_UNASSIGNED_TEST', 'hi', 'hook', 'neutral', 'Global unassigned fallback should never appear in isolated brand', '[]', 14, NULL, 1)`
    );

    const brandA = await upsertBrandGroup(db, {
      name: 'Surya Gyan',
      languageScope: 'hi',
      brandWordmark: 'SURYA GYAN',
      handleLabel: '@suryagyan',
      websiteLabel: 'suryagyan.com',
      hashtagBase: 'SuryaGyan',
    });
    const brandB = await upsertBrandGroup(db, {
      name: 'Chandra Astro',
      languageScope: 'hi',
      brandWordmark: 'CHANDRA ASTRO',
      handleLabel: '@chandraastro',
      websiteLabel: 'chandraastro.in',
      hashtagBase: 'ChandraAstro',
    });

    // Brand B starts empty -> readiness fails cleanly & autopilot skips without generating
    const readinessBEmpty = await getBrandReadinessSummary(db, brandB.id);
    assert.equal(readinessBEmpty.readiness.ready, false);
    assert.equal(readinessBEmpty.activeDesignCount, 0);
    assert.equal(readinessBEmpty.activeHookCountHi, 0);

    const skippedB = await runDailyAutopilotGeneration(db, {
      brandGroupId: brandB.id,
      manualTrigger: true,
    });
    assert.equal(skippedB.decksCreated, 0);
    assert.match(skippedB.skippedReason || '', /0 active designs/i);

    // Give Brand A Light-36 + custom opening/3-rashi hooks
    await importBrandDesignPack(db, brandA.id, 'light36');
    const hookA1 = await createBrandHook(db, brandA.id, {
      text: 'सूर्य ज्ञान विशेष: आज मेष, सिंह और धनु राशि के लिए शुभ योग।',
      language: 'hi',
      category: 'reel_hook_3rashi',
    });
    const hookA2 = await createBrandHook(db, brandA.id, {
      text: 'सूर्य ज्ञान आज का महाउपाय और पंचांग संकेत जानिए।',
      language: 'hi',
      category: 'hook',
    });

    // Brand B still sees 0 hooks and 0 designs — never picks up Brand A's assets or global unassigned hooks
    const hookBWhenEmpty = await selectUniquePhrase(db, {
      language: 'hi',
      category: 'hook',
      referenceDateStr: '2026-12-20',
      seedHex: 'b001020304050607',
      alreadyChosenHashes: new Set<string>(),
      brandGroupId: brandB.id,
    });
    assert.equal(hookBWhenEmpty.phrase, null);

    // Now give Brand B Dark designs + its own hook
    await importBrandDesignPack(db, brandB.id, 'dark36');
    const hookB1 = await createBrandHook(db, brandB.id, {
      text: 'चन्द्र एस्ट्रो विशेष: आज रात मन और धन की दिशा बदल सकती है।',
      language: 'hi',
      category: 'hook',
    });

    const allowedA = await getAllowedTemplateIdsForBrand(db, brandA.id);
    const allowedB = await getAllowedTemplateIdsForBrand(db, brandB.id);
    assert.equal(allowedA.length, 36);
    assert.equal(allowedB.length, 36);
    assert.equal(allowedA.some((id) => allowedB.includes(id)), false);

    // Hook selection stays 100% isolated per brand
    const pickedA = await pickUniqueThreeRashiHook(db, {
      language: 'hi',
      date: '2026-12-20',
      signsLabel: 'मेष, सिंह, धनु',
      topSignLabel: 'मेष',
      varaLabel: 'रविवार',
      nakshatraLabel: 'अश्विनी',
      tithiLabel: 'एकादशी',
      chandraRashiLabel: 'मेष',
      seedHex: 'a001020304050607',
      brandGroupId: brandA.id,
    });
    assert.equal(pickedA.phraseId, hookA1.id);
    assert.equal(pickedA.hookText, hookA1.text);

    const pickedB = await selectUniquePhrase(db, {
      language: 'hi',
      category: 'hook',
      referenceDateStr: '2026-12-20',
      seedHex: 'b101020304050607',
      alreadyChosenHashes: new Set<string>(),
      brandGroupId: brandB.id,
    });
    assert.equal(pickedB.phrase?.id, hookB1.id);
    assert.equal(pickedB.phrase?.text, hookB1.text);

    // Deleting hookA2 or clearing designs on Brand A never mutates Brand B
    await deleteBrandHook(db, brandA.id, hookA2.id);
    await clearBrandDesigns(db, brandA.id);
    await addBrandDesign(db, brandA.id, { templateId: allowedA[0], displayName: 'Single A Design' });

    assert.equal((await getAllowedTemplateIdsForBrand(db, brandB.id)).length, 36);
    assert.equal((await listBrandHooks(db, brandB.id)).length, 1);

    // Separate brand identities
    const idA = await getBrandIdentityForGroup(db, brandA.id);
    const idB = await getBrandIdentityForGroup(db, brandB.id);
    assert.equal(idA.brandWordmark, 'SURYA GYAN');
    assert.equal(idA.websiteLabel, 'suryagyan.com');
    assert.equal(idB.brandWordmark, 'CHANDRA ASTRO');
    assert.equal(idB.websiteLabel, 'chandraastro.in');

    // Deleting Brand A purges only Brand A's assets
    await deleteBrandGroup(db, brandA.id);
    assert.equal((await listBrandHooks(db, brandB.id)).length, 1);
    assert.equal((await getAllowedTemplateIdsForBrand(db, brandB.id)).length, 36);

    await db.close();
  });

  it('creates isolated Rashifal, Panchang, and Numerology brands with all 72 designs and strictly topic-matched hooks', async () => {
    const { createInMemoryPostgresDb } = await import('../server/db/database');
    const { upsertBrandGroup } = await import('../server/services/autopilot_service');
    const {
      getAllowedTemplateIdsForBrand,
      getBrandIdentityForGroup,
      getBrandReadinessSummary,
      listBrandHooks,
    } = await import('../server/services/brand_studio_service');
    const { generateDailyNumerologyAll } = await import('../server/engines/numerology_engine');
    const { assembleNumerologyScript } = await import('../server/engines/interpretation_engine');

    const db = await createInMemoryPostgresDb();

    // Seed representative global starter hooks for Rashifal & Panchang
    await db.run(
      `INSERT INTO phrases (phrase_key, language, category, sentiment, text, tags, cooldown_days, brand_group_id, is_active)
       VALUES
         ('HOOK_HI_DASH', 'hi', 'hook', 'neutral', 'दशमार्ग वैदिक स्टूडियो में आपका स्वागत है — जानिए आज की तिथि और नक्षत्र।', '["panchang"]', 14, NULL, 1),
         ('HOOK_EN_DASH', 'en', 'hook', 'neutral', 'Welcome to Dashamarg Vedic Insights. Explore today’s Panchang Tithi and Nakshatra.', '["panchang"]', 14, NULL, 1),
         ('REEL3_HI_01', 'hi', 'reel_hook_3rashi', 'positive', '{SIGNS} — {VARA} को बड़ी सफलता!', '["reel3"]', 14, NULL, 1),
         ('REEL3_EN_01', 'en', 'reel_hook_3rashi', 'positive', '{SIGNS} — strong shift this {VARA}!', '["reel3"]', 14, NULL, 1)`
    );

    const rashifalBrand = await upsertBrandGroup(db, {
      name: 'Rashifal',
      languageScope: 'common',
      contentTypes: ['rashifal'],
      signMode: 'triple4',
      starterDesignPreset: 'all72',
      starterHookPack: 'rashifal',
    });
    const panchangBrand = await upsertBrandGroup(db, {
      name: 'Panchang',
      languageScope: 'common',
      contentTypes: ['panchang'],
      signMode: 'none',
      starterDesignPreset: 'all72',
      starterHookPack: 'panchang',
    });
    const numerologyBrand = await upsertBrandGroup(db, {
      name: 'Numerology',
      languageScope: 'common',
      contentTypes: ['numerology'],
      signMode: 'none',
      starterDesignPreset: 'all72',
      starterHookPack: 'numerology',
    });

    assert.equal((await getAllowedTemplateIdsForBrand(db, rashifalBrand.id)).length, 72);
    assert.equal((await getAllowedTemplateIdsForBrand(db, panchangBrand.id)).length, 72);
    assert.equal((await getAllowedTemplateIdsForBrand(db, numerologyBrand.id)).length, 72);

    const rHooks = await listBrandHooks(db, rashifalBrand.id);
    const pHooks = await listBrandHooks(db, panchangBrand.id);
    const nHooks = await listBrandHooks(db, numerologyBrand.id);

    assert.equal(rHooks.length, 2);
    assert.equal(rHooks.every((h) => h.category === 'reel_hook_3rashi'), true);
    assert.equal(pHooks.length, 2);
    assert.equal(pHooks.every((h) => h.category === 'hook'), true);
    assert.equal(pHooks.some((h) => /dashamarg|दशमार्ग/i.test(h.text)), false);
    assert.equal(nHooks.length, 60);
    assert.equal(nHooks.filter((h) => h.language === 'hi').length, 30);
    assert.equal(nHooks.filter((h) => h.language === 'en').length, 30);

    assert.equal((await getBrandReadinessSummary(db, rashifalBrand.id)).readiness.ready, true);
    assert.equal((await getBrandReadinessSummary(db, panchangBrand.id)).readiness.ready, true);
    assert.equal((await getBrandReadinessSummary(db, numerologyBrand.id)).readiness.ready, true);

    const numData = generateDailyNumerologyAll('2026-12-20').numbers[0];
    const numIdentity = await getBrandIdentityForGroup(db, numerologyBrand.id);
    const nScript = await assembleNumerologyScript(numData, 'en', db, {
      brandGroupId: numerologyBrand.id,
      brandIdentity: numIdentity,
    });
    assert.equal(nScript.phraseIds.length, 1);
    assert.equal(nHooks.some((h) => h.id === nScript.phraseIds[0]), true);
    assert.equal(nScript.ctaText.includes('numerology.com'), true);
    assert.equal(/dashamarg\.com/i.test(nScript.script), false);

    await db.close();
  });

  it('validates resolveBrandTestPlan and runs accurate Video, Carousel, and Image tests across isolated brands', async () => {
    const os = await import('os');
    const path = await import('path');
    const fs = await import('fs');
    const { createInMemoryPostgresDb } = await import('../server/db/database');
    const { upsertBrandGroup } = await import('../server/services/autopilot_service');
    const { getAllowedTemplateIdsForBrand } = await import('../server/services/brand_studio_service');
    const { runBrandTestGeneration } = await import('../server/services/brand_test_service');

    const { resolveBrandTestPlan } = await import('./brandIsolation');

    // Pure plan check: rejects foreign template ID
    assert.throws(
      () =>
        resolveBrandTestPlan({
          brandName: 'Rashifal',
          languageScope: 'common',
          contentTypes: ['rashifal'],
          signMode: 'triple4',
          videoFormat: 'vertical',
          allowedTemplateIds: ['vedic_broadcast_reel'],
          activeHookCountHi: 10,
          activeHookCountEn: 10,
          requested: {
            mediaType: 'video',
            contentType: 'rashifal',
            templateId: 'brahma_royal_amethyst_gold',
          },
          seedKey: 'test_seed',
        }),
      /not in "Rashifal"'s active isolated design library/i
    );

    // Pure plan check: rejects disallowed topic for strict Rashifal brand
    assert.throws(
      () =>
        resolveBrandTestPlan({
          brandName: 'Rashifal',
          languageScope: 'common',
          contentTypes: ['rashifal'],
          signMode: 'triple4',
          videoFormat: 'vertical',
          allowedTemplateIds: ['vedic_broadcast_reel'],
          activeHookCountHi: 10,
          activeHookCountEn: 10,
          requested: {
            mediaType: 'video',
            contentType: 'numerology',
          },
          seedKey: 'test_seed',
        }),
      /scoped to \[rashifal\]/i
    );

    const db = await createInMemoryPostgresDb();

    await db.run(
      `INSERT INTO locations (id, name, state, country, latitude, longitude, elevation, timezone, is_default)
       VALUES ('ludhiana-in', 'Ludhiana', 'Punjab', 'India', 30.901, 75.8573, 247, 'Asia/Kolkata', 1)`
    );

    await db.run(
      `INSERT INTO phrases (phrase_key, language, category, sentiment, text, tags, cooldown_days, brand_group_id, is_active)
       VALUES
         ('HOOK_HI_P1', 'hi', 'hook', 'neutral', 'दशमार्ग पंचांग — आज {VARA} की तिथि और शुभ मुहूर्त जानें।', '["panchang"]', 14, NULL, 1),
         ('HOOK_EN_P1', 'en', 'hook', 'neutral', 'Dashamarg Daily Panchang — check today auspicious Rahu Kaal and Tithi.', '["panchang"]', 14, NULL, 1),
         ('REEL3_HI_T1', 'hi', 'reel_hook_3rashi', 'positive', '{SIGNS} — {VARA} को {TOP_SIGN} के लिए विशेष धन और प्रगति योग!', '["reel3"]', 14, NULL, 1),
         ('REEL3_EN_T1', 'en', 'reel_hook_3rashi', 'positive', '{SIGNS} — {TOP_SIGN} leads strong momentum this {VARA} under {NAKSHATRA}!', '["reel3"]', 14, NULL, 1)`
    );

    const rashifalBrand = await upsertBrandGroup(db, {
      name: 'Rashifal',
      languageScope: 'common',
      contentTypes: ['rashifal'],
      signMode: 'triple4',
      starterDesignPreset: 'light36',
      starterHookPack: 'rashifal',
    });
    const panchangBrand = await upsertBrandGroup(db, {
      name: 'Panchang',
      languageScope: 'common',
      contentTypes: ['panchang'],
      signMode: 'none',
      starterDesignPreset: 'dark36',
      starterHookPack: 'panchang',
    });
    const numerologyBrand = await upsertBrandGroup(db, {
      name: 'Numerology',
      languageScope: 'common',
      contentTypes: ['numerology'],
      signMode: 'none',
      starterDesignPreset: 'all72',
      starterHookPack: 'numerology',
    });

    const rashifalDesigns = await getAllowedTemplateIdsForBrand(db, rashifalBrand.id);

    // 1. Rashifal 3-Rashi Video Test
    const rVideo = await runBrandTestGeneration(db, rashifalBrand.id, {
      mediaType: 'video',
      contentType: 'rashifal',
      language: 'hi',
      rashiMode: 'triple',
      batchIndex: 0,
      templateId: rashifalDesigns[0],
      date: '2026-12-20',
      locationId: 'ludhiana-in',
    });
    assert.equal(rVideo.mediaType, 'video');
    assert.equal(rVideo.templateId, rashifalDesigns[0]);
    assert.equal(rVideo.slides?.length, 5);
    assert.equal(rVideo.hookInfo?.phraseKey.includes('REEL3_HI_T1'), true);
    assert.equal(/\{SIGNS\}|\{VARA\}|\{TOP_SIGN\}/.test(rVideo.hookInfo?.hookText || ''), false);
    assert.equal(rVideo.hashtags.includes('#Rashifal'), true);
    assert.equal(rVideo.hashtags.includes('#Dashamarg'), false);
    assert.equal(rVideo.checks.every((c) => c.ok), true);

    // 2. Rashifal Carousel Test (PNG deck with expanded hook, zero raw tokens)
    const rCarousel = await runBrandTestGeneration(db, rashifalBrand.id, {
      mediaType: 'carousel',
      contentType: 'rashifal',
      language: 'en',
      signOrNumber: 'all12',
      templateId: rashifalDesigns[1],
      date: '2026-12-20',
      locationId: 'ludhiana-in',
    });
    assert.equal(rCarousel.mediaType, 'carousel');
    assert.equal((rCarousel.deck?.slideCount || 0) > 1, true);
    assert.equal(Boolean(rCarousel.hookInfo?.hookText), true);
    assert.equal(/\{SIGNS\}|\{VARA\}|\{NAKSHATRA\}|\{TOP_SIGN\}/.test(rCarousel.hookInfo?.hookText || ''), false);
    assert.equal(rCarousel.checks.every((c) => c.ok), true);
    // Clean up generated test carousel PNG folder created by test
    if (rCarousel.deck?.filePaths[0]) {
      fs.rmSync(path.dirname(rCarousel.deck.filePaths[0]), { recursive: true, force: true });
    }

    // 3. Panchang Single Image Test
    const pImage = await runBrandTestGeneration(db, panchangBrand.id, {
      mediaType: 'image',
      contentType: 'panchang',
      language: 'en',
      date: '2026-12-20',
      locationId: 'ludhiana-in',
    });
    assert.equal(pImage.mediaType, 'image');
    assert.equal(pImage.deck?.slideCount, 1);
    assert.equal(pImage.identity.websiteLabel, 'panchang.com');
    assert.equal(/dashamarg/i.test(pImage.hookInfo?.hookText || ''), false);
    assert.equal(pImage.checks.every((c) => c.ok), true);
    if (pImage.deck?.filePaths[0]) {
      fs.rmSync(path.dirname(pImage.deck.filePaths[0]), { recursive: true, force: true });
    }

    // 4. Numerology Video Test
    const nVideo = await runBrandTestGeneration(db, numerologyBrand.id, {
      mediaType: 'video',
      contentType: 'numerology',
      language: 'en',
      signOrNumber: 'mulank-3',
      date: '2026-12-20',
      locationId: 'ludhiana-in',
    });
    assert.equal(nVideo.mediaType, 'video');
    assert.equal(nVideo.contentType, 'numerology');
    assert.equal(nVideo.slides?.length, 4);
    assert.equal(nVideo.identity.handleLabel, '@numerology');
    assert.equal(Boolean(nVideo.hookInfo?.hookText), true);
    assert.equal(nVideo.checks.every((c) => c.ok), true);

    assert.ok(os.tmpdir());
    await db.close();
  });

  it('unwraps nested { job } video polling responses and detects transient 502/503 gateway errors', async () => {
    const { isTransientGatewayErrorMessage, unwrapVideoJobStatus } = await import('./brandIsolation');

    assert.deepEqual(
      unwrapVideoJobStatus({
        job: { job_id: 'vid_1', status: 'RUNNING', progress: 42, error_message: null },
      }),
      { status: 'RUNNING', progress: 42, error: null }
    );

    assert.deepEqual(
      unwrapVideoJobStatus({
        job: { job_id: 'vid_2', status: 'completed', progress: 100, error_message: null },
      }),
      { status: 'COMPLETED', progress: 100, error: null }
    );

    assert.deepEqual(
      unwrapVideoJobStatus({
        job: { status: 'FAILED', progress: 15, error_message: 'TTS timeout' },
      }),
      { status: 'FAILED', progress: 15, error: 'TTS timeout' }
    );

    assert.deepEqual(unwrapVideoJobStatus(null), {
      status: 'QUEUED',
      progress: 0,
      error: null,
    });

    assert.equal(isTransientGatewayErrorMessage('Request failed (502)'), true);
    assert.equal(isTransientGatewayErrorMessage('HTTP 503 Service Unavailable'), true);
    assert.equal(isTransientGatewayErrorMessage('Failed to fetch'), true);
    assert.equal(isTransientGatewayErrorMessage('HTTP 400 Bad Request'), false);
  });

  it('rotates designs across repeated Test Lab auto-rotate runs for video, image, and carousel without repeating until pool exhausts', async () => {
    const path = await import('path');
    const fs = await import('fs');
    const { createInMemoryPostgresDb } = await import('../server/db/database');
    const { upsertBrandGroup } = await import('../server/services/autopilot_service');
    const { addBrandDesign, createBrandHook } = await import('../server/services/brand_studio_service');
    const { runBrandTestGeneration } = await import('../server/services/brand_test_service');
    const { computeTestRotationCycleState, selectStarterDesignTemplateIds } = await import('./brandIsolation');

    // Pure cycle helper check
    const ids3 = ['t1', 't2', 't3'];
    const c1 = computeTestRotationCycleState({ historyNewestFirst: [], eligibleTemplateIds: ids3 });
    assert.equal(c1.usedIds.size, 0);
    assert.equal(c1.previousLastId, null);
    assert.equal(c1.cycle, 1);

    const c2 = computeTestRotationCycleState({
      historyNewestFirst: [
        { templateId: 't2', autoRotate: true, rotationCycle: 1 },
        { templateId: 't1', autoRotate: false, rotationCycle: 1 }, // manual pick ignored
        { templateId: 't1', autoRotate: true, rotationCycle: 1 },
      ],
      eligibleTemplateIds: ids3,
    });
    assert.equal(c2.cycle, 1);
    assert.equal(c2.previousLastId, 't2');
    assert.deepEqual(Array.from(c2.usedIds).sort(), ['t1', 't2']);

    const cReset = computeTestRotationCycleState({
      historyNewestFirst: [
        { templateId: 't3', autoRotate: true, rotationCycle: 1 },
        { templateId: 't2', autoRotate: true, rotationCycle: 1 },
        { templateId: 't1', autoRotate: true, rotationCycle: 1 },
      ],
      eligibleTemplateIds: ids3,
    });
    assert.equal(cReset.cycle, 2);
    assert.equal(cReset.usedIds.size, 0);
    assert.equal(cReset.previousLastId, 't3');

    // Full DB integration test with 4 designs across video, image, and carousel
    const db = await createInMemoryPostgresDb();
    await db.run(
      `INSERT INTO locations (id, name, state, country, latitude, longitude, elevation, timezone, is_default)
       VALUES ('ludhiana-in', 'Ludhiana', 'Punjab', 'India', 30.901, 75.8573, 247, 'Asia/Kolkata', 1)`
    );

    const brand = await upsertBrandGroup(db, {
      name: 'RotateLab',
      languageScope: 'common',
      contentTypes: ['rashifal'],
      signMode: 'triple4',
    });
    const starter4 = selectStarterDesignTemplateIds('all72').slice(0, 4);
    for (const id of starter4) {
      await addBrandDesign(db, brand.id, { templateId: id });
    }
    await createBrandHook(db, brand.id, {
      text: '{SIGNS} — {VARA} को {TOP_SIGN} के लिए विशेष योग!',
      language: 'hi',
      category: 'reel_hook_3rashi',
    });
    await createBrandHook(db, brand.id, {
      text: '{SIGNS} — strong focus for {TOP_SIGN} this {VARA}!',
      language: 'en',
      category: 'reel_hook_3rashi',
    });

    // 4 consecutive auto-rotated Video tests on identical inputs must visit all 4 distinct designs
    const videoPicked: string[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await runBrandTestGeneration(db, brand.id, {
        mediaType: 'video',
        contentType: 'rashifal',
        language: 'hi',
        rashiMode: 'triple',
        batchIndex: 0,
        templateId: 'auto',
        date: '2026-12-20',
        locationId: 'ludhiana-in',
      });
      videoPicked.push(res.templateId);
    }
    assert.equal(new Set(videoPicked).size, 4, `Expected 4 distinct video designs, got ${videoPicked.join(', ')}`);

    // 5th auto-rotated run resets cycle cleanly and must NOT repeat the 4th pick back-to-back
    const fifth = await runBrandTestGeneration(db, brand.id, {
      mediaType: 'video',
      contentType: 'rashifal',
      language: 'hi',
      rashiMode: 'triple',
      batchIndex: 0,
      templateId: 'auto',
      date: '2026-12-20',
      locationId: 'ludhiana-in',
    });
    assert.notEqual(fifth.templateId, videoPicked[3]);

    // Consecutive Image & Carousel tests must also rotate cleanly without repeating
    const imgRes = await runBrandTestGeneration(db, brand.id, {
      mediaType: 'image',
      contentType: 'rashifal',
      language: 'en',
      signOrNumber: 'mesh',
      templateId: 'auto',
      date: '2026-12-20',
      locationId: 'ludhiana-in',
    });
    assert.notEqual(imgRes.templateId, fifth.templateId);
    if (imgRes.deck?.filePaths[0]) {
      fs.rmSync(path.dirname(imgRes.deck.filePaths[0]), { recursive: true, force: true });
    }

    const carRes = await runBrandTestGeneration(db, brand.id, {
      mediaType: 'carousel',
      contentType: 'rashifal',
      language: 'en',
      signOrNumber: 'all12',
      templateId: 'auto',
      date: '2026-12-20',
      locationId: 'ludhiana-in',
    });
    assert.notEqual(carRes.templateId, imgRes.templateId);
    assert.notEqual(carRes.templateId, fifth.templateId);
    if (carRes.deck?.filePaths[0]) {
      fs.rmSync(path.dirname(carRes.deck.filePaths[0]), { recursive: true, force: true });
    }

    await db.close();
  });

  it('parses render job language badges & routes HI/EN channels accurately within one Brand Set', async () => {
    const { parseRenderJobMeta } = await import('./brandIsolation');
    const hiMeta = parseRenderJobMeta(
      JSON.stringify({
        language: 'hi',
        contentType: 'rashifal',
        signOrNumber: '3rashi_1',
        tripleSigns: ['mesh', 'vrishabh', 'mithun'],
        manualTrigger: true,
      })
    );
    assert.equal(hiMeta.language, 'hi');
    assert.equal(hiMeta.summaryLabel, 'Mesh · Vrishabh · Mithun');
    assert.equal(hiMeta.manualTrigger, true);

    const enMeta = parseRenderJobMeta(
      JSON.stringify({ language: 'en', contentType: 'numerology', signOrNumber: 'mulank-5' })
    );
    assert.equal(enMeta.language, 'en');
    assert.equal(enMeta.summaryLabel, 'Mulank 5');
    assert.equal(enMeta.manualTrigger, false);

    const { createInMemoryPostgresDb } = await import('../server/db/database');
    const {
      upsertSocialProfile,
      queueVideoToMatchingAccounts,
      upsertBrandGroup,
    } = await import('../server/services/autopilot_service');

    const db = await createInMemoryPostgresDb();
    const brand = await upsertBrandGroup(db, {
      name: 'Rashifal Bilingual',
      languageScope: 'common',
      contentTypes: ['rashifal'],
      signMode: 'triple4',
    });

    const hiChan = await upsertSocialProfile(db, {
      platform: 'youtube',
      accountLabel: 'Rashifal Hindi YT',
      languageScope: 'hi',
      brandGroupId: brand.id,
      contentTypes: ['rashifal'],
      allowedFormats: ['video'],
      dailyCap: 4,
      minIntervalMinutes: 60,
      isEnabled: true,
      tosComplianceAck: true,
      credentials: { clientId: 'c1', clientSecret: 's1', refreshToken: 'r1' },
    });
    const enChan = await upsertSocialProfile(db, {
      platform: 'youtube',
      accountLabel: 'Rashifal English YT',
      languageScope: 'en',
      brandGroupId: brand.id,
      contentTypes: ['rashifal'],
      allowedFormats: ['video'],
      dailyCap: 4,
      minIntervalMinutes: 60,
      isEnabled: true,
      tosComplianceAck: true,
      credentials: { clientId: 'c2', clientSecret: 's2', refreshToken: 'r2' },
    });

    await queueVideoToMatchingAccounts(db, {
      jobId: 'vid_hi_1',
      contentType: 'rashifal',
      signOrNumber: '3rashi_1',
      language: 'hi',
      format: 'vertical',
      title: 'आज का राशिफल',
      caption: 'मेष वृषभ मिथुन',
      hashtags: '#Rashifal',
      mediaPath: '/tmp/hi.mp4',
      dateIst: '2026-12-21',
      brandGroupId: brand.id,
      accountIds: [hiChan.id, enChan.id],
    });
    await queueVideoToMatchingAccounts(db, {
      jobId: 'vid_en_1',
      contentType: 'rashifal',
      signOrNumber: '3rashi_1',
      language: 'en',
      format: 'vertical',
      title: 'Daily Horoscope',
      caption: 'Aries Taurus Gemini',
      hashtags: '#Horoscope',
      mediaPath: '/tmp/en.mp4',
      dateIst: '2026-12-21',
      brandGroupId: brand.id,
      accountIds: [hiChan.id, enChan.id],
    });

    const rows = await db.all<{ job_id: string; account_id: number; language_scope: string }>(
      `SELECT job_id, account_id, language_scope FROM social_publish_queue ORDER BY id ASC`
    );
    assert.equal(rows.length, 2);
    assert.equal(rows.find((r) => r.job_id === 'vid_hi_1')?.account_id, hiChan.id);
    assert.equal(rows.find((r) => r.job_id === 'vid_en_1')?.account_id, enChan.id);
    await db.close();
  });
});



