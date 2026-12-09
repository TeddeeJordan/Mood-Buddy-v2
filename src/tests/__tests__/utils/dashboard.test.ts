import { BAR_MAX_H, BAR_MIN_H, STREAK_HINT } from '@/constants/dashboard';
import { entryOn, key } from '@/tests/helpers/dashboardEntries';
import {
  barHeight,
  bucketAccessibilityLabel,
  bucketFrames,
  bucketValueText,
  buildBuckets,
  chartSummary,
  compactLabelCells,
  computeStreak,
  dayMeans,
  entriesInWindow,
  monthStartBefore,
  rangeWindow,
  spanText,
  streakAccessibilityLabel,
  streakText,
  toDatedEntries,
  weekdayOfKey,
} from '@/utils/dashboard';

// Tuesday 8 December 2026.
const TODAY = key('2026-12-08');

describe('rangeWindow', () => {
  it('Week = today − 6 … today', () => {
    expect(rangeWindow('week', TODAY)).toEqual({ start: '2026-12-02', end: '2026-12-08' });
  });

  it('Month = 4 rolling 7-day windows = today − 27 … today', () => {
    expect(rangeWindow('month', TODAY)).toEqual({ start: '2026-11-11', end: '2026-12-08' });
  });

  it('Year = first day of the month 11 months back … today', () => {
    expect(rangeWindow('year', TODAY)).toEqual({ start: '2026-01-01', end: '2026-12-08' });
    expect(rangeWindow('year', key('2026-02-15'))).toEqual({ start: '2025-03-01', end: '2026-02-15' });
  });
});

describe('calendar helpers', () => {
  it('monthStartBefore crosses year boundaries both ways', () => {
    expect(monthStartBefore(key('2026-01-31'), 1)).toBe('2025-12-01');
    expect(monthStartBefore(key('2026-01-31'), 13)).toBe('2024-12-01');
    expect(monthStartBefore(key('2026-12-31'), -1)).toBe('2027-01-01');
    expect(monthStartBefore(key('2026-05-20'), 0)).toBe('2026-05-01');
  });

  it('weekdayOfKey is independent of the device zone', () => {
    expect(weekdayOfKey(TODAY)).toBe(2);
    expect(weekdayOfKey(key('2026-03-08'))).toBe(0); // US DST spring-forward Sunday
    expect(weekdayOfKey(key('2026-11-01'))).toBe(0); // US DST fall-back Sunday
  });

  it('spanText names one month or both', () => {
    expect(spanText(key('2026-11-11'), key('2026-11-17'))).toBe('11 to 17 November');
    expect(spanText(key('2026-11-25'), key('2026-12-01'))).toBe('25 November to 1 December');
  });
});

describe('bucketFrames', () => {
  it('Week: 7 days labelled by weekday, oldest first', () => {
    const frames = bucketFrames('week', TODAY);
    expect(frames.map((f) => f.label)).toEqual(['We', 'Th', 'Fr', 'Sa', 'Su', 'Mo', 'Tu']);
    expect(frames.map((f) => f.name)).toEqual([
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
      'Monday',
      'Tuesday',
    ]);
    expect(frames[6]).toMatchObject({ start: TODAY, end: TODAY });
  });

  it('Month: W1 … W4, W4 = the last 7 days, read with date spans', () => {
    const frames = bucketFrames('month', TODAY);
    expect(frames.map((f) => f.label)).toEqual(['W1', 'W2', 'W3', 'W4']);
    expect(frames[3]).toMatchObject({ start: '2026-12-02', end: '2026-12-08' });
    expect(frames[0]).toMatchObject({ start: '2026-11-11', end: '2026-11-17', name: 'Week 1, 11 to 17 November' });
    expect(frames[2].name).toBe('Week 3, 25 November to 1 December');
  });

  it('Year: 12 calendar months ending with the current one (to today), read with the year', () => {
    const frames = bucketFrames('year', key('2026-02-15'));
    expect(frames.map((f) => f.label)).toEqual([
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
      'Jan',
      'Feb',
    ]);
    expect(frames[9]).toMatchObject({ start: '2025-12-01', end: '2025-12-31', name: 'December 2025' });
    expect(frames[10]).toMatchObject({ start: '2026-01-01', end: '2026-01-31', name: 'January 2026' });
    expect(frames[11]).toMatchObject({ start: '2026-02-01', end: '2026-02-15' });
  });

  it('Year: leap February ends on the 29th', () => {
    const frames = bucketFrames('year', key('2024-03-10'));
    expect(frames[10]).toMatchObject({ start: '2024-02-01', end: '2024-02-29' });
  });

  it('compact labels: Jan, Apr, Jul, Oct only in Year; every label in Week and Month', () => {
    expect(
      bucketFrames('year', TODAY)
        .filter((f) => f.compactLabel)
        .map((f) => f.label),
    ).toEqual(['Jan', 'Apr', 'Jul', 'Oct']);
    expect(bucketFrames('week', TODAY).every((f) => f.compactLabel)).toBe(true);
    expect(bucketFrames('month', TODAY).every((f) => f.compactLabel)).toBe(true);
  });

  it('Week across a DST change still has 7 distinct consecutive days', () => {
    const frames = bucketFrames('week', key('2026-03-10'));
    expect(frames.map((f) => f.start)).toEqual([
      '2026-03-04',
      '2026-03-05',
      '2026-03-06',
      '2026-03-07',
      '2026-03-08',
      '2026-03-09',
      '2026-03-10',
    ]);
  });
});

