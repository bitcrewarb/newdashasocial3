import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVastuCatalog } from './vastuCatalog';
import { buildVastuHooks } from './vastuHooks';

const BANNED_ASTRO_NUM_SUBSTRINGS = [
  'manglik',
  'मांगलिक',
  'sade sati',
  'साढ़ेसाती',
  'साढेसाती',
  'dhaiya',
  'ढैय्या',
  'kaal sarp',
  'कालसर्प',
  'pitra dosh',
  'पितृ दोष',
  'mulank',
  'मूलांक',
  'bhagyank',
  'भाग्यांक',
  'lo-shu',
  'लो-शू',
  'kundali',
  'kundli',
  'कुंडली',
  'nakshatra',
  'नक्षत्र',
  'rashifal',
  'राशिफल',
  'horoscope',
  'zodiac',
  'mahadasha',
  'antardasha',
  'महादशा',
  'अंतर्दशा',
  'rahu',
  'राहु',
  'ketu',
  'केतु',
  'shani',
  'शनि',
  'numerology',
  'अंक ज्योतिष',
  'astrology',
  'ज्योतिष',
  'panchang',
  'पंचांग',
  'tithi',
  'karmic debt',
  'कर्मिक संख्या',
];

const BANNED_ASTRO_NUM_WORD_RE = /\b(mars|saturn|jupiter|venus|mercury|moon|sun|dasha|dosha|rashi|lagna|navagraha)\b/i;
const BANNED_HINDI_STANDALONE_RE = /(?<![\u0900-\u097F])तिथि(?:यों)?(?![\u0900-\u097F])/;

function findBannedAstroNum(text: string): string | null {
  const lower = text.toLowerCase();
  for (const term of BANNED_ASTRO_NUM_SUBSTRINGS) {
    if (lower.includes(term.toLowerCase())) return term;
  }
  const m = text.match(BANNED_ASTRO_NUM_WORD_RE);
  if (m) return m[0];
  const mh = text.match(BANNED_HINDI_STANDALONE_RE);
  if (mh) return mh[0];
  return null;
}

test('vastuCatalog builds 1,520 unique bilingual entries across 3 pillars with zero Astrology/Numerology leakage', () => {
  const entries = buildVastuCatalog();
  assert.ok(entries.length >= 1500, `Expected >= 1500 entries, got ${entries.length}`);
  assert.equal(entries.length, 1520);

  const zones = entries.filter((e) => e.category === 'zone_direction');
  const rooms = entries.filter((e) => e.category === 'room_placement');
  const habits = entries.filter((e) => e.category === 'daily_life_habits');
  assert.equal(zones.length, 360);
  assert.equal(rooms.length, 640);
  assert.equal(habits.length, 520);

  const keys = new Set<string>();
  const titlesHi = new Set<string>();
  const titlesEn = new Set<string>();
  const uniqueRulesEn = new Set<string>();

  for (const e of entries) {
    assert.equal(keys.has(e.entry_key), false, `Duplicate key: ${e.entry_key}`);
    assert.equal(titlesHi.has(e.title_hi), false, `Duplicate title_hi: ${e.title_hi}`);
    assert.equal(titlesEn.has(e.title_en), false, `Duplicate title_en: ${e.title_en}`);
    keys.add(e.entry_key);
    titlesHi.add(e.title_hi);
    titlesEn.add(e.title_en);
    uniqueRulesEn.add(e.rule_en);

    assert.ok(e.sub_topic.length > 2, `Missing sub_topic on ${e.entry_key}`);
    assert.equal(e.is_verified, 1);
    assert.ok(e.title_en.length <= 105, `title_en too long on ${e.entry_key}: ${e.title_en.length}`);
    assert.ok(e.title_hi.length <= 105, `title_hi too long on ${e.entry_key}: ${e.title_hi.length}`);
    assert.ok(e.rule_hi.length > 15 && e.rule_en.length > 15);
    assert.ok(e.correction_hi.length > 10 && e.correction_en.length > 10);

    const blob = [
      e.title_hi, e.title_en, e.rule_hi, e.rule_en, e.why_hi, e.why_en,
      e.correction_hi, e.correction_en, e.best_direction_hi, e.best_direction_en,
      e.avoid_note_hi, e.avoid_note_en,
    ].join(' | ');
    const hit = findBannedAstroNum(blob);
    assert.equal(hit, null, `Astrology/Numerology term "${hit}" leaked into ${e.entry_key}`);
  }

  assert.equal(uniqueRulesEn.size, entries.length, 'Every Vastu entry should have unique rule_en text');
});

test('vastuHooks builds exactly 2,000 unique bilingual hooks (1,000 HI + 1,000 EN) with zero Astrology/Numerology leakage', () => {
  const hooks = buildVastuHooks();
  assert.equal(hooks.length, 2000);

  const hi = hooks.filter((h) => h.language === 'hi');
  const en = hooks.filter((h) => h.language === 'en');
  assert.equal(hi.length, 1000);
  assert.equal(en.length, 1000);

  const keys = new Set<string>();
  const texts = new Set<string>();
  for (const h of hooks) {
    assert.equal(keys.has(h.phrase_key), false, `Duplicate hook key: ${h.phrase_key}`);
    assert.equal(texts.has(h.text), false, `Duplicate hook text: ${h.text}`);
    keys.add(h.phrase_key);
    texts.add(h.text);
    assert.ok(h.tags.includes('vastu'));
    assert.ok(
      h.tags.includes('zone_direction') || h.tags.includes('room_placement') || h.tags.includes('daily_life_habits'),
      `Missing pillar tag on ${h.phrase_key}`
    );

    const hit = findBannedAstroNum(h.text);
    assert.equal(hit, null, `Astrology/Numerology term "${hit}" leaked into hook ${h.phrase_key}`);
  }
});
