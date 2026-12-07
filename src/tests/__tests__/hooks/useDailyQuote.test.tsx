import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { loadDailyQuote, QUOTE_GC_TIME_MS, useDailyQuote } from '@/hooks/useDailyQuote';
import { HttpError } from '@/services/http/httpClient';
import { queryKeys } from '@/services/query/queryKeys';
import { storage } from '@/services/storage/mmkv';
import { readQuoteCache, writeQuoteCache } from '@/services/storage/settingsStorage';
import { fetchRandomQuote } from '@/services/zenquotes/zenQuotesService';
import { routerFocus } from '@/tests/helpers/expoRouterFocusMock';
import { makeProviders as makeBaseProviders } from '@/tests/helpers/renderWithProviders';
import { resetFetchRandomQuote } from '@/tests/helpers/zenQuotesMock';
import type { LocalDateKey } from '@/types/dates';
import { localDateKeyFromDate } from '@/utils/dates';

jest.mock('expo-router', () => require('@/tests/helpers/expoRouterFocusMock').expoRouterMock());
jest.mock('@/services/zenquotes/zenQuotesService', () => require('@/tests/helpers/zenQuotesMock').zenQuotesServiceMock());

const fetchMock = jest.mocked(fetchRandomQuote);
const key = (value: string) => value as LocalDateKey;

// Local-time constructors, so the expected keys are right in any TZ (yarn test:tz).
const DAY_1 = new Date(2026, 0, 10, 12, 0, 0);
const DAY_2 = new Date(2026, 0, 11, 12, 0, 0);
const KEY_1 = key('2026-01-10');
const KEY_2 = key('2026-01-11');

const FRESH = { q: 'Fresh quote', a: 'Fresh Author' };
const OLD = { q: 'Old quote', a: 'Old Author' };

/**
 * Replaces the global Date with one frozen at `now` (settable). Jest's fake timers are avoided on
 * purpose: RNTL's waitFor then waits on fake timers and TanStack Query's scheduling stalls.
 */
const RealDate = Date;
let frozenNow = DAY_1.getTime();
class FrozenDate extends RealDate {
  constructor(...args: unknown[]) {
    if (args.length === 0) super(frozenNow);
    else super(...(args as [number]));
  }
  static now() {
    return frozenNow;
  }
}
function freezeAt(date: Date) {
  frozenNow = date.getTime();
  globalThis.Date = FrozenDate as DateConstructor;
}
function setNow(date: Date) {
  frozenNow = date.getTime();
}

// The quote query's 24 h gcTime timer would keep the Jest worker alive: clear every client after a test.
const clients: ReturnType<typeof makeBaseProviders>['queryClient'][] = [];
function makeProviders() {
  const providers = makeBaseProviders();
  clients.push(providers.queryClient);
  return providers;
}

let appStateHandlers: ((status: AppStateStatus) => void)[];
let removeSpies: jest.Mock[];

beforeEach(() => {
  storage.clearAll();
  routerFocus.reset();
  resetFetchRandomQuote(fetchMock, FRESH);
  appStateHandlers = [];
  removeSpies = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, handler: (s: AppStateStatus) => void) => {
    appStateHandlers.push(handler);
    const remove = jest.fn();
    removeSpies.push(remove);
    return { remove };
  }) as never);
  freezeAt(DAY_1);
});

afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  globalThis.Date = RealDate;
  jest.restoreAllMocks();
});

