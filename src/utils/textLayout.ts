/** One line from a `Text` `onTextLayout` event (only the text is needed). */
export interface LaidOutLine {
  text: string;
}

/**
 * Characters after which a line may legitimately end: whitespace (iOS and Android keep the trailing
 * space on a word-wrapped line) and hyphens or dashes (the line breaker may break after them).
 */
const BREAK_OPPORTUNITY_END = /[\s\-‐‑‒–—]$/u;

/**
 * True when a laid-out text broke a word in the middle: some line other than the last ends without
 * a break opportunity (e.g. "Dashboar" + "d"). This happens when a single word is wider than the
 * text's box, because the line breaker then falls back to breaking between characters.
 */
export function hasMidWordBreak(lines: readonly LaidOutLine[]): boolean {
  return lines.slice(0, -1).some((line) => line.text.length > 0 && !BREAK_OPPORTUNITY_END.test(line.text));
}

/** Yoga's tolerance for "already on the pixel grid" (`inexactEquals`, 0.0001 px). */
const YOGA_PIXEL_EPSILON = 0.0001;

/**
 * True when `guard` pt is an acceptable pixel-rounding guard (`TEXT_ROUNDING_GUARD`) on a screen
 * with `scale` pixels per point. Correctness needs only that the padding puts the box height off the
 * pixel grid (`guard × scale` not within Yoga's epsilon of a whole pixel), so Yoga ceils the bottom
 * edge instead of flooring it (the most likely mechanism, measured on a simulator). The second
 * check, `guard ≤ 1 / scale` (at most one pixel), is a design limit that keeps the added space tiny,
 * not a correctness requirement.
 * Meant for iOS scales (2x and 3x) only; Android's fractional densities are not covered.
 */
export function isPixelRoundingGuardSafe(guard: number, scale: number): boolean {
  if (!(guard > 0) || !(scale > 0) || guard > 1 / scale) return false;
  const pixels = guard * scale;
  const fraction = pixels - Math.floor(pixels);
  return fraction > YOGA_PIXEL_EPSILON && fraction < 1 - YOGA_PIXEL_EPSILON;
}