describe('toDatedEntries and dayMeans', () => {
  it("uses each entry's own stored offset (D20), not the device zone", () => {
    // 2026-12-07T20:00Z is 8 Dec in Tokyo (+540) and 7 Dec in New York (−300).
    const tokyo = { ...entryOn('2026-12-08'), timestamp: '2026-12-07T20:00:00.000Z', tz_offset_min: 540 };
    const ny = { ...entryOn('2026-12-08'), timestamp: '2026-12-07T20:00:00.000Z', tz_offset_min: -300 };
    expect(toDatedEntries([tokyo, ny], TODAY).map((d) => d.day)).toEqual(['2026-12-08', '2026-12-07']);
  });

  it('clamps entries dated after today to today (D46)', () => {
    const ahead = entryOn('2026-12-09', { mood: 5 }, {}, 840);
    expect(toDatedEntries([ahead], TODAY)[0].day).toBe(TODAY);
  });

  it('collapses each day to the mean of its entries', () => {
    const dated = toDatedEntries(
      [entryOn('2026-12-08', { mood: 1 }), entryOn('2026-12-08', { mood: 4 }), entryOn('2026-12-07', { mood: 5 })],
      TODAY,
    );
    const means = dayMeans(dated, 'mood');
    expect(means.get(TODAY)).toBe(2.5);
    expect(means.get(key('2026-12-07'))).toBe(5);
  });

  it('entriesInWindow keeps only days inside the window', () => {
    const dated = toDatedEntries([entryOn('2026-12-01'), entryOn('2026-12-02'), entryOn('2026-12-08')], TODAY);
    expect(entriesInWindow(dated, rangeWindow('week', TODAY)).map((d) => d.day)).toEqual(['2026-12-02', '2026-12-08']);
  });
});

