import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { queryKeys } from '@/services/query/queryKeys';
import { readQuoteCache, writeQuoteCache } from '@/services/storage/settingsStorage';
import {
  fetchRandomQuote,
  isServicePseudoQuote,
  normalizeQuote,
  type Quote,
} from '@/services/zenquotes/zenQuotesService';
import type { LocalDateKey } from '@/types/dates';
import { localDateKeyFromDate } from '@/utils/dates';

/** Keep an unused day's quote in memory for a day. */
export const QUOTE_GC_TIME_MS = 24 * 60 * 60 * 1000;

/**
 * The cached quote (any date), validated like a fresh one (including the service pseudo-quote
 * check); null when there is none.
 */
function readCachedQuote(): (Quote & { localDate: string }) | null {
  const cache = readQuoteCache();
  if (cache === null) return null;
  const quote = normalizeQuote(cache);
  if (quote === null || isServicePseudoQuote(quote)) return null;
  return { ...quote, localDate: cache.localDate };
}

/**
 * Today's quote (D21): the MMKV cache when it is already from `today`, otherwise one network
 * fetch, written to the cache before it is returned. So at most one successful fetch per local day,
 * across app restarts. The write is skipped when the cache already holds a later day's quote (a
 * fetch for the previous day that finishes after midnight must not overwrite the new day's quote;
 * YYYY-MM-DD keys compare lexicographically).
 */
export async function loadDailyQuote(today: LocalDateKey, signal?: AbortSignal): Promise<Quote> {
  const cached = readCachedQuote();
  if (cached !== null && cached.localDate === today) return { q: cached.q, a: cached.a };
  const quote = await fetchRandomQuote(signal);
  const latest = readCachedQuote();
  if (latest === null || latest.localDate <= today) writeQuoteCache({ ...quote, localDate: today });
  return quote;
}

export type DailyQuoteStatus = 'loading' | 'success' | 'fallback' | 'error';

export interface DailyQuote {
  /** Today's quote on success; the last good quote (any date) on fallback; null otherwise. */
  quote: Quote | null;
  /** `fallback`: today's fetch failed and an earlier cached quote is shown. `error`: failed, no cache. */
  status: DailyQuoteStatus;
  /** A Try again is in flight (status stays `fallback`/`error` and the quote stays until it settles). */
  isRetrying: boolean;
  /** Changes on every failed attempt, so a repeated failure can be announced again. 0 before any. */
  errorUpdatedAt: number;
  retry: () => void;
}

/** The device-local date, re-read when the screen gains focus or the app returns to the foreground. */
function useTodayKey(): LocalDateKey {
  const [today, setToday] = useState<LocalDateKey>(() => localDateKeyFromDate());
  const refresh = useCallback(() => setToday(localDateKeyFromDate()), []);

  useFocusEffect(refresh);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  return today;
}

/**
 * The Daily Inspiration quote through TanStack Query, keyed by the local date so it rolls over at
 * local midnight (picked up on the next focus or foreground, by useTodayKey). Never refetched within
 * a day: `staleTime: Infinity`, and `refetchOnWindowFocus` / `refetchOnReconnect` are off, because a
 * failed query has no data and counts as stale, so those triggers would refetch on every foreground
 * or reconnect (spending free-tier calls) even while Profile is mounted but not focused. No automatic
 * retries; the card has a Try again button.
 */
export function useDailyQuote(): DailyQuote {
  const today = useTodayKey();
  const query = useQuery({
    queryKey: queryKeys.quote(today),
    queryFn: ({ signal }) => loadDailyQuote(today, signal),
    staleTime: Infinity,
    gcTime: QUOTE_GC_TIME_MS,
    retry: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const { isError, errorUpdatedAt, data, isFetching, refetch } = query;

  // A refetch of a query without data resets it to status 'pending' and error null (TanStack Query
  // v5), so isError alone can't tell a retry from a first load. The day key a Try again was started
  // for is tracked explicitly and cleared when that refetch settles; a day rollover meanwhile makes
  // it stale (the new day's query is an ordinary first load).
  const [retryingDay, setRetryingDay] = useState<LocalDateKey | null>(null);
  const isRetrying = retryingDay === today && isFetching;

  const retry = useCallback(() => {
    setRetryingDay(today);
    // cancelRefetch: false — a second tap joins the request in flight instead of restarting it.
    void refetch({ cancelRefetch: false }).finally(() => {
      setRetryingDay((day) => (day === today ? null : day));
    });
  }, [refetch, today]);

  // Failed and not (yet) recovered: an error, or a retry of one in flight.
  const failed = data === undefined && (isError || isRetrying);
  // Re-read the fallback once per failed attempt (an MMKV read), not on every render; a retry in
  // flight keeps both deps, so the fallback quote stays on screen.
  const fallback = useMemo(
    () => (failed && errorUpdatedAt > 0 ? readCachedQuote() : null),
    [failed, errorUpdatedAt],
  );

  let status: DailyQuoteStatus;
  let quote: Quote | null = null;
  if (data !== undefined) {
    status = 'success';
    quote = data;
  } else if (failed) {
    status = fallback !== null ? 'fallback' : 'error';
    quote = fallback !== null ? { q: fallback.q, a: fallback.a } : null;
  } else {
    status = 'loading';
  }

  return { quote, status, isRetrying, errorUpdatedAt, retry };
}
