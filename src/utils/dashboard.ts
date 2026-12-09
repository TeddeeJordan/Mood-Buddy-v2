import {
  BAR_MAX_H,
  BAR_MIN_H,
  CHART_CAPTIONS,
  CHART_TITLES,
  type DashboardRange,
  MONTH_FULL,
  MONTH_SHORT,
  MONTH_WINDOW_DAYS,
  NO_CHECK_INS,
  RANGE_BUCKET_COUNTS,
  RANGE_PERIODS,
  STREAK_HINT,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
  YEAR_COMPACT_LABEL_EVERY,
} from '@/constants/dashboard';
import { type Metric, optionForValue, SCALES } from '@/constants/scales';
import type { LocalDateKey } from '@/types/dates';
import type { MoodEntryRow } from '@/types/db';

import { addDaysToKey, clampToToday, localDateKeyFromUtc, toLocalDateKey } from './dates';

/**
 * Dashboard calculations (SPEC §3.5). Pure: every function takes `today` (the device-local date)
 * as a parameter and never reads the clock. All date maths is calendar arithmetic on
 * `YYYY-MM-DD` keys, so DST can never shift a bucket.
 */

/** An entry with its day computed once: write-time local date (D20), clamped to today (D46). */
export interface DatedEntry {
  day: LocalDateKey;
  entry: MoodEntryRow;
}

export interface ChartBucket {
  /** Stable React key (the bucket's first day). */
  key: string;
  /** Short visible label: "Mo", "W1", "Jan". */
  label: string;
  /** Full spoken name: "Monday", "Week 1, 10 to 16 November", "January 2026". */
  name: string;
  /** First and last local day of the bucket (inclusive). */
  start: LocalDateKey;
  end: LocalDateKey;
  /** Mean of the day means (D31), or null without check-ins. */
  value: number | null;
  /** Days with at least one check-in. */
  dayCount: number;
  /** Drawn in the compact Year view (every third month); always true for Week and Month. */
  compactLabel: boolean;
  /** "Monday: Content" / "Tuesday: no check-ins" / "Week 1, …: Stressed, high stress". Words only. */
  accessibilityLabel: string;
}

function keyParts(key: LocalDateKey): { year: number; month: number; day: number } {
  return { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)), day: Number(key.slice(8, 10)) };
}

function monthStartKey(year: number, month: number): LocalDateKey {
  // Normalise month overflow/underflow (month is 1-based and may be ≤ 0 or > 12).
  const zeroBased = year * 12 + (month - 1);
  const y = Math.floor(zeroBased / 12);
  const m = zeroBased - y * 12 + 1;
  return toLocalDateKey(`${String(y).padStart(4, '0')}-${m < 10 ? `0${m}` : m}-01`);
}

/** First day of the month `monthsBack` calendar months before `key`'s month. */
export function monthStartBefore(key: LocalDateKey, monthsBack: number): LocalDateKey {
  const { year, month } = keyParts(key);
  return monthStartKey(year, month - monthsBack);
}

