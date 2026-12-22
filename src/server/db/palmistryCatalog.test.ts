import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPalmistryCatalog } from './palmistryCatalog';
import { buildPalmistryHooks } from './palmistryHooks';
import {
  ALL_PALM_FEATURE_KEYS,
  PALM_MARKS,
  PALM_MOUNTS,
  computePalmFocusCrop,
  mirrorX,
} from '../../shared/palmAnatomyMap';

const FORBIDDEN_CROSS_BRAND_RE =
  /\b(kitchen|bedroom|bathroom|toilet|balcony|entrance|staircase|vastu|northeast|southeast|northwest|southwest|brahmasthan|manglik|sade sati|kaal sarp|pitra dosh|mulank|bhagyank|lo shu|kundali|horoscope|rashifal)\b/i;

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;

test('palmistry catalog has 1,520 balanced unique bilingual entries with exact pillar counts', () => {
  const entries = buildPalmistryCatalog();
  assert.equal(entries.length, 1520);

  const en = entries.filter((e) => e.language === 'en');
  const hi = entries.filter((e) => e.language === 'hi');
  assert.equal(en.length, 760);
  assert.equal(hi.length, 760);

  const keys = new Set<string>();
  const titlesEn = new Set<string>();
  const titlesHi = new Set<string>();
  const pillarCounts = new Map<string, number>();

  for (const e of entries) {
    assert.equal(keys.has(e.entry_key), false, `Duplicate entry_key: ${e.entry_key}`);
    keys.add(e.entry_key);
    pillarCounts.set(e.pillar, (pillarCounts.get(e.pillar) || 0) + 1);

    if (e.language === 'en') {
      assert.equal(titlesEn.has(e.title), false, `Duplicate EN title: ${e.title}`);
      titlesEn.add(e.title);
      assert.ok(e.title.length <= 68, `EN title too long (${e.title.length}): ${e.title}`);
      assert.equal(DEVANAGARI_RE.test(e.title + e.meaning + e.takeaway), false, `Devanagari in EN entry ${e.entry_key}`);
    } else {
      assert.equal(titlesHi.has(e.title), false, `Duplicate HI title: ${e.title}`);
      titlesHi.add(e.title);
      assert.ok(e.title.length <= 72, `HI title too long (${e.title.length}): ${e.title}`);
      const hiBody = `${e.title} ${e.where_to_look} ${e.meaning} ${e.variation_note} ${e.dominant_check} ${e.takeaway} ${e.caution}`;
      assert.equal(LATIN_WORD_RE.test(hiBody), false, `Latin word in HI entry ${e.entry_key}: ${hiBody}`);
    }

    const allText = `${e.title} ${e.where_to_look} ${e.meaning} ${e.variation_note} ${e.takeaway}`;
    assert.equal(
      FORBIDDEN_CROSS_BRAND_RE.test(allText),
      false,
      `Cross-brand leakage in ${e.entry_key}: ${allText}`
    );

    assert.ok(ALL_PALM_FEATURE_KEYS.has(e.palm_feature_key), `Unknown palm_feature_key: ${e.palm_feature_key}`);
    if (e.target_mount_key) assert.ok(PALM_MOUNTS[e.target_mount_key], `Unknown target_mount_key: ${e.target_mount_key}`);
    if (e.mark_key) assert.ok(PALM_MARKS[e.mark_key], `Unknown mark_key: ${e.mark_key}`);
  }

  assert.equal(pillarCounts.get('lines'), 420);
  assert.equal(pillarCounts.get('mounts'), 240);
  assert.equal(pillarCounts.get('marks'), 420);
  assert.equal(pillarCounts.get('digits'), 180);
  assert.equal(pillarCounts.get('shapes_nails'), 140);
  assert.equal(pillarCounts.get('dual_combos'), 120);
});

test('all palm landmarks & mirrored focus crops stay strictly within normalized [0..1] bounds', () => {
  for (const [k, m] of Object.entries(PALM_MOUNTS)) {
    assert.ok(m.ellipse.cx >= 0.05 && m.ellipse.cx <= 0.95, `Mount ${k} cx out of bounds`);
    assert.ok(m.ellipse.cy >= 0.05 && m.ellipse.cy <= 0.95, `Mount ${k} cy out of bounds`);
    const mx = mirrorX(m.ellipse.cx);
    assert.ok(mx >= 0.05 && mx <= 0.95, `Mirrored mount ${k} cx out of bounds`);
  }

  for (const side of ['right', 'left'] as const) {
    for (const zoom of ['full', 'closeup'] as const) {
      for (const feat of ALL_PALM_FEATURE_KEYS) {
        const crop = computePalmFocusCrop({ featureKey: feat, handSide: side, zoomMode: zoom });
        assert.ok(crop.x >= 0 && crop.y >= 0 && crop.x + crop.w <= 1.0001 && crop.y + crop.h <= 1.0001, `Crop out of bounds for ${feat}/${side}/${zoom}`);
      }
    }
  }
});

test('palmistry hooks catalog has 2,000 unique pure bilingual topic-tagged hooks', () => {
  const hooks = buildPalmistryHooks();
  assert.equal(hooks.length, 2000);
  const en = hooks.filter((h) => h.language === 'en');
  const hi = hooks.filter((h) => h.language === 'hi');
  assert.equal(en.length, 1000);
  assert.equal(hi.length, 1000);

  const seenEn = new Set<string>();
  const seenHi = new Set<string>();
  for (const h of hooks) {
    assert.equal(FORBIDDEN_CROSS_BRAND_RE.test(h.text), false, `Cross-brand leak in hook: ${h.text}`);
    assert.ok(h.tag.includes('&'), `Hook tag missing pillar&feature format: ${h.tag}`);
    if (h.language === 'en') {
      assert.equal(seenEn.has(h.text), false, `Duplicate EN hook: ${h.text}`);
      seenEn.add(h.text);
      assert.equal(DEVANAGARI_RE.test(h.text), false, `Devanagari in EN hook: ${h.text}`);
    } else {
      assert.equal(seenHi.has(h.text), false, `Duplicate HI hook: ${h.text}`);
      seenHi.add(h.text);
      assert.equal(LATIN_WORD_RE.test(h.text), false, `Latin word in HI hook: ${h.text}`);
    }
  }
});
