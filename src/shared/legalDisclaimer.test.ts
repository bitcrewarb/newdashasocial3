import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendFullDisclaimer,
  FULL_DESCRIPTION_DISCLAIMER_TEXT,
  hasFullDisclaimer,
  hasMediaBottomNote,
  MEDIA_BOTTOM_NOTE_TEXT,
} from './legalDisclaimer';

test('exact required disclaimer strings are exported accurately', () => {
  assert.equal(
    MEDIA_BOTTOM_NOTE_TEXT,
    'Note: For informational & entertainment purposes only. Not professional advice.'
  );
  assert.equal(
    FULL_DESCRIPTION_DISCLAIMER_TEXT,
    'Disclaimer: All astrology, numerology, palmistry, horoscope and spiritual content is based on traditional beliefs and interpretations. It is provided for informational and entertainment purposes only and should not be considered medical, financial, legal or professional advice. Individual interpretations and outcomes may vary. No results are guaranteed. Please use your own judgment when making decisions.'
  );
});

test('appendFullDisclaimer appends once and is strictly idempotent', () => {
  const base = 'Mesh Rashifal today brings calm momentum.';
  const once = appendFullDisclaimer(base);
  const twice = appendFullDisclaimer(once);

  assert.ok(once.startsWith(base));
  assert.ok(once.endsWith(FULL_DESCRIPTION_DISCLAIMER_TEXT));
  assert.equal(once, twice);
  assert.equal(hasFullDisclaimer(once), true);
  assert.equal(once.match(/Disclaimer:/g)?.length, 1);
});

test('appendFullDisclaimer handles empty base cleanly', () => {
  assert.equal(appendFullDisclaimer(''), FULL_DESCRIPTION_DISCLAIMER_TEXT);
});

test('appendFullDisclaimer preserves full disclaimer when maxLength >= 500 chars', () => {
  const longBody = 'A'.repeat(2300);
  const igResult = appendFullDisclaimer(longBody, { maxLength: 2100 });
  assert.ok(igResult.length <= 2100);
  assert.ok(igResult.endsWith(FULL_DESCRIPTION_DISCLAIMER_TEXT));
  assert.equal(hasFullDisclaimer(igResult), true);
});

test('appendFullDisclaimer falls back to compact Note cleanly on ultra-tight 270-char X limit', () => {
  const longTweet = 'Daily Horoscope update for Taurus with cosmic transit highlights and lucky guidance for your workday and family decisions today.';
  const xResult = appendFullDisclaimer(longTweet, { maxLength: 270 });
  assert.ok(xResult.length <= 270);
  assert.equal(hasMediaBottomNote(xResult), true);

  const alreadyFull = appendFullDisclaimer(longTweet);
  const downsized = appendFullDisclaimer(alreadyFull, { maxLength: 270 });
  assert.ok(downsized.length <= 270);
  assert.equal(hasMediaBottomNote(downsized), true);
  assert.equal(hasFullDisclaimer(downsized), false);
});

