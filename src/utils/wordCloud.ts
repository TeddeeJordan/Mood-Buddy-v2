import { STOP_WORDS, WORD_CLOUD_TOP_N, WORD_FONT_RANGE, WORD_MIN_FONT } from '@/constants/dashboard';

/**
 * Word clouds (SPEC §3.5, D22). Note text is user data: it is counted and shown, never logged or
 * put into an error message.
 */

export interface WordCount {
  word: string;
  count: number;
}

/** Apostrophes (ASCII and typographic) are removed before splitting, so "don't" → "dont" (Q3). */
const APOSTROPHES = /['’]/g;
/** D22 fallback: ASCII punctuation and digits; every other character is left in place. */
const ASCII_PUNCTUATION_AND_DIGITS = /[!-/0-9:-@[-`{-~]/g;
const WHITESPACE = /\s+/;

/**
 * The Unicode splitter (`/[^\p{L}]+/u`), or null when the engine doesn't support property escapes.
 * Built through the RegExp constructor inside try/catch so an unsupported engine (Hermes `\p{L}`
 * is unverified, D22) falls back at runtime instead of failing to load the module.
 */
function makeUnicodeSplitter(): RegExp | null {
  try {
    const splitter = new RegExp('[^\\p{L}]+', 'u');
    // Sanity check: a real property escape keeps "é" as a letter and drops the digit.
    return 'café1x'.split(splitter).join('|') === 'café|x' ? splitter : null;
  } catch {
    return null;
  }
}

const UNICODE_SPLITTER = makeUnicodeSplitter();

/**
 * Splits lower-cased, apostrophe-free text into candidate words. The one place to swap the D22
 * fallback in or out after the Hermes device check.
 */
export function splitWords(text: string, splitter: RegExp | null = UNICODE_SPLITTER): string[] {
  if (splitter !== null) return text.split(splitter);
  return text.replace(ASCII_PUNCTUATION_AND_DIGITS, ' ').split(WHITESPACE);
}

/** Length in code points, so "😀" or a supplementary-plane letter counts as one. */
function codePointLength(word: string): number {
  return [...word].length;
}

/** D22 tokenisation: lower-case, strip apostrophes, split on non-letters, keep > 2 code points, drop stop words. */
export function tokenizeNote(note: string, splitter?: RegExp | null): string[] {
  const words = splitWords(note.toLowerCase().replace(APOSTROPHES, ''), splitter);
  return words.filter((w) => codePointLength(w) > 2 && !STOP_WORDS.has(w));
}

/** The most frequent words, highest count first; ties keep first-seen order. */
export function topWords(notes: readonly (string | null)[], topN: number = WORD_CLOUD_TOP_N): WordCount[] {
  const counts = new Map<string, number>();
  for (const note of notes) {
    if (!note) continue;
    for (const word of tokenizeNote(note)) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  // Map keeps insertion order and Array.prototype.sort is stable, so ties stay first-seen.
  return Array.from(counts, ([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, topN);
}

/** Font size for a word: round(14 + count / max × 12). No opacity (contrast, SPEC §5.6). */
export function wordWeight(count: number, max: number): number {
  if (max <= 0) return WORD_MIN_FONT;
  return Math.round(WORD_MIN_FONT + (count / max) * WORD_FONT_RANGE);
}

/** "work, 3 times; deadline, 1 time". */
export function wordListText(words: readonly WordCount[]): string {
  return words.map(({ word, count }) => `${word}, ${count} ${count === 1 ? 'time' : 'times'}`).join('; ');
}

/** "Top stressors in the last 7 days: work, 3 times; deadline, 2 times." */
export function wordCloudSummary(prefix: string, period: string, words: readonly WordCount[]): string {
  return `${prefix} in the ${period}: ${wordListText(words)}.`;
}