describe('loadDailyQuote', () => {
  it('returns the cached quote without fetching when the cache is from today', async () => {
    writeQuoteCache({ ...OLD, localDate: KEY_1 });
    await expect(loadDailyQuote(KEY_1)).resolves.toEqual(OLD);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not leak the cache date into the returned quote', async () => {
    writeQuoteCache({ ...OLD, localDate: KEY_1 });
    expect(Object.keys(await loadDailyQuote(KEY_1)).sort()).toEqual(['a', 'q']);
  });

  it('fetches and writes the cache when the cache is from an earlier day', async () => {
    writeQuoteCache({ ...OLD, localDate: key('2026-01-09') });
    const signal = new AbortController().signal;
    await expect(loadDailyQuote(KEY_1, signal)).resolves.toEqual(FRESH);
    expect(fetchMock).toHaveBeenCalledWith(signal);
    expect(readQuoteCache()).toEqual({ ...FRESH, localDate: KEY_1 });
  });

  it('fetches and writes the cache when there is none', async () => {
    await loadDailyQuote(KEY_1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readQuoteCache()).toEqual({ ...FRESH, localDate: KEY_1 });
  });

  it('leaves the cache unchanged when the fetch fails', async () => {
    const cached = { ...OLD, localDate: key('2026-01-09') };
    writeQuoteCache(cached);
    fetchMock.mockRejectedValue(new HttpError(undefined, 'ERR_NETWORK'));
    await expect(loadDailyQuote(KEY_1)).rejects.toBeInstanceOf(HttpError);
    expect(readQuoteCache()).toEqual(cached);
  });

  it('does not overwrite a cache that already holds a later day (fetch finishing after midnight)', async () => {
    const later = { ...OLD, localDate: KEY_2 };
    writeQuoteCache(later);
    await expect(loadDailyQuote(KEY_1)).resolves.toEqual(FRESH);
    expect(readQuoteCache()).toEqual(later);
  });

  it.each(['zenquotes.io', 'ZenQuotes.io'])('ignores a cached rate-limit pseudo-quote by "%s" (even if dated today)', async (a) => {
    writeQuoteCache({ q: 'Too many requests', a, localDate: KEY_1 });
    await expect(loadDailyQuote(KEY_1)).resolves.toEqual(FRESH);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readQuoteCache()).toEqual({ ...FRESH, localDate: KEY_1 });
  });

  it.each([
    ['corrupt JSON', '{not json'],
    ['a wrong shape', JSON.stringify({ q: 1, a: 'x', localDate: '2026-01-10' })],
    ['a blank quote', JSON.stringify({ q: '   ', a: 'x', localDate: '2026-01-10' })],
  ])('counts %s in the cache as missing (even if dated today)', async (_name, raw) => {
    storage.set('quote_cache', raw);
    await expect(loadDailyQuote(KEY_1)).resolves.toEqual(FRESH);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readQuoteCache()).toEqual({ ...FRESH, localDate: KEY_1 });
  });
});