describe('buildBuckets', () => {
  it('Week: each bar is the mean of that day, null without check-ins', () => {
    const dated = toDatedEntries([entryOn('2026-12-08', { mood: 2 }), entryOn('2026-12-08', { mood: 5 })], TODAY);
    const buckets = buildBuckets(dated, 'week', TODAY, 'mood');
    expect(buckets).toHaveLength(7);
    expect(buckets[6]).toMatchObject({ value: 3.5, dayCount: 1, accessibilityLabel: 'Tuesday: Content' });
    expect(buckets[0]).toMatchObject({ value: null, dayCount: 0, accessibilityLabel: 'Wednesday: no check-ins' });
  });

  it('Month and Year average per-day means (D31), so a busy day does not outweigh others', () => {
    // Day A: three entries at 1; day B: one entry at 5. Old app: (1+1+1+5)/4 = 2. D31: (1+5)/2 = 3.
    const dated = toDatedEntries(
      [
        entryOn('2026-12-03', { stress: 1 }),
        entryOn('2026-12-03', { stress: 1 }),
        entryOn('2026-12-03', { stress: 1 }),
        entryOn('2026-12-05', { stress: 5 }),
      ],
      TODAY,
    );
    const month = buildBuckets(dated, 'month', TODAY, 'stress');
    expect(month[3]).toMatchObject({ value: 3, dayCount: 2 });
    expect(month[3].accessibilityLabel).toBe('Week 4, 2 to 8 December: Okay, some stress');
    const year = buildBuckets(dated, 'year', TODAY, 'stress');
    expect(year[11]).toMatchObject({ value: 3, dayCount: 2, name: 'December 2026' });
    expect(year[10].value).toBeNull();
  });

  it('Year across Dec → Jan puts entries in the right calendar month', () => {
    const today = key('2026-01-05');
    const dated = toDatedEntries(
      [entryOn('2025-12-31', { anxiety: 4 }), entryOn('2026-01-01', { anxiety: 2 })],
      today,
    );
    const buckets = buildBuckets(dated, 'year', today, 'anxiety');
    expect(buckets[10]).toMatchObject({ label: 'Dec', value: 4, accessibilityLabel: 'December 2025: Anxious, high anxiety' });
    expect(buckets[11]).toMatchObject({ label: 'Jan', value: 2 });
  });

  it('Year in a leap year: an entry on 29 Feb lands in February, 1 Mar in March', () => {
    const today = key('2024-03-10');
    const dated = toDatedEntries([entryOn('2024-02-29', { mood: 5 }), entryOn('2024-03-01', { mood: 1 })], today);
    const buckets = buildBuckets(dated, 'year', today, 'mood');
    expect(buckets[10]).toMatchObject({ label: 'Feb', value: 5, end: '2024-02-29' });
    expect(buckets[11]).toMatchObject({ label: 'Mar', value: 1 });
  });

  it('entries dated 1 and 2 days ahead count as today in Week, Month and Year (D46)', () => {
    // Local date 9 and 10 Dec while today is 8 Dec; plus a real entry today. Day mean = (5 + 3 + 1) / 3 = 3.
    const dated = toDatedEntries(
      [
        entryOn('2026-12-09', { mood: 5 }, {}, 840),
        entryOn('2026-12-10', { mood: 3 }, {}, 840),
        entryOn('2026-12-08', { mood: 1 }),
      ],
      TODAY,
    );
    expect(dated.map((d) => d.day)).toEqual([TODAY, TODAY, TODAY]);
    for (const [range, last] of [['week', 6], ['month', 3], ['year', 11]] as const) {
      const buckets = buildBuckets(dated, range, TODAY, 'mood');
      expect(buckets[last]).toMatchObject({ value: 3, dayCount: 1 });
      expect(buckets.slice(0, last).every((b) => b.value === null)).toBe(true);
    }
  });

  it('a day with many entries counts once in dayCount, and the last bucket never reaches past today', () => {
    const dated = toDatedEntries([entryOn('2026-12-08'), entryOn('2026-12-08'), entryOn('2026-12-08')], TODAY);
    const year = buildBuckets(dated, 'year', TODAY, 'mood');
    expect(year[11].dayCount).toBe(1);
    expect(year[11].end).toBe(TODAY);
  });

  it('an entry dated after today lands in today’s bucket (D46)', () => {
    const dated = toDatedEntries([entryOn('2026-12-09', { mood: 5 }, {}, 840)], TODAY);
    const buckets = buildBuckets(dated, 'week', TODAY, 'mood');
    expect(buckets[6].value).toBe(5);
  });
});

describe('accessible text (words only)', () => {
  it('bucketValueText: mood label; stress/anxiety label + direction; rounded; never a number', () => {
    expect(bucketValueText('mood', 4.4)).toBe('Content');
    expect(bucketValueText('mood', 4.5)).toBe('Happy');
    expect(bucketValueText('stress', 4)).toBe('Stressed, high stress');
    expect(bucketValueText('anxiety', 1.2)).toBe('Calm, least anxiety');
    expect(bucketValueText('mood', null)).toBe('no check-ins');
    // Off-scale (unreachable through validated rows) falls back to "no check-ins", never a number.
    expect(bucketValueText('mood', 9)).toBe('no check-ins');
    expect(bucketAccessibilityLabel('Monday', 'mood', 3)).toBe('Monday: Neutral');
  });

  it('chartSummary starts with title, period and caption, then every bucket', () => {
    const dated = toDatedEntries([entryOn('2026-12-07', { mood: 4 })], TODAY);
    const buckets = buildBuckets(dated, 'week', TODAY, 'mood');
    const summary = chartSummary('mood', 'week', buckets);
    expect(summary).toBe(
      'Mood, last 7 days. Taller bar = better mood. Wednesday: no check-ins. Thursday: no check-ins. ' +
        'Friday: no check-ins. Saturday: no check-ins. Sunday: no check-ins. Monday: Content. Tuesday: no check-ins.',
    );
    // No score numbers (Q1); the only digit is the period's "7".
    expect(summary.replace('last 7 days', '')).not.toMatch(/\d/);
  });

  it('chartSummary with no data says so once', () => {
    const buckets = buildBuckets([], 'year', TODAY, 'stress');
    expect(chartSummary('stress', 'year', buckets)).toBe(
      'Stress, last 12 months. Taller bar = more stress. No check-ins in the last 12 months.',
    );
    expect(chartSummary('anxiety', 'month', buildBuckets([], 'month', TODAY, 'anxiety'))).toBe(
      'Anxiety, last 4 weeks. Taller bar = more anxiety. No check-ins in the last 4 weeks.',
    );
  });
});

