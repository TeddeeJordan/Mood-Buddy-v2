import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';
import { hasMidWordBreak, isPixelRoundingGuardSafe } from '@/utils/textLayout';

const lines = (...texts: string[]) => texts.map((text) => ({ text }));

describe('hasMidWordBreak', () => {
  it('is false for one line or no lines', () => {
    expect(hasMidWordBreak([])).toBe(false);
    expect(hasMidWordBreak(lines('Dashboard'))).toBe(false);
  });

  it('is true when a word is split across lines ("Dashboar" / "d", "Dashbo" / "ard")', () => {
    expect(hasMidWordBreak(lines('Dashboar', 'd'))).toBe(true);
    expect(hasMidWordBreak(lines('Dashbo', 'ard'))).toBe(true);
    expect(hasMidWordBreak(lines('Daily ', 'Inspirat', 'ion'))).toBe(true);
  });

  it('is false when lines break at spaces (iOS and Android keep the trailing space)', () => {
    expect(hasMidWordBreak(lines('Daily ', 'Inspiration'))).toBe(false);
    expect(hasMidWordBreak(lines('Daily\n', 'Inspiration'))).toBe(false);
  });

  it('is false when a line breaks after a hyphen or dash', () => {
    expect(hasMidWordBreak(lines('Check-', 'in'))).toBe(false);
    expect(hasMidWordBreak(lines('Mood –', 'Stress'))).toBe(false);
  });

  it('is true for lines of scripts or emoji without spaces (deliberate: the header stacks)', () => {
    // CJK and emoji have no word separators, so a wrapped line never ends at a break opportunity.
    // The detector can't tell a legitimate break from a mid-word one, so it errs towards stacking.
    expect(hasMidWordBreak(lines('ダッシュボ', 'ード'))).toBe(true);
    expect(hasMidWordBreak(lines('😀😀😀', '😀'))).toBe(true);
    // A single line never counts, whatever the script.
    expect(hasMidWordBreak(lines('ダッシュボード'))).toBe(false);
  });

  it('treats a trailing no-break space as whitespace (a break opportunity)', () => {
    expect(hasMidWordBreak(lines('Daily\u00A0', 'Inspiration'))).toBe(false);
    expect(hasMidWordBreak(lines('Daily\u00A0\u00A0', 'Inspiration'))).toBe(false);
  });

  it('ignores an empty line and only checks lines before the last', () => {
    expect(hasMidWordBreak(lines('', 'Home'))).toBe(false);
    expect(hasMidWordBreak(lines('Home ', 'Screen'))).toBe(false);
  });
});

describe('isPixelRoundingGuardSafe', () => {
  it('accepts TEXT_ROUNDING_GUARD on 2x and 3x screens', () => {
    expect(isPixelRoundingGuardSafe(TEXT_ROUNDING_GUARD, 2)).toBe(true);
    expect(isPixelRoundingGuardSafe(TEXT_ROUNDING_GUARD, 3)).toBe(true);
  });

  it('rejects no padding and padding on the pixel grid (Yoga would still floor the bottom edge)', () => {
    expect(isPixelRoundingGuardSafe(0, 3)).toBe(false);
    expect(isPixelRoundingGuardSafe(1 / 3, 3)).toBe(false);
    expect(isPixelRoundingGuardSafe(0.5, 2)).toBe(false);
    expect(isPixelRoundingGuardSafe(0.00002, 3)).toBe(false);
  });

  it('rejects padding of more than one pixel (design limit: keeps the added space tiny)', () => {
    expect(isPixelRoundingGuardSafe(0.4, 3)).toBe(false);
    expect(isPixelRoundingGuardSafe(0.6, 2)).toBe(false);
  });

  it('rejects invalid input', () => {
    expect(isPixelRoundingGuardSafe(Number.NaN, 3)).toBe(false);
    expect(isPixelRoundingGuardSafe(0.25, 0)).toBe(false);
    expect(isPixelRoundingGuardSafe(-0.25, 3)).toBe(false);
  });
});
