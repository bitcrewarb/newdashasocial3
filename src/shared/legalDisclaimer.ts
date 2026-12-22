export const MEDIA_BOTTOM_NOTE_TEXT =
  'Note: For informational & entertainment purposes only. Not professional advice.';

export const FULL_DESCRIPTION_DISCLAIMER_TEXT =
  'Disclaimer: All astrology, numerology, palmistry, horoscope and spiritual content is based on traditional beliefs and interpretations. It is provided for informational and entertainment purposes only and should not be considered medical, financial, legal or professional advice. Individual interpretations and outcomes may vary. No results are guaranteed. Please use your own judgment when making decisions.';

const FULL_DISCLAIMER_PATTERN =
  /Disclaimer:\s*All astrology,\s*numerology,\s*palmistry,\s*horoscope and spiritual content is based on traditional beliefs/i;

const SHORT_NOTE_PATTERN =
  /Note:\s*For informational\s*&\s*entertainment purposes only\.\s*Not professional advice\.?/i;

export function hasFullDisclaimer(text: string): boolean {
  return FULL_DISCLAIMER_PATTERN.test(text);
}

export function hasMediaBottomNote(text: string): boolean {
  return SHORT_NOTE_PATTERN.test(text);
}

export function stripFullDisclaimer(text: string): string {
  const clean = (text || '').trim();
  const match = clean.match(FULL_DISCLAIMER_PATTERN);
  if (!match || match.index === undefined) {
    return clean;
  }
  const before = clean.slice(0, match.index).trim();
  const after = clean.slice(match.index).replace(FULL_DESCRIPTION_DISCLAIMER_TEXT, '').trim();
  return [before, after].filter(Boolean).join('\n\n').trim();
}

/**
 * Ensures any description/caption carries the full required Disclaimer cleanly once.
 * Preserves the full Disclaimer whenever maxLength permits (>= ~430 chars); for ultra-tight
 * caps such as X/Twitter (270–280 chars), trims body safely and appends the compact Note.
 */
export function appendFullDisclaimer(
  text: string,
  options?: { maxLength?: number }
): string {
  let clean = (text || '').trim();
  const maxLength = options?.maxLength;

  if (hasFullDisclaimer(clean)) {
    if (!maxLength || clean.length <= maxLength) {
      return clean;
    }
    if (maxLength >= FULL_DESCRIPTION_DISCLAIMER_TEXT.length + 40) {
      const before = stripFullDisclaimer(clean);
      const budget = Math.max(24, maxLength - FULL_DESCRIPTION_DISCLAIMER_TEXT.length - 6);
      const clipped = before.length > budget ? `${before.slice(0, budget).trimEnd()}...` : before;
      return clipped ? `${clipped}\n\n${FULL_DESCRIPTION_DISCLAIMER_TEXT}` : FULL_DESCRIPTION_DISCLAIMER_TEXT;
    }
    // Micro-limit cap (e.g. X/Twitter 270–280 chars): strip full disclaimer and fall back cleanly to compact Note
    clean = stripFullDisclaimer(clean);
  }

  const withFull = clean
    ? `${clean}\n\n${FULL_DESCRIPTION_DISCLAIMER_TEXT}`
    : FULL_DESCRIPTION_DISCLAIMER_TEXT;

  if (!maxLength || withFull.length <= maxLength) {
    return withFull;
  }

  // Platform cap is large enough for the full disclaimer plus body summary
  if (maxLength >= FULL_DESCRIPTION_DISCLAIMER_TEXT.length + 40) {
    const budget = Math.max(24, maxLength - FULL_DESCRIPTION_DISCLAIMER_TEXT.length - 6);
    const clippedBody =
      clean.length > budget ? `${clean.slice(0, budget).trimEnd()}...` : clean;
    return clippedBody
      ? `${clippedBody}\n\n${FULL_DESCRIPTION_DISCLAIMER_TEXT}`
      : FULL_DESCRIPTION_DISCLAIMER_TEXT;
  }

  // Micro-limit platforms (e.g. X/Twitter 270–280 chars)
  if (hasMediaBottomNote(clean)) {
    return clean.length <= maxLength ? clean : `${clean.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
  }
  const withShort = clean ? `${clean}\n\n${MEDIA_BOTTOM_NOTE_TEXT}` : MEDIA_BOTTOM_NOTE_TEXT;
  if (withShort.length <= maxLength) {
    return withShort;
  }
  if (maxLength >= MEDIA_BOTTOM_NOTE_TEXT.length + 24) {
    const budget = maxLength - MEDIA_BOTTOM_NOTE_TEXT.length - 5;
    const clippedBody = `${clean.slice(0, Math.max(10, budget)).trimEnd()}…`;
    return `${clippedBody}\n\n${MEDIA_BOTTOM_NOTE_TEXT}`;
  }
  return `${clean.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}
