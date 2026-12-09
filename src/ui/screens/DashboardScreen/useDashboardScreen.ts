import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';

import {
  CHART_CAPTIONS,
  CHART_TITLES,
  DASHBOARD_ERROR_MESSAGE,
  type DashboardRange,
  DEFAULT_DASHBOARD_RANGE,
  RANGE_PERIODS,
  WORD_CLOUD_EMPTY_TEXT,
  WORD_CLOUD_SUMMARY_PREFIX,
  WORD_CLOUD_TITLES,
  type WordCloudKind,
  YEAR_COMPACT_FONT_SCALE,
} from '@/constants/dashboard';
import type { Metric } from '@/constants/scales';
import { useDashboardEntries, useStreakDates } from '@/hooks/useDashboardData';
import { useTodayKey } from '@/hooks/useTodayKey';
import type { LocalDateKey } from '@/types/dates';
import {
  buildBuckets,
  type ChartBucket,
  chartSummary,
  computeStreak,
  type DatedEntry,
  entriesInWindow,
  rangeWindow,
  toDatedEntries,
} from '@/utils/dashboard';
import { topWords, wordCloudSummary, type WordCount } from '@/utils/wordCloud';

export type DashboardStatus = 'loading' | 'error' | 'ready';

export interface DashboardChart {
  metric: Metric;
  title: string;
  caption: string;
  summary: string;
  buckets: ChartBucket[];
}

export interface DashboardWordCloud {
  kind: WordCloudKind;
  title: string;
  emptyText: string;
  summary: string;
  words: WordCount[];
}

/** The three note columns per word cloud ('stress_note_1' … 'anxiety_note_3'). */
type NoteColumn = `${WordCloudKind}_note_${1 | 2 | 3}`;

const NOTE_COLUMNS: Readonly<Record<WordCloudKind, readonly NoteColumn[]>> = {
  stress: ['stress_note_1', 'stress_note_2', 'stress_note_3'],
  anxiety: ['anxiety_note_1', 'anxiety_note_2', 'anxiety_note_3'],
};

function notesOf(dated: readonly DatedEntry[], kind: WordCloudKind): (string | null)[] {
  const notes: (string | null)[] = [];
  for (const { entry } of dated) {
    for (const column of NOTE_COLUMNS[kind]) notes.push(entry[column]);
  }
  return notes;
}

function chartFor(
  metric: Metric,
  dated: readonly DatedEntry[],
  range: DashboardRange,
  today: LocalDateKey,
): DashboardChart {
  const buckets = buildBuckets(dated, range, today, metric);
  return {
    metric,
    title: CHART_TITLES[metric],
    caption: CHART_CAPTIONS[metric],
    summary: chartSummary(metric, range, buckets),
    buckets,
  };
}

function wordCloudFor(kind: WordCloudKind, dated: readonly DatedEntry[], range: DashboardRange): DashboardWordCloud {
  const words = topWords(notesOf(dated, kind));
  return {
    kind,
    title: WORD_CLOUD_TITLES[kind],
    emptyText: WORD_CLOUD_EMPTY_TEXT[kind],
    summary: wordCloudSummary(WORD_CLOUD_SUMMARY_PREFIX[kind], RANGE_PERIODS[range], words),
    words,
  };
}

/**
 * Dashboard state (SPEC §1.4, §3.5). The range is local state (resets to Week on every launch,
 * Q8); entries and streak dates come from TanStack Query (never Redux); everything else is derived
 * in render (the React Compiler memoises it). `today` re-reads on focus, foreground and at local
 * midnight, and a changed day changes the query key.
 */
export function useDashboardScreen() {
  const today = useTodayKey({ refreshAtMidnight: true });
  const [range, setRange] = useState<DashboardRange>(DEFAULT_DASHBOARD_RANGE);
  const entriesQuery = useDashboardEntries(today);
  const streakQuery = useStreakDates();
  const { fontScale } = useWindowDimensions();
  const isFocused = useIsFocused();

  // A refetch of a query without data resets it to status 'pending' and error null (TanStack Query
  // v5), so isError alone would drop the error card (and the focused Try again button) the moment a
  // retry starts. The day a Try again was started for is tracked explicitly and cleared when its
  // refetches settle; a day rollover meanwhile makes it stale (the new day's key is a fresh load).
  const [retryingDay, setRetryingDay] = useState<LocalDateKey | null>(null);
  const isRetrying = retryingDay === today;

  // Either query failing (or a retry of one in flight) shows the error state: never a partial (and
  // so misleading) dashboard.
  const failed = entriesQuery.isError || streakQuery.isError || isRetrying;
  const entries = entriesQuery.data;
  const dates = streakQuery.data;
  let status: DashboardStatus;
  if (failed) status = 'error';
  else if (entries === undefined || dates === undefined) status = 'loading';
  else status = 'ready';
  // Changes on every failed attempt (a timestamp could repeat within one millisecond).
  const errorCount = entriesQuery.errorUpdateCount + streakQuery.errorUpdateCount;

  const retry = () => {
    if (isRetrying) return;
    // Only the failed query is refetched. cancelRefetch: false — a second tap that lands before
    // the re-render joins the request in flight instead of restarting it.
    const refetches: Promise<unknown>[] = [];
    if (entriesQuery.isError) refetches.push(entriesQuery.refetch({ cancelRefetch: false }));
    if (streakQuery.isError) refetches.push(streakQuery.refetch({ cancelRefetch: false }));
    if (refetches.length === 0) return;
    const day = today;
    setRetryingDay(day);
    void Promise.allSettled(refetches).then(() => {
      setRetryingDay((current) => (current === day ? null : current));
    });
  };

  // The error appears without focus moving: announce it on both platforms, only while focused
  // (JS Tabs keep the Dashboard mounted). The effect event reads focus without depending on it, so
  // regaining focus alone doesn't repeat it; a new failure (errorCount, e.g. a failed retry) does.
  const announce = useEffectEvent((message: string) => {
    if (isFocused) AccessibilityInfo.announceForAccessibility(message);
  });
  useEffect(() => {
    if (status === 'error') announce(DASHBOARD_ERROR_MESSAGE);
  }, [status, errorCount]);

  // Each row's local day is computed once and reused for every chart and both word clouds.
  const dated = entries !== undefined ? toDatedEntries(entries, today) : [];
  const inRange = entriesInWindow(dated, rangeWindow(range, today));
  const charts: Record<Metric, DashboardChart> = {
    mood: chartFor('mood', inRange, range, today),
    stress: chartFor('stress', inRange, range, today),
    anxiety: chartFor('anxiety', inRange, range, today),
  };
  const wordClouds: Record<WordCloudKind, DashboardWordCloud> = {
    stress: wordCloudFor('stress', inRange, range),
    anxiety: wordCloudFor('anxiety', inRange, range),
  };
  const streak = dates !== undefined ? computeStreak(dates, today) : 0;

  // Year at large text (Q2): every third month label, no emoji. No font-size cap.
  const compactYear = range === 'year' && fontScale >= YEAR_COMPACT_FONT_SCALE;

  return {
    status,
    range,
    setRange,
    charts,
    wordClouds,
    streak,
    showEmoji: !compactYear,
    compactLabels: compactYear,
    isRetrying,
    retry,
  };
}
