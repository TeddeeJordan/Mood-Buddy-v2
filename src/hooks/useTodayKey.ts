import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { LocalDateKey } from '@/types/dates';
import { localDateKeyFromDate, startOfNextLocalDay } from '@/utils/dates';

/**
 * The midnight timer fires this long after the computed start of the next day, so a timer that
 * fires a little early (timer drift) can't re-read the old date.
 */
export const MIDNIGHT_TIMER_SLACK_MS = 1000;

export interface UseTodayKeyOptions {
  /**
   * Also re-read the date at local midnight while the screen stays mounted (a `setTimeout` to the
   * start of the next local day, re-armed after each fire, cleared on unmount). Opt-in: only the
   * Dashboard uses it. JS timers don't run while the app is suspended; the foreground listener
   * covers that case.
   */
  refreshAtMidnight?: boolean;
}

/**
 * The device-local date, re-read when the screen gains focus or the app returns to the foreground
 * (and at local midnight with `refreshAtMidnight`). The AppState listener and the timer are removed
 * on unmount.
 */
export function useTodayKey({ refreshAtMidnight = false }: UseTodayKeyOptions = {}): LocalDateKey {
  const [today, setToday] = useState<LocalDateKey>(() => localDateKeyFromDate());
  const refresh = useCallback(() => setToday(localDateKeyFromDate()), []);

  useFocusEffect(refresh);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  useEffect(() => {
    if (!refreshAtMidnight) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      const now = new Date();
      const delay = Math.max(startOfNextLocalDay(now).getTime() - now.getTime(), 0) + MIDNIGHT_TIMER_SLACK_MS;
      timer = setTimeout(() => {
        refresh();
        arm();
      }, delay);
    };
    arm();
    return () => clearTimeout(timer);
  }, [refreshAtMidnight, refresh]);

  return today;
}