describe('useDailyQuote', () => {
  it('starts loading, then succeeds with the fetched quote', async () => {
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    expect(result.current).toMatchObject({ status: 'loading', quote: null, isRetrying: false, errorUpdatedAt: 0 });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.quote).toEqual(FRESH);
    expect(result.current.isRetrying).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses the cache for today without fetching', async () => {
    writeQuoteCache({ ...OLD, localDate: KEY_1 });
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.quote).toEqual(OLD);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stores the quote under queryKeys.quote(today) with a day-long gcTime', async () => {
    const { Wrapper, queryClient } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));
    const query = queryClient.getQueryCache().find({ queryKey: queryKeys.quote(KEY_1) });
    expect(query?.state.data).toEqual(FRESH);
    expect(query?.gcTime).toBe(QUOTE_GC_TIME_MS);
  });

  it('falls back to the last cached quote when today fails', async () => {
    writeQuoteCache({ ...OLD, localDate: key('2026-01-09') });
    fetchMock.mockRejectedValue(new HttpError(undefined, 'ERR_NETWORK'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('fallback'));
    expect(result.current.quote).toEqual(OLD);
    expect(result.current.errorUpdatedAt).toBeGreaterThan(0);
    expect(result.current.isRetrying).toBe(false);
  });

  it('is an error with no quote when today fails and there is no cache', async () => {
    fetchMock.mockRejectedValue(new HttpError(500, 'ERR_BAD_RESPONSE'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.quote).toBeNull();
  });

  it('does not use a corrupt cache as a fallback', async () => {
    storage.set('quote_cache', '{nope');
    fetchMock.mockRejectedValue(new HttpError(undefined, 'ECONNABORTED'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.quote).toBeNull();
  });

  it('does not retry automatically: one call per failure', async () => {
    fetchMock.mockRejectedValue(new HttpError(undefined, 'ERR_NETWORK'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));
    // Give any (wrongly) scheduled retry a chance to run.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retry refetches and recovers to success', async () => {
    fetchMock.mockRejectedValueOnce(new HttpError(undefined, 'ERR_NETWORK'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));

    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.isRetrying).toBe(false);
    expect(result.current.quote).toEqual(FRESH);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // A refetch of a query without data resets it to pending/error null (TanStack Query v5); the hook
  // tracks the retry itself so the card keeps its state and shows the button as loading.
  it('keeps status error and sets isRetrying while a retry from the error state is in flight', async () => {
    fetchMock.mockRejectedValueOnce(new HttpError(undefined, 'ERR_NETWORK'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));

    let release!: () => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(FRESH))));
    await act(async () => result.current.retry());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    try {
      expect(result.current.isRetrying).toBe(true);
      expect(result.current.status).toBe('error');
    } finally {
      await act(async () => release());
    }
  });

  it('keeps the fallback quote and sets isRetrying while a retry from fallback is in flight', async () => {
    writeQuoteCache({ ...OLD, localDate: key('2026-01-09') });
    fetchMock.mockRejectedValueOnce(new HttpError(undefined, 'ERR_NETWORK'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('fallback'));

    let release!: () => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(FRESH))));
    await act(async () => result.current.retry());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    try {
      expect(result.current.isRetrying).toBe(true);
      expect(result.current.status).toBe('fallback');
      expect(result.current.quote).toEqual(OLD);
    } finally {
      await act(async () => release());
    }
  });

  it.each(['zenquotes.io', 'ZenQuotes.IO'])(
    'does not use a cached rate-limit pseudo-quote by "%s" as the fallback when the fetch fails',
    async (a) => {
      writeQuoteCache({ q: 'Too many requests', a, localDate: key('2026-01-09') });
      fetchMock.mockRejectedValue(new HttpError(429, 'ERR_BAD_REQUEST'));
      const { Wrapper } = makeProviders();
      const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
      await waitFor(() => expect(result.current.status).toBe('error'));
      expect(result.current.quote).toBeNull();
    },
  );

  it('does not leave isRetrying stuck on the new day when a retry settles after the day rolls over', async () => {
    fetchMock.mockRejectedValueOnce(new HttpError(undefined, 'ERR_NETWORK'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));

    // Day 1 retry stays in flight.
    let releaseDay1!: () => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (releaseDay1 = () => resolve(FRESH))));
    await act(async () => result.current.retry());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(result.current.isRetrying).toBe(true);

    // The day rolls over (foreground) while that retry is still pending; day 2 is a first load.
    let failDay2!: () => void;
    fetchMock.mockImplementationOnce(
      () => new Promise((_resolve, reject) => (failDay2 = () => reject(new HttpError(undefined, 'ERR_NETWORK')))),
    );
    setNow(DAY_2);
    await act(async () => appStateHandlers.forEach((h) => h('active')));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(result.current.isRetrying).toBe(false);
    expect(result.current.status).toBe('loading');

    // The day 1 retry settles late: the new day's query must not look like a retry.
    await act(async () => releaseDay1());
    expect(result.current.isRetrying).toBe(false);
    expect(result.current.status).toBe('loading');

    // Day 2 fails: a plain failure, not a retry (the late day 1 retry cached FRESH, so it is the fallback).
    await act(async () => failDay2());
    await waitFor(() => expect(result.current.status).toBe('fallback'));
    expect(result.current.quote).toEqual(FRESH);
    expect(result.current.isRetrying).toBe(false);
  });

  it('changes errorUpdatedAt on every failed attempt', async () => {
    fetchMock.mockRejectedValue(new HttpError(undefined, 'ERR_NETWORK'));
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('error'));
    const first = result.current.errorUpdatedAt;

    setNow(new RealDate(DAY_1.getTime() + 5000));
    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.errorUpdatedAt).toBeGreaterThan(first));
    expect(result.current.status).toBe('error');
  });

  it('rolls over to the new day when the app returns to the foreground', async () => {
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const next = { q: 'Tomorrow', a: 'Someone' };
    fetchMock.mockResolvedValue(next);
    setNow(DAY_2);
    await act(async () => appStateHandlers.forEach((h) => h('active')));

    await waitFor(() => expect(result.current.quote).toEqual(next));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(readQuoteCache()).toEqual({ ...next, localDate: KEY_2 });
  });

  it('ignores AppState changes other than active', async () => {
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));
    setNow(DAY_2);
    await act(async () => appStateHandlers.forEach((h) => h('background')));
    await act(async () => appStateHandlers.forEach((h) => h('inactive')));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.quote).toEqual(FRESH);
  });

  it('rolls over to the new day when the screen regains focus', async () => {
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));

    const next = { q: 'Tomorrow', a: 'Someone' };
    fetchMock.mockResolvedValue(next);
    setNow(DAY_2);
    await act(async () => routerFocus.set(false));
    await act(async () => routerFocus.set(true));

    await waitFor(() => expect(result.current.quote).toEqual(next));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not refetch on focus or foreground within the same day', async () => {
    const { Wrapper } = makeProviders();
    const { result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));
    await act(async () => routerFocus.set(false));
    await act(async () => routerFocus.set(true));
    await act(async () => appStateHandlers.forEach((h) => h('active')));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses the device-local date key (localDateKeyFromDate)', () => {
    expect(localDateKeyFromDate()).toBe(KEY_1);
    setNow(DAY_2);
    expect(localDateKeyFromDate()).toBe(KEY_2);
  });

  it('removes the AppState listener on unmount', async () => {
    const { Wrapper } = makeProviders();
    const { unmount, result } = await renderHook(() => useDailyQuote(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(appStateHandlers.length).toBeGreaterThan(0);
    await unmount();
    // The last subscription is the live one; it must have been removed exactly once.
    expect(removeSpies[removeSpies.length - 1]).toHaveBeenCalledTimes(1);
  });
});