/** Day of the week (0 = Sunday) of a calendar date, independent of the device zone. */
export function weekdayOfKey(key: LocalDateKey): number {
  const { year, month, day } = keyParts(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** The local-date window a range covers, inclusive. Word clouds use the same window (Q4). */
export function rangeWindow(range: DashboardRange, today: LocalDateKey): { start: LocalDateKey; end: LocalDateKey } {
  switch (range) {
    case 'week':
      return { start: addDaysToKey(today, -(RANGE_BUCKET_COUNTS.week - 1)), end: today };
    case 'month':
      return { start: addDaysToKey(today, -(RANGE_BUCKET_COUNTS.month * MONTH_WINDOW_DAYS - 1)), end: today };
    case 'year':
      return { start: monthStartBefore(today, RANGE_BUCKET_COUNTS.year - 1), end: today };
  }
}

/** Computes each entry's day once (D20 write-time local date, then the D46 clamp to today). */
export function toDatedEntries(entries: readonly MoodEntryRow[], today: LocalDateKey): DatedEntry[] {
  return entries.map((entry) => ({
    day: clampToToday(localDateKeyFromUtc(entry.timestamp, entry.tz_offset_min), today),
    entry,
  }));
}

/** Entries whose (clamped) day lies in [start, end]. */
export function entriesInWindow(
  dated: readonly DatedEntry[],
  window: { start: LocalDateKey; end: LocalDateKey },
): DatedEntry[] {
  return dated.filter((d) => d.day >= window.start && d.day <= window.end);
}

/** Each day's mean of `metric` (D31: a day first collapses to the mean of its entries). */
export function dayMeans(dated: readonly DatedEntry[], metric: Metric): Map<LocalDateKey, number> {
  const sums = new Map<LocalDateKey, { sum: number; n: number }>();
  for (const { day, entry } of dated) {
    const acc = sums.get(day);
    if (acc) {
      acc.sum += entry[metric];
      acc.n += 1;
    } else {
      sums.set(day, { sum: entry[metric], n: 1 });
    }
  }
  const means = new Map<LocalDateKey, number>();
  sums.forEach(({ sum, n }, day) => means.set(day, sum / n));
  return means;
}

interface BucketFrame {
  key: string;
  label: string;
  name: string;
  start: LocalDateKey;
  end: LocalDateKey;
  compactLabel: boolean;
}

function dayMonthText(key: LocalDateKey): { day: number; month: string } {
  const { month, day } = keyParts(key);
  return { day, month: MONTH_FULL[month - 1] };
}

/** "10 to 16 November" or "28 October to 3 November". */
export function spanText(start: LocalDateKey, end: LocalDateKey): string {
  const a = dayMonthText(start);
  const b = dayMonthText(end);
  return a.month === b.month ? `${a.day} to ${b.day} ${b.month}` : `${a.day} ${a.month} to ${b.day} ${b.month}`;
}

/** The buckets of a range in time order (oldest left), without values. */
export function bucketFrames(range: DashboardRange, today: LocalDateKey): BucketFrame[] {
  if (range === 'week') {
    return Array.from({ length: RANGE_BUCKET_COUNTS.week }, (_, i) => {
      const day = addDaysToKey(today, i - (RANGE_BUCKET_COUNTS.week - 1));
      const weekday = weekdayOfKey(day);
      return {
        key: day,
        label: WEEKDAY_SHORT[weekday],
        name: WEEKDAY_FULL[weekday],
        start: day,
        end: day,
        compactLabel: true,
      };
    });
  }
  if (range === 'month') {
    const count = RANGE_BUCKET_COUNTS.month;
    return Array.from({ length: count }, (_, i) => {
      const end = addDaysToKey(today, -(count - 1 - i) * MONTH_WINDOW_DAYS);
      const start = addDaysToKey(end, -(MONTH_WINDOW_DAYS - 1));
      return {
        key: start,
        label: `W${i + 1}`,
        name: `Week ${i + 1}, ${spanText(start, end)}`,
        start,
        end,
        compactLabel: true,
      };
    });
  }
  const count = RANGE_BUCKET_COUNTS.year;
  return Array.from({ length: count }, (_, i) => {
    const start = monthStartBefore(today, count - 1 - i);
    const nextStart = monthStartBefore(today, count - 2 - i);
    const lastDay = addDaysToKey(nextStart, -1);
    const { year, month } = keyParts(start);
    return {
      key: start,
      label: MONTH_SHORT[month - 1],
      name: `${MONTH_FULL[month - 1]} ${year}`,
      start,
      end: lastDay < today ? lastDay : today,
      compactLabel: (month - 1) % YEAR_COMPACT_LABEL_EVERY === 0,
    };
  });
}

/** Spoken value of a bucket: the option label, plus the direction for stress/anxiety. No numbers. */
export function bucketValueText(metric: Metric, value: number | null): string {
  if (value === null) return NO_CHECK_INS;
  const scale = SCALES[metric];
  const option = optionForValue(scale, Math.round(value));
  if (option === undefined) return NO_CHECK_INS;
  return scale.displayDirection === 'descending' ? `${option.label}, ${option.direction}` : option.label;
}

export function bucketAccessibilityLabel(name: string, metric: Metric, value: number | null): string {
  return `${name}: ${bucketValueText(metric, value)}`;
}

/**
 * Bars for one metric. Each bucket is the mean of its days' means (D31), or null without
 * check-ins. `dated` should come from `toDatedEntries` (already clamped, D46).
 */
export function buildBuckets(
  dated: readonly DatedEntry[],
  range: DashboardRange,
  today: LocalDateKey,
  metric: Metric,
): ChartBucket[] {
  const means = dayMeans(dated, metric);
  return bucketFrames(range, today).map((frame) => {
    let sum = 0;
    let dayCount = 0;
    means.forEach((mean, day) => {
      if (day >= frame.start && day <= frame.end) {
        sum += mean;
        dayCount += 1;
      }
    });
    const value = dayCount > 0 ? sum / dayCount : null;
    return {
      ...frame,
      value,
      dayCount,
      accessibilityLabel: bucketAccessibilityLabel(frame.name, metric, value),
    };
  });
}

/**
 * The chart's single text alternative: title and period, the direction caption, then every bucket
 * in words, e.g. "Mood, last 7 days. Taller bar = better mood. Monday: Content. Tuesday: no
 * check-ins. …". With no data at all: "… No check-ins in the last 7 days."
 */
export function chartSummary(metric: Metric, range: DashboardRange, buckets: readonly ChartBucket[]): string {
  const period = RANGE_PERIODS[range];
  const head = `${CHART_TITLES[metric]}, ${period}. ${CHART_CAPTIONS[metric]}.`;
  if (buckets.every((b) => b.value === null)) return `${head} No check-ins in the ${period}.`;
  return `${head} ${buckets.map((b) => `${b.accessibilityLabel}.`).join(' ')}`;
}

/** One cell of the compact Year labels row. `span` is its width in bucket columns. */
export interface CompactLabelCell {
  key: string;
  /** Empty for a filler cell. */
  label: string;
  span: number;
  /** Text alignment that keeps the label under its own column. */
  align: 'start' | 'center' | 'end';
}

/**
 * Compact Year labels row. The 12 columns are split into consecutive groups of
 * `YEAR_COMPACT_LABEL_EVERY` (3) from the first column, and each group becomes one cell three
 * columns wide. Labelled months are every third month, so every group holds exactly one of them,
 * at the same offset in every group of a window. The label is aligned towards its own column:
 * offset 0 → start (the text starts at its column's left edge), 1 → centre (centred on its column),
 * 2 → end (the text ends at its column's right edge). So every label always has three columns of
 * width, the labels never collide (each stays inside its own group), and they keep one consistent
 * alignment per window. A centred three-column cell for the first or last column would need a
 * column outside the plot, and a narrower edge cell (two columns) was too narrow for "Jan"/"Oct"
 * at iOS AX4/AX5. A group without a labelled bucket (only if the data broke the every-third rule)
 * becomes an empty filler cell, so the spans always add up to `buckets.length`.
 */
export function compactLabelCells(buckets: readonly ChartBucket[]): CompactLabelCell[] {
  const cells: CompactLabelCell[] = [];
  for (let first = 0; first < buckets.length; first += YEAR_COMPACT_LABEL_EVERY) {
    const group = buckets.slice(first, first + YEAR_COMPACT_LABEL_EVERY);
    const offset = group.findIndex((bucket) => bucket.compactLabel);
    const labelled = offset === -1 ? undefined : group[offset];
    if (labelled === undefined) {
      cells.push({ key: `gap-${first}`, label: '', span: group.length, align: 'center' });
      continue;
    }
    const align =
      group.length === 1 || (offset > 0 && offset < group.length - 1)
        ? 'center'
        : offset === 0
          ? 'start'
          : 'end';
    cells.push({ key: labelled.key, label: labelled.label, span: group.length, align });
  }
  return cells;
}

/** Bar height for a bucket mean: max(avg / 5 × BAR_MAX_H, BAR_MIN_H). */
export function barHeight(avg: number): number {
  return Math.max((avg / 5) * BAR_MAX_H, BAR_MIN_H);
}

/**
 * Consecutive logged days ending today, or ending yesterday when today has no entry yet; else 0.
 * Dates after today count as today (D46). Calendar-pure, so DST needs no special case.
 */
export function computeStreak(localDates: readonly LocalDateKey[], today: LocalDateKey): number {
  const days = new Set(localDates.map((d) => clampToToday(d, today)));
  const yesterday = addDaysToKey(today, -1);
  let cursor: LocalDateKey | null = days.has(today) ? today : days.has(yesterday) ? yesterday : null;
  let count = 0;
  while (cursor !== null && days.has(cursor)) {
    count += 1;
    cursor = addDaysToKey(cursor, -1);
  }
  return count;
}

/** "1 day in a row" / "n days in a row". */
export function streakText(streak: number): string {
  return streak === 1 ? '1 day in a row' : `${streak} days in a row`;
}

/**
 * "3 days in a row", plus the hint at 0. No "Daily streak" prefix: the card's header right above
 * already says it, and the label then matches the visible text.
 */
export function streakAccessibilityLabel(streak: number): string {
  const base = streakText(streak);
  return streak === 0 ? `${base}. ${STREAK_HINT}` : base;
}
