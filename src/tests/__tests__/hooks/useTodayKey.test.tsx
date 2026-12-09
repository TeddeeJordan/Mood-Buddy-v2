import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { MIDNIGHT_TIMER_SLACK_MS, useTodayKey } from '@/hooks/useTodayKey';
import { routerFocus } from '@/tests/helpers/expoRouterFocusMock';

jest.mock('expo-router', () => require('@/tests/helpers/expoRouterFocusMock').expoRouterMock());

// Local-time constructors, so the expected keys are right in any TZ (yarn test:tz).
const EVENING = new Date(2026, 11, 8, 23, 59, 0);
const NEXT_MORNING = new Date(2026, 11, 9, 8, 0, 0);

let appStateHandlers: ((status: AppStateStatus) => void)[];
let removeSpies: jest.Mock[];

beforeEach(() => {
  jest.useFakeTimers({ now: EVENING });
  routerFocus.reset();
  appStateHandlers = [];
  removeSpies = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, handler: (s: AppStateStatus) => void) => {
    appStateHandlers.push(handler);
    const remove = jest.fn();
    removeSpies.push(remove);
    return { remove };
  }) as never);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useTodayKey', () => {
  it('returns the device-local date', async () => {
    const { result } = await renderHook(() => useTodayKey());
    expect(result.current).toBe('2026-12-08');
  });

  it('re-reads the date when the app returns to the foreground (not on background)', async () => {
    const { result } = await renderHook(() => useTodayKey());
    jest.setSystemTime(NEXT_MORNING);
    await act(async () => appStateHandlers.forEach((h) => h('background')));
    expect(result.current).toBe('2026-12-08');
    await act(async () => appStateHandlers.forEach((h) => h('active')));
    expect(result.current).toBe('2026-12-09');
  });

  it('re-reads the date when the screen regains focus', async () => {
    const { result } = await renderHook(() => useTodayKey());
    await act(async () => routerFocus.set(false));
    jest.setSystemTime(NEXT_MORNING);
    await act(async () => routerFocus.set(true));
    expect(result.current).toBe('2026-12-09');
  });

  it('without the opt-in, no midnight timer runs (useDailyQuote behaviour unchanged)', async () => {
    const { result } = await renderHook(() => useTodayKey());
    await act(async () => {
      jest.advanceTimersByTime(2 * 60_000);
    });
    expect(result.current).toBe('2026-12-08');
  });

  it('with refreshAtMidnight, rolls over at local midnight and re-arms for the next day', async () => {
    const { result } = await renderHook(() => useTodayKey({ refreshAtMidnight: true }));
    await act(async () => {
      jest.advanceTimersByTime(60_000 - 1);
    });
    expect(result.current).toBe('2026-12-08');
    await act(async () => {
      jest.advanceTimersByTime(MIDNIGHT_TIMER_SLACK_MS + 1);
    });
    expect(result.current).toBe('2026-12-09');
    await act(async () => {
      jest.advanceTimersByTime(24 * 60 * 60_000 + MIDNIGHT_TIMER_SLACK_MS);
    });
    expect(result.current).toBe('2026-12-10');
  });

  it('removes the AppState listener and the midnight timer on unmount', async () => {
    const setSpy = jest.spyOn(globalThis, 'setTimeout');
    const clearSpy = jest.spyOn(globalThis, 'clearTimeout');
    const { unmount } = await renderHook(() => useTodayKey({ refreshAtMidnight: true }));
    // 23:59:00 → midnight is 60 s, plus the slack.
    const index = setSpy.mock.calls.findIndex(([, delay]) => delay === 60_000 + MIDNIGHT_TIMER_SLACK_MS);
    expect(index).toBeGreaterThanOrEqual(0);
    const midnightTimer = setSpy.mock.results[index].value;
    await unmount();
    expect(clearSpy).toHaveBeenCalledWith(midnightTimer);
    expect(removeSpies.every((remove) => remove.mock.calls.length === 1)).toBe(true);
  });

  // US DST days: 2026-03-08 has 23 hours and 2026-11-01 has 25 in America/Los_Angeles (yarn test:tz).
  // The timer must fire at the real next local midnight, not 24 wall-clock hours after the start.
  it.each([
    ['spring forward (23-hour day)', new Date(2026, 2, 8, 0, 30, 0), '2026-03-08', '2026-03-09', 22.5],
    ['fall back (25-hour day)', new Date(2026, 10, 1, 0, 30, 0), '2026-11-01', '2026-11-02', 24.5],
  ])('on a DST day (%s), fires once just after the real local midnight', async (_name, start, day, nextDay, laHours) => {
    jest.setSystemTime(start);
    const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1).getTime();
    const untilMidnight = midnight - start.getTime();
    if (process.env.TZ === 'America/Los_Angeles') expect(untilMidnight).toBe(laHours * 60 * 60_000);
    const setSpy = jest.spyOn(globalThis, 'setTimeout');
    const { result } = await renderHook(() => useTodayKey({ refreshAtMidnight: true }));
    const midnightArms = () => setSpy.mock.calls.filter(([, delay]) => (delay ?? 0) >= 60_000).length;
    expect(midnightArms()).toBe(1);
    await act(async () => {
      jest.advanceTimersByTime(untilMidnight + MIDNIGHT_TIMER_SLACK_MS - 1);
    });
    expect(result.current).toBe(day);
    expect(midnightArms()).toBe(1);
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current).toBe(nextDay);
    // One fire, re-armed once for the following midnight.
    expect(midnightArms()).toBe(2);
  });
});
