import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAllBrandExpansionHooks } from './brandExpansionHooks';

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const PLACEHOLDER_RE = /\{([A-Z_]+)\}/g;
const ALLOWED_RASHIFAL_PLACEHOLDERS = new Set([
  'SIGNS',
  'VARA',
  'TOP_SIGN',
  'CHANDRA_RASHI',
  'NAKSHATRA',
  'TITHI',
]);

test('generates exact 300 HI + 300 EN hooks per brand (1,800 total) with zero duplicates', () => {
  const rows = buildAllBrandExpansionHooks();
  assert.equal(rows.length, 1800);

  const keys = new Set<string>();
  const globalTexts = new Set<string>();
  const counts: Record<string, number> = {};

  for (const r of rows) {
    assert.equal(keys.has(r.phrase_key), false, `Duplicate key: ${r.phrase_key}`);
    keys.add(r.phrase_key);

    const norm = `${r.brandSlug}:${r.language}:${r.text.toLowerCase().trim()}`;
    assert.equal(globalTexts.has(norm), false, `Duplicate text: ${norm}`);
    globalTexts.add(norm);

    const bucket = `${r.brandSlug}:${r.language}`;
    counts[bucket] = (counts[bucket] || 0) + 1;

    // Script matching
    if (r.language === 'hi') {
      assert.ok(DEVANAGARI_RE.test(r.text), `Expected Devanagari in ${r.phrase_key}`);
    } else {
      assert.equal(DEVANAGARI_RE.test(r.text), false, `Unexpected Devanagari in ${r.phrase_key}`);
    }
  }

  assert.deepEqual(counts, {
    'rashifal:en': 300,
    'rashifal:hi': 300,
    'panchang:en': 300,
    'panchang:hi': 300,
    'numerology:en': 300,
    'numerology:hi': 300,
  });
});

test('enforces valid Rashifal placeholders and zero cross-brand topic leakage', () => {
  const rows = buildAllBrandExpansionHooks();

  for (const r of rows) {
    if (r.brandSlug === 'rashifal') {
      assert.equal(r.category, 'reel_hook_3rashi');
      assert.ok(r.text.includes('{SIGNS}'), `Missing {SIGNS} in ${r.phrase_key}`);
      for (const m of r.text.matchAll(PLACEHOLDER_RE)) {
        assert.ok(
          ALLOWED_RASHIFAL_PLACEHOLDERS.has(m[1]),
          `Unexpected placeholder {${m[1]}} in ${r.phrase_key}`
        );
      }
      assert.equal(/mulank|bhagyank|मूलांक|भाग्यांक/i.test(r.text), false, `Numerology leak in ${r.phrase_key}`);
    } else if (r.brandSlug === 'panchang') {
      assert.equal(r.category, 'hook');
      assert.equal(r.text.includes('{'), false, `Unexpected placeholder in ${r.phrase_key}`);
      assert.equal(/mulank|bhagyank|मूलांक|भाग्यांक|numerology|अंकशास्त्र/i.test(r.text), false, `Numerology leak in ${r.phrase_key}`);
      assert.equal(/\b(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\b/i.test(r.text), false, `Rashi leak in ${r.phrase_key}`);
    } else if (r.brandSlug === 'numerology') {
      assert.equal(r.category, 'hook');
      assert.equal(r.text.includes('{'), false, `Unexpected placeholder in ${r.phrase_key}`);
      assert.equal(/rahu kaal|राहु काल|abhijit|अभिजीत|tithi|तिथि|nakshatra|नक्षत्र|panchang|पंचांग/i.test(r.text), false, `Panchang leak in ${r.phrase_key}`);
      assert.equal(/\b(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\b/i.test(r.text), false, `Rashi leak in ${r.phrase_key}`);
    }
  }
});
