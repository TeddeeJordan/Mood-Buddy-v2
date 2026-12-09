import {
  CHART_CAPTIONS,
  DASHBOARD_RANGES,
  DEFAULT_DASHBOARD_RANGE,
  MAX_DAYS_AHEAD,
  MONTH_FULL,
  MONTH_SHORT,
  RANGE_BUCKET_COUNTS,
  STOP_WORDS,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
  WORD_CLOUD_EMPTY_TEXT,
  WORD_CLOUD_TOP_N,
} from '@/constants/dashboard';

describe('dashboard constants', () => {
  it('ranges: Week / Month / Year, Week by default', () => {
    expect(DASHBOARD_RANGES).toEqual(['week', 'month', 'year']);
    expect(DEFAULT_DASHBOARD_RANGE).toBe('week');
    expect(RANGE_BUCKET_COUNTS).toEqual({ week: 7, month: 4, year: 12 });
  });

  it('covers the D46 lead (UTC offsets span 26 h, so at most 2 days ahead)', () => {
    expect(MAX_DAYS_AHEAD).toBe(2);
  });

  it('direction captions (SPEC §3.2)', () => {
    expect(CHART_CAPTIONS).toEqual({
      mood: 'Taller bar = better mood',
      stress: 'Taller bar = more stress',
      anxiety: 'Taller bar = more anxiety',
    });
  });

  it('keeps the old empty-state text and top 5', () => {
    expect(WORD_CLOUD_TOP_N).toBe(5);
    expect(WORD_CLOUD_EMPTY_TEXT.stress).toBe('No stressor notes yet — high-stress days unlock this.');
    expect(WORD_CLOUD_EMPTY_TEXT.anxiety).toBe('No anxiety notes yet — high-anxiety days unlock this.');
  });

  it('labels are complete and aligned', () => {
    expect(WEEKDAY_SHORT).toHaveLength(7);
    expect(WEEKDAY_FULL).toHaveLength(7);
    expect(MONTH_SHORT).toHaveLength(12);
    expect(MONTH_FULL).toHaveLength(12);
    MONTH_FULL.forEach((full, i) => expect(full.startsWith(MONTH_SHORT[i])).toBe(true));
    WEEKDAY_FULL.forEach((full, i) => expect(full.startsWith(WEEKDAY_SHORT[i])).toBe(true));
  });

  it("stop words: the old app's list, lower-case, contractions without apostrophes", () => {
    for (const word of STOP_WORDS) expect(word).toMatch(/^[a-z]+$/);
    for (const word of ['the', 'feel', 'dont', 'cant', 'wont', 'ive', 'im']) expect(STOP_WORDS.has(word)).toBe(true);
  });
});
