import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDoshUpayCatalog } from './doshUpayCatalog';
import { buildDoshUpayHooks } from './doshUpayHooks';

const BANNED_VASTU_TERMS = [
  'vastu',
  'वास्तु',
  'brahmasthan',
  'ब्रह्मस्थान',
  'ishaan',
  'ईशान',
  'agneya',
  'आग्नेय',
  'nairutya',
  'नैऋत्य',
  'vayavya',
  'वायव्य',
  'main door',
  'मुख्य द्वार',
  'bedroom',
  'शयनकक्ष',
  'kitchen',
  'रसोई',
  'toilet',
  'शौचालय',
  'bathroom',
  'staircase',
  'northeast',
  'southeast',
  'northwest',
  'southwest',
];

function containsBannedVastu(text: string): string | null {
  const lower = text.toLowerCase();
  for (const term of BANNED_VASTU_TERMS) {
    if (lower.includes(term.toLowerCase())) return term;
  }
  return null;
}

test('doshUpayCatalog builds exactly 1,500 unique bilingual entries (900 astrology + 600 numerology, zero Vastu leakage)', () => {
  const entries = buildDoshUpayCatalog();
  assert.equal(entries.length, 1500);

  const astro = entries.filter((e) => e.discipline === 'astrology');
  const num = entries.filter((e) => e.discipline === 'numerology');
  assert.equal(astro.length, 900);
  assert.equal(num.length, 600);

  const keys = new Set<string>();
  const namesHi = new Set<string>();
  const namesEn = new Set<string>();
  const rem1En = new Set<string>();
  const remTuples = new Set<string>();

  for (const e of entries) {
    assert.equal(keys.has(e.entry_key), false, `Duplicate key: ${e.entry_key}`);
    assert.equal(namesHi.has(e.name_hi), false, `Duplicate name_hi: ${e.name_hi}`);
    assert.equal(namesEn.has(e.name_en), false, `Duplicate name_en: ${e.name_en}`);
    keys.add(e.entry_key);
    namesHi.add(e.name_hi);
    namesEn.add(e.name_en);
    rem1En.add(e.remedy_1_en);
    remTuples.add(`${e.remedy_1_en}||${e.remedy_2_en}||${e.mantra_en}`);

    assert.ok(e.sub_topic.length > 2, `Missing sub_topic on ${e.entry_key}`);
    assert.equal(e.is_verified, 1);
    assert.ok(e.name_en.length <= 110, `name_en too long on ${e.entry_key}: ${e.name_en.length}`);
    assert.ok(e.name_hi.length <= 110, `name_hi too long on ${e.entry_key}: ${e.name_hi.length}`);
    assert.ok(e.summary_hi.length > 20, `Short summary_hi on ${e.entry_key}`);
    assert.ok(e.summary_en.length > 20, `Short summary_en on ${e.entry_key}`);
    assert.ok(e.remedy_1_hi.length > 10 && e.remedy_1_en.length > 10);
    assert.ok(e.remedy_2_hi.length > 10 && e.remedy_2_en.length > 10);
    assert.ok(e.mantra_hi.length > 3 && e.mantra_en.length > 3);

    const blob = [
      e.name_hi, e.name_en, e.summary_hi, e.summary_en, e.symptom_hi, e.symptom_en,
      e.remedy_1_hi, e.remedy_1_en, e.remedy_2_hi, e.remedy_2_en, e.caution_hi, e.caution_en,
    ].join(' | ');
    const hit = containsBannedVastu(blob);
    assert.equal(hit, null, `Vastu term "${hit}" leaked into ${e.entry_key}`);
  }

  assert.ok(rem1En.size >= 800, `Expected high remedy_1 variety (>=800), got ${rem1En.size}`);
  assert.ok(remTuples.size >= 1400, `Expected rich unique remedy tuples (>=1400), got ${remTuples.size}`);
});

test('doshUpayHooks builds exactly 2,000 unique bilingual hooks (1,000 HI + 1,000 EN, zero Vastu leakage, topic-tagged)', () => {
  const hooks = buildDoshUpayHooks();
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
    assert.ok(h.tags.length >= 5, `Expected category tags on hook ${h.phrase_key}`);
    keys.add(h.phrase_key);
    texts.add(h.text);

    const hit = containsBannedVastu(h.text);
    assert.equal(hit, null, `Vastu term "${hit}" leaked into hook ${h.phrase_key}`);
  }

  assert.ok(hooks.some((h) => h.tags.includes('mangal_dosh')), 'Expected mangal_dosh tagged hooks');
  assert.ok(hooks.some((h) => h.tags.includes('personal_year_balance')), 'Expected personal_year_balance tagged hooks');
});