describe('chartSummary with data in Month and Year', () => {
  it('speaks every bucket in words, with "no check-ins" for empty ones, and no score numbers', () => {
    const dated = toDatedEntries([entryOn('2026-12-03', { stress: 4 })], TODAY);
    const month = chartSummary('stress', 'month', buildBuckets(dated, 'month', TODAY, 'stress'));
    expect(month).toBe(
      'Stress, last 4 weeks. Taller bar = more stress. Week 1, 11 to 17 November: no check-ins. ' +
        'Week 2, 18 to 24 November: no check-ins. Week 3, 25 November to 1 December: no check-ins. ' +
        'Week 4, 2 to 8 December: Stressed, high stress.',
    );
    const year = chartSummary('stress', 'year', buildBuckets(dated, 'year', TODAY, 'stress'));
    expect(year).toContain('January 2026: no check-ins.');
    expect(year).toMatch(/December 2026: Stressed, high stress\.$/);
    // Digits only in the period, week numbers, dates and years: never a score.
    expect(year.replace(/ 2026|last 12 months/g, '')).not.toMatch(/\d/);
  });
});

describe('barHeight', () => {
  it('is value / 5 × max, never below the minimum', () => {
    expect(barHeight(5)).toBe(BAR_MAX_H);
    expect(barHeight(2.5)).toBe(BAR_MAX_H / 2);
    expect(barHeight(0.1)).toBe(BAR_MIN_H);
    expect(barHeight(1)).toBeCloseTo(21.6);
  });
});

describe('computeStreak', () => {
  const k = key;
  it('counts back from today when today is logged', () => {
    expect(computeStreak([k('2026-12-08'), k('2026-12-07'), k('2026-12-06')], TODAY)).toBe(3);
  });

  it('counts back from yesterday when only yesterday is logged', () => {
    expect(computeStreak([k('2026-12-07'), k('2026-12-06')], TODAY)).toBe(2);
  });

  it('stops at a gap', () => {
    expect(computeStreak([k('2026-12-08'), k('2026-12-07'), k('2026-12-05')], TODAY)).toBe(2);
  });

  it('is 0 without today or yesterday, and for no dates', () => {
    expect(computeStreak([k('2026-12-06')], TODAY)).toBe(0);
    expect(computeStreak([], TODAY)).toBe(0);
  });

  it('ignores duplicates and clamps future dates to today (D46)', () => {
    expect(computeStreak([k('2026-12-09'), k('2026-12-08'), k('2026-12-08'), k('2026-12-07')], TODAY)).toBe(2);
    expect(computeStreak([k('2026-12-10'), k('2026-12-07')], TODAY)).toBe(2);
  });

  it('1 to 2 days ahead only count as today: they never extend or bridge a streak', () => {
    // Today is 8 Dec; 9 and 10 Dec both clamp to today, 6 Dec is a gap behind yesterday.
    expect(computeStreak([k('2026-12-10'), k('2026-12-09'), k('2026-12-06')], TODAY)).toBe(1);
    expect(computeStreak([k('2026-12-10'), k('2026-12-09'), k('2026-12-07'), k('2026-12-06')], TODAY)).toBe(3);
  });

  it('a gap of one missing day ends the streak at the day before it', () => {
    expect(computeStreak([k('2026-12-07'), k('2026-12-05'), k('2026-12-04')], TODAY)).toBe(1);
  });

  it('walks across month, year and DST boundaries by calendar days', () => {
    expect(computeStreak([k('2027-01-01'), k('2026-12-31'), k('2026-12-30')], k('2027-01-01'))).toBe(3);
    expect(computeStreak([k('2026-03-09'), k('2026-03-08'), k('2026-03-07')], k('2026-03-09'))).toBe(3);
    expect(computeStreak([k('2026-11-02'), k('2026-11-01'), k('2026-10-31')], k('2026-11-02'))).toBe(3);
  });
});

