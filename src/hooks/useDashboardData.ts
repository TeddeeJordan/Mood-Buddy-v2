import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { MAX_DAYS_AHEAD } from '@/constants/dashboard';
import { useEntriesRepository } from '@/hooks/useRepositories';
import { queryKeys } from '@/services/query/queryKeys';
import type { LocalDateKey } from '@/types/dates';
import { rangeWindow } from '@/utils/dashboard';
import { addDaysToKey } from '@/utils/dates';

/**
 * The one local-date window the Dashboard loads: the Year window (first day of the month 11 months
 * before today's month) up to today + MAX_DAYS_AHEAD, which catches entries dated after today (D46).
 * Week, Month and Year are all computed from this one result, so switching ranges needs no query.
 */
export function dashboardQueryWindow(today: LocalDateKey): { start: LocalDateKey; end: LocalDateKey } {
  return { start: rangeWindow('year', today).start, end: addDaysToKey(today, MAX_DAYS_AHEAD) };
}

/**
 * Entries for the Dashboard window. Only this app writes entries and every write invalidates
 * `entries.all`, so the data never goes stale on its own (`staleTime: Infinity`). A day rollover
 * changes the key; the previous day's data stays on screen while the new key loads.
 */
export function useDashboardEntries(today: LocalDateKey) {
  const repository = useEntriesRepository();
  const { start, end } = dashboardQueryWindow(today);
  return useQuery({
    queryKey: queryKeys.entries.range(start, end),
    queryFn: () => repository.getEntriesInLocalRange(start, end),
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
}

/** Every distinct write-time local date with an entry (streak; SELECT DISTINCT, unbounded). */
export function useStreakDates() {
  const repository = useEntriesRepository();
  return useQuery({
    queryKey: queryKeys.entries.localDates(),
    queryFn: () => repository.getDistinctLocalDates(),
    staleTime: Infinity,
  });
}
