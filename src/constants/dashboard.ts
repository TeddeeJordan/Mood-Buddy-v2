import type { Metric } from './scales';

/** Dashboard ranges (SPEC §1.4, §3.5). The selected range is local screen state; Week is the default. */
export type DashboardRange = 'week' | 'month' | 'year';

export const DASHBOARD_RANGES: readonly DashboardRange[] = ['week', 'month', 'year'];
export const DEFAULT_DASHBOARD_RANGE: DashboardRange = 'week';

/** Visible segment labels. */
export const RANGE_LABELS: Readonly<Record<DashboardRange, string>> = {
  week: 'Week',
  month: 'Month',
  year: 'Year',
};

/** The period each range covers, in words (accessible labels and summaries). */
export const RANGE_PERIODS: Readonly<Record<DashboardRange, string>> = {
  week: 'last 7 days',
  month: 'last 4 weeks',
  year: 'last 12 months',
};

/** Number of buckets per range: 7 days, 4 rolling 7-day windows, 12 calendar months. */
export const RANGE_BUCKET_COUNTS: Readonly<Record<DashboardRange, number>> = {
  week: 7,
  month: 4,
  year: 12,
};

/** Days in one Month-range window (W1 … W4 are rolling, not calendar weeks). */
export const MONTH_WINDOW_DAYS = 7;

/**
 * The query loads up to this many days after device today: after westward travel an entry's
 * stored local date can be ahead of today (UTC offsets span 26 h), and D46 counts it as today.
 */
export const MAX_DAYS_AHEAD = 2;

// ---- Bar charts (old app: chart 148, bar max 108, min 5, empty stub 4) ----

/** Tallest bar (value 5). A graphic, so a fixed height is fine. */
export const BAR_MAX_H = 108;
/** Shortest bar for a bucket with data, so a low value stays visible. */
export const BAR_MIN_H = 5;
/** Height of the stub shown for a bucket without check-ins. */
export const EMPTY_BAR_H = 4;
/** Minimum height of a bar column (bar plus the emoji above it); grows with the emoji. */
export const CHART_MIN_H = 148;

/**
 * Year view at large text (owner decision Q2): from this font scale, only every third month label
 * (Jan, Apr, Jul, Oct) is drawn and the emoji above the bars are hidden. The accessible summary
 * still lists all 12 months. No font-size cap.
 */
export const YEAR_COMPACT_FONT_SCALE = 1.5;
/** In the compact Year view, a month label is drawn when its month index (Jan = 0) divides by this. */
export const YEAR_COMPACT_LABEL_EVERY = 3;

export const CHART_TITLES: Readonly<Record<Metric, string>> = {
  mood: 'Mood',
  stress: 'Stress',
  anxiety: 'Anxiety',
};

/** Direction captions (D4, D39, SPEC §3.2). Also the second sentence of each chart's summary. */
export const CHART_CAPTIONS: Readonly<Record<Metric, string>> = {
  mood: 'Taller bar = better mood',
  stress: 'Taller bar = more stress',
  anxiety: 'Taller bar = more anxiety',
};

export const NO_CHECK_INS = 'no check-ins';

export const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
export const WEEKDAY_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
export const MONTH_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

// ---- Word clouds ----

export type WordCloudKind = 'stress' | 'anxiety';

export const WORD_CLOUD_TOP_N = 5;
/** Word font size = round(WORD_MIN_FONT + count / max × WORD_FONT_RANGE) (old app's scale). */
export const WORD_MIN_FONT = 14;
export const WORD_FONT_RANGE = 12;

export const WORD_CLOUD_TITLES: Readonly<Record<WordCloudKind, string>> = {
  stress: 'Top Stressors',
  anxiety: 'Top Anxiety Triggers',
};

/** Start of the spoken summary, e.g. "Top stressors in the last 7 days: work, 3 times; …". */
export const WORD_CLOUD_SUMMARY_PREFIX: Readonly<Record<WordCloudKind, string>> = {
  stress: 'Top stressors',
  anxiety: 'Top anxiety triggers',
};

export const WORD_CLOUD_EMPTY_TEXT: Readonly<Record<WordCloudKind, string>> = {
  stress: 'No stressor notes yet — high-stress days unlock this.',
  anxiety: 'No anxiety notes yet — high-anxiety days unlock this.',
};

/**
 * The old app's 60 stop words (`lib/dashboard-utils.ts`). English only (D22 known limit).
 * Contractions are listed without apostrophes because the tokeniser strips them first ("don't" →
 * "dont").
 */
export const STOP_WORDS: ReadonlySet<string> = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'i', 'my', 'me', 'it',
  'of', 'to', 'in', 'that', 'this', 'for', 'with', 'at', 'by', 'from', 'on', 'be', 'not',
  'so', 'just', 'about', 'what', 'when', 'how', 'do', 'did', 'have', 'had', 'get', 'got',
  'can', 'will', 'would', 'could', 'should', 'he', 'she', 'they', 'we', 'you', 'its',
  'im', 'ive', 'dont', 'cant', 'wont', 'am', 'feel', 'feeling', 'really', 'very',
]);

// ---- Streak and screen states ----

export const STREAK_TITLE = 'Daily Streak';
export const STREAK_HINT = 'Log your mood today to start your streak!';

export const DASHBOARD_TITLE = 'Dashboard';
export const DASHBOARD_LOADING_LABEL = 'Loading dashboard';
export const DASHBOARD_ERROR_MESSAGE = "Couldn't load your dashboard.";
export const DASHBOARD_RETRY_LABEL = 'Try again';
/** Starts with the visible label (WCAG 2.5.3). */
export const DASHBOARD_RETRY_ACCESSIBILITY_LABEL = 'Try again loading the dashboard';
/** Accessible name of the range selector (tablist). */
export const RANGE_SELECTOR_LABEL = 'Dashboard range';