describe('streak text', () => {
  it('singular, plural and the hint at 0', () => {
    expect(streakText(1)).toBe('1 day in a row');
    expect(streakText(4)).toBe('4 days in a row');
    expect(streakText(0)).toBe('0 days in a row');
    expect(streakAccessibilityLabel(3)).toBe('3 days in a row');
    expect(streakAccessibilityLabel(0)).toBe(`0 days in a row. ${STREAK_HINT}`);
  });
});

describe('compactLabelCells', () => {
  const cellsFor = (today: string) =>
    compactLabelCells(buildBuckets([], 'year', key(today), 'mood')).map(({ label, span, align }) => ({
      label,
      span,
      align,
    }));

  it('p = 0 (Jan … Dec): four three-column cells, each label start-aligned at its own column', () => {
    expect(cellsFor('2026-12-08')).toEqual([
      { label: 'Jan', span: 3, align: 'start' },
      { label: 'Apr', span: 3, align: 'start' },
      { label: 'Jul', span: 3, align: 'start' },
      { label: 'Oct', span: 3, align: 'start' },
    ]);
  });

  it('p = 1 (Dec … Nov): four three-column cells, each label centred on its own column', () => {
    expect(cellsFor('2026-11-10')).toEqual([
      { label: 'Jan', span: 3, align: 'center' },
      { label: 'Apr', span: 3, align: 'center' },
      { label: 'Jul', span: 3, align: 'center' },
      { label: 'Oct', span: 3, align: 'center' },
    ]);
  });

  it('p = 2 (Feb … Jan): four three-column cells, each label end-aligned at its own column', () => {
    expect(cellsFor('2026-01-15')).toEqual([
      { label: 'Apr', span: 3, align: 'end' },
      { label: 'Jul', span: 3, align: 'end' },
      { label: 'Oct', span: 3, align: 'end' },
      { label: 'Jan', span: 3, align: 'end' },
    ]);
  });

  it('every window: four three-column cells, one per group of three columns, holding that group\'s label', () => {
    const offsetAlign = ['start', 'center', 'end'] as const;
    for (let month = 1; month <= 12; month += 1) {
      const buckets = buildBuckets([], 'year', key(`2026-${String(month).padStart(2, '0')}-10`), 'mood');
      const cells = compactLabelCells(buckets);
      expect(cells.map((c) => c.span)).toEqual([3, 3, 3, 3]);
      cells.forEach((cell, group) => {
        const offset = buckets.slice(group * 3, group * 3 + 3).findIndex((b) => b.compactLabel);
        expect(offset).toBeGreaterThanOrEqual(0);
        expect(cell.key).toBe(buckets[group * 3 + offset]?.key);
        expect(cell.label).toBe(buckets[group * 3 + offset]?.label);
        expect(cell.align).toBe(offsetAlign[offset]);
      });
    }
  });

  it('a group without a labelled bucket becomes a filler cell; a one-column group is centred', () => {
    const buckets = buildBuckets([], 'year', key('2026-12-08'), 'mood');
    const noLabels = buckets.slice(0, 4).map((b) => ({ ...b, compactLabel: false }));
    expect(compactLabelCells(noLabels).map(({ label, span }) => ({ label, span }))).toEqual([
      { label: '', span: 3 },
      { label: '', span: 1 },
    ]);
    const lastAlone = buckets.slice(0, 4).map((b, i) => ({ ...b, compactLabel: i === 3 }));
    expect(compactLabelCells(lastAlone).map(({ label, span, align }) => ({ label, span, align }))).toEqual([
      { label: '', span: 3, align: 'center' },
      { label: 'Apr', span: 1, align: 'center' },
    ]);
  });

  it('every window covers exactly 12 columns with 4 labels', () => {
    for (let month = 1; month <= 12; month += 1) {
      const cells = cellsFor(`2026-${String(month).padStart(2, '0')}-10`);
      expect(cells.reduce((sum, c) => sum + c.span, 0)).toBe(12);
      expect(cells.filter((c) => c.label !== '')).toHaveLength(4);
    }
  });
});
