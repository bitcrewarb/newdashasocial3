import test from 'node:test';
import assert from 'node:assert/strict';
import { createInMemoryPostgresDb } from '../db/database';
import { runBrandTestGeneration } from './brand_test_service';
import { listBrandGroups, upsertBrandGroup } from './autopilot_service';
import { createBrandHook, importBrandDesignPack } from './brand_studio_service';
import { getLocationById, getOrComputeDailyAstronomy } from './factory_service';
import { generateAllTwelveRashifal } from '../engines/transit_engine';
import { generatePlatformCaptions } from '../engines/caption_engine';
import { formatCompliantPostCopy } from '../engines/social_publisher';
import { buildTemplateSlideSvg, resolveVideoTemplate } from '../../shared/videoDesignSystem';
import {
  FULL_DESCRIPTION_DISCLAIMER_TEXT,
  hasFullDisclaimer,
  hasMediaBottomNote,
  MEDIA_BOTTOM_NOTE_TEXT,
} from '../../shared/legalDisclaimer';
import { BrandContentTopic } from '../../shared/brandIsolation';

test('all brand topics & media types enforce exact bottom Note and full Disclaimer end-to-end', async () => {
  const db = await createInMemoryPostgresDb({ seed: true, seedBrands: true });

  try {

    const coreBrand = await upsertBrandGroup(db, {
      name: 'Core Astrology Studio',
      languageScope: 'common',
      brandWordmark: 'DASHAMARG',
      handleLabel: '@dashamarg',
      websiteLabel: 'dashamarg.com',
      hashtagBase: 'Dashamarg',
    });
    await importBrandDesignPack(db, coreBrand.id, 'all72');
    await createBrandHook(db, coreBrand.id, {
      text: 'Today cosmic alignment invites clear morning focus and mindful decisions.',
      language: 'en',
      category: 'hook',
    });
    await createBrandHook(db, coreBrand.id, {
      text: 'आज का पंचांग और शुभ समय आपके दिन को सही दिशा देता है।',
      language: 'hi',
      category: 'hook',
    });

    const brands = await listBrandGroups(db);
    assert.ok(brands.length >= 3, 'Expected seeded brand groups');

    const topicsToTest: Array<{ topic: BrandContentTopic; matcher: RegExp }> = [
      { topic: 'panchang', matcher: /Core Astrology/i },
      { topic: 'rashifal', matcher: /Core Astrology/i },
      { topic: 'numerology', matcher: /Core Astrology/i },
      { topic: 'knowledge', matcher: /Core Astrology/i },
      { topic: 'dosh_upay', matcher: /Dosh/i },
      { topic: 'vastu', matcher: /Vastu/i },
      { topic: 'palmistry', matcher: /Palmistry/i },
    ];

    for (const entry of topicsToTest) {
      const brand = brands.find((b) => entry.matcher.test(b.name));
      assert.ok(brand, `Missing brand for topic ${entry.topic}`);

      // 1. Video preview + slides
      const videoRes = await runBrandTestGeneration(db, brand.id, {
        mediaType: 'video',
        contentType: entry.topic,
        language: 'en',
        videoFormat: 'vertical',
        renderMp4: false,
      });

      assert.equal(
        hasFullDisclaimer(videoRes.caption),
        true,
        `${entry.topic} video caption must contain exact full Disclaimer`
      );
      assert.ok(
        videoRes.caption.includes(FULL_DESCRIPTION_DISCLAIMER_TEXT),
        `${entry.topic} video caption must preserve exact full Disclaimer wording`
      );
      assert.equal(
        videoRes.caption.match(/Disclaimer:/g)?.length,
        1,
        `${entry.topic} video caption must not duplicate Disclaimer`
      );

      // Verify SVG used identically by backend video/image engines and frontend LiveVideoPreview
      const tpl = resolveVideoTemplate(videoRes.templateId);
      const slide0 = videoRes.slides?.[0];
      assert.ok(slide0, `${entry.topic} video must produce slides`);
      const svgVertical = buildTemplateSlideSvg({ width: 1080, height: 1920, template: tpl, slide: slide0 }).svg;
      const svgWide = buildTemplateSlideSvg({ width: 1920, height: 1080, template: tpl, slide: slide0 }).svg;
      const svgSquare = buildTemplateSlideSvg({ width: 1080, height: 1080, template: tpl, slide: slide0 }).svg;

      const decodeSvgText = (s: string) => s.replace(/&amp;/g, '&');
      assert.ok(decodeSvgText(svgVertical).includes(MEDIA_BOTTOM_NOTE_TEXT), `${entry.topic} 9:16 SVG missing bottom Note`);
      assert.ok(decodeSvgText(svgWide).includes(MEDIA_BOTTOM_NOTE_TEXT), `${entry.topic} 16:9 SVG missing bottom Note`);
      assert.ok(decodeSvgText(svgSquare).includes(MEDIA_BOTTOM_NOTE_TEXT), `${entry.topic} 1:1 SVG missing bottom Note`);

      // 2. Carousel deck
      const carouselRes = await runBrandTestGeneration(db, brand.id, {
        mediaType: 'carousel',
        contentType: entry.topic,
        language: 'hi',
        carouselFormat: '4:5',
        renderMp4: false,
      });
      assert.equal(
        hasFullDisclaimer(carouselRes.caption),
        true,
        `${entry.topic} carousel caption must contain exact full Disclaimer`
      );
      assert.equal(carouselRes.caption.match(/Disclaimer:/g)?.length, 1);
      assert.ok((carouselRes.deck?.slides.length || 0) >= 2, `${entry.topic} carousel must render PNG slides`);

      // 3. Single image
      const imageRes = await runBrandTestGeneration(db, brand.id, {
        mediaType: 'image',
        contentType: entry.topic,
        language: 'en',
        carouselFormat: '1:1',
        renderMp4: false,
      });
      assert.equal(
        hasFullDisclaimer(imageRes.caption),
        true,
        `${entry.topic} single image caption must contain exact full Disclaimer`
      );
      assert.equal(imageRes.caption.match(/Disclaimer:/g)?.length, 1);
    }

    // 4. Platform-specific caption & publishing formatting compliance
    const loc = await getLocationById(db);
    const panchang = await getOrComputeDailyAstronomy(db, '2026-12-20', loc.id);
    const rashifal = generateAllTwelveRashifal(panchang)[0];
    const caps = generatePlatformCaptions({
      panchang,
      rashifal,
      language: 'en',
      summaryLine: 'Calm disciplined focus favors steady progress today.',
    });

    for (const item of Object.values(caps)) {
      if (item.platform === 'x') {
        assert.ok(item.caption.length <= 280, `X caption exceeded 280 chars: ${item.caption.length}`);
        assert.equal(hasMediaBottomNote(item.caption), true, 'X caption must carry compact Note');
      } else {
        assert.equal(hasFullDisclaimer(item.caption), true, `${item.platform} caption must carry full Disclaimer`);
      }
    }

    for (const platform of ['youtube', 'instagram', 'facebook', 'twitter'] as const) {
      const formatted = formatCompliantPostCopy({
        platform,
        caption: `Daily Vedic Insight for today.\n\n${FULL_DESCRIPTION_DISCLAIMER_TEXT}`,
        hashtags: '#Dashamarg #VedicAstrology #Rashifal',
      });
      if (platform === 'twitter') {
        assert.ok(formatted.text.length <= 280);
        assert.equal(hasMediaBottomNote(formatted.text), true);
      } else {
        assert.equal(hasFullDisclaimer(formatted.text), true, `formatCompliantPostCopy failed for ${platform}`);
        assert.equal(formatted.text.match(/Disclaimer:/g)?.length, 1);
      }
    }
  } finally {
    await db.close();
  }
});
