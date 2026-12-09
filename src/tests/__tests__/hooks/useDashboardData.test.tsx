import { act, renderHook, waitFor } from '@testing-library/react-native';

import { dashboardQueryWindow, useDashboardEntries, useStreakDates } from '@/hooks/useDashboardData';
import { useEntriesRepository } from '@/hooks/useRepositories';
import type { EntriesRepository } from '@/services/db/entriesRepository';
import { queryKeys } from '@/services/query/queryKeys';
import { entryOn, key } from '@/tests/helpers/dashboardEntries';
import { makeProviders } from '@/tests/helpers/renderWithProviders';
import type { LocalDateKey } from '@/types/dates';

jest.mock('@/hooks/useRepositories');

const TODAY = key('2026-12-08');
let repo: jest.Mocked<Pick<EntriesRepository, 'getEntriesInLocalRange' | 'getDistinctLocalDates'>>;
const clients: { clear: () => void }[] = [];

beforeEach(() => {
  repo = {
    getEntriesInLocalRange: jest.fn(async (_start: LocalDateKey, _end: LocalDateKey) => [entryOn('2026-12-08')]),
    getDistinctLocalDates: jest.fn(async (_since?: LocalDateKey) => [TODAY]),
  };
  jest.mocked(useEntriesRepository).mockReturnValue(repo as unknown as EntriesRepository);
});

afterEach(() => clients.splice(0).forEach((c) => c.clear()));

function providers() {
  const p = makeProviders();
  clients.push(p.queryClient);
  return p;
}

describe('dashboardQueryWindow', () => {
  it('is the Year window plus MAX_DAYS_AHEAD days after today', () => {
    expect(dashboardQueryWindow(TODAY)).toEqual({ start: '2026-01-01', end: '2026-12-10' });
    expect(dashboardQueryWindow(key('2026-12-31'))).toEqual({ start: '2026-01-01', end: '2027-01-02' });
  });
});

describe('useDashboardEntries / useStreakDates', () => {
  it('load the window and the distinct dates under the entries key family', async () => {
    const { Wrapper, queryClient } = providers();
    const { result } = await renderHook(() => ({ entries: useDashboardEntries(TODAY), dates: useStreakDates() }), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.entries.data).toHaveLength(1));
    await waitFor(() => expect(result.current.dates.data).toEqual([TODAY]));
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledWith('2026-01-01', '2026-12-10');
    expect(repo.getDistinctLocalDates).toHaveBeenCalledWith();
    expect(queryClient.getQueryData(queryKeys.entries.range(key('2026-01-01'), key('2026-12-10')))).toHaveLength(1);
    expect(queryClient.getQueryData(queryKeys.entries.localDates())).toEqual([TODAY]);
  });

  it('a check-in (entries.all invalidation) refetches both', async () => {
    const { Wrapper, queryClient } = providers();
    const { result } = await renderHook(() => ({ entries: useDashboardEntries(TODAY), dates: useStreakDates() }), {
      wrapper: Wrapper,
    });
    // Read `data` first: TanStack Query only re-renders for result properties that were read.
    await waitFor(() => expect(result.current.entries.data).toHaveLength(1));
    await waitFor(() => expect(result.current.dates.data).toEqual([TODAY]));
    repo.getEntriesInLocalRange.mockResolvedValue([entryOn('2026-12-08'), entryOn('2026-12-07')]);
    repo.getDistinctLocalDates.mockResolvedValue([TODAY, key('2026-12-07')]);
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.entries.all });
    });
    await waitFor(() => expect(result.current.entries.data).toHaveLength(2));
    expect(result.current.dates.data).toEqual([TODAY, '2026-12-07']);
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(2);
    expect(repo.getDistinctLocalDates).toHaveBeenCalledTimes(2);
  });

  it('a new day changes the key and keeps the previous data visible while it loads', async () => {
    const { Wrapper } = providers();
    const { result, rerender } = await renderHook(({ today }: { today: LocalDateKey }) => useDashboardEntries(today), {
      wrapper: Wrapper,
      initialProps: { today: TODAY },
    });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    let resolve: (rows: ReturnType<typeof entryOn>[]) => void = () => undefined;
    repo.getEntriesInLocalRange.mockImplementation(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    await rerender({ today: key('2026-12-09') });
    expect(repo.getEntriesInLocalRange).toHaveBeenLastCalledWith('2026-01-01', '2026-12-11');
    expect(result.current.data).toHaveLength(1);
    expect(result.current.isPlaceholderData).toBe(true);
    await act(async () => resolve([]));
    await waitFor(() => expect(result.current.data).toEqual([]));
  });

  it('do not refetch on remount while fresh (staleTime: Infinity)', async () => {
    const { Wrapper } = providers();
    const first = await renderHook(() => useStreakDates(), { wrapper: Wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    await first.unmount();
    const second = await renderHook(() => useStreakDates(), { wrapper: Wrapper });
    expect(second.result.current.data).toEqual([TODAY]);
    expect(repo.getDistinctLocalDates).toHaveBeenCalledTimes(1);
  });
});
