import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { useDailyQuote, type DailyQuote } from '@/hooks/useDailyQuote';
import { routerFocus } from '@/tests/helpers/expoRouterFocusMock';
import { QUOTE_ERROR_MESSAGE, QUOTE_FALLBACK_MESSAGE } from '@/ui/components/QuoteCard/QuoteCard.props';
import { quoteAccessibilityLabel, useQuoteCard } from '@/ui/components/QuoteCard/useQuoteCard';

jest.mock('@/hooks/useDailyQuote');
jest.mock('expo-router', () => require('@/tests/helpers/expoRouterFocusMock').expoRouterMock());

const retry = jest.fn();
const QUOTE = { q: 'Q', a: 'A' };
let announce: jest.SpyInstance;
let current: DailyQuote;

function set(partial: Partial<DailyQuote>) {
  current = { quote: null, status: 'loading', isRetrying: false, errorUpdatedAt: 0, retry, ...partial };
}

beforeEach(() => {
  routerFocus.reset();
  set({});
  jest.mocked(useDailyQuote).mockImplementation(() => current);
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  announce.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('quoteAccessibilityLabel', () => {
  it('reads the quote, then "by" the author', () => {
    expect(quoteAccessibilityLabel(QUOTE)).toBe('Q, by A');
  });
});

describe('useQuoteCard', () => {
  it('passes the daily quote state through (without errorUpdatedAt)', async () => {
    set({ status: 'success', quote: QUOTE });
    const { result } = await renderHook(() => useQuoteCard());
    expect(result.current).toEqual({ quote: QUOTE, status: 'success', isRetrying: false, retry });
  });

  it('announces the error once when the status becomes error', async () => {
    set({ status: 'loading' });
    const { rerender } = await renderHook(() => useQuoteCard());
    expect(announce).not.toHaveBeenCalled();
    set({ status: 'error', errorUpdatedAt: 100 });
    await rerender({});
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(QUOTE_ERROR_MESSAGE);
  });

  it('does not re-announce on a re-render with the same failure', async () => {
    set({ status: 'error', errorUpdatedAt: 100 });
    const { rerender } = await renderHook(() => useQuoteCard());
    await rerender({});
    await rerender({});
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('announces again after a failed retry (new errorUpdatedAt)', async () => {
    set({ status: 'error', errorUpdatedAt: 100 });
    const { rerender } = await renderHook(() => useQuoteCard());
    set({ status: 'error', errorUpdatedAt: 200 });
    await rerender({});
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('announces the fallback note, and again after each failed retry (new errorUpdatedAt)', async () => {
    set({ status: 'fallback', quote: QUOTE, errorUpdatedAt: 100 });
    const { rerender } = await renderHook(() => useQuoteCard());
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenLastCalledWith(QUOTE_FALLBACK_MESSAGE);
    await rerender({});
    expect(announce).toHaveBeenCalledTimes(1);
    set({ status: 'fallback', quote: QUOTE, errorUpdatedAt: 200 });
    await rerender({});
    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith(QUOTE_FALLBACK_MESSAGE);
  });

  it.each([
    ['error', null],
    ['fallback', QUOTE],
  ] as const)('does not announce %s while the screen is unfocused, nor when focus returns', async (status, quote) => {
    routerFocus.set(false);
    set({ status, quote, errorUpdatedAt: 100 });
    const { rerender } = await renderHook(() => useQuoteCard());
    expect(announce).not.toHaveBeenCalled();
    await act(async () => routerFocus.set(true));
    await rerender({});
    expect(announce).not.toHaveBeenCalled();
  });

  it('announces a new failure once focused, without repeating it on blur and refocus', async () => {
    set({ status: 'error', errorUpdatedAt: 100 });
    const { rerender } = await renderHook(() => useQuoteCard());
    expect(announce).toHaveBeenCalledTimes(1);
    await act(async () => routerFocus.set(false));
    await act(async () => routerFocus.set(true));
    await rerender({});
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('does not announce on success', async () => {
    set({ status: 'success', quote: QUOTE });
    await renderHook(() => useQuoteCard());
    expect(announce).not.toHaveBeenCalled();
  });
});
