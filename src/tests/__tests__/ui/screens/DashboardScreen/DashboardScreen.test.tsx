import { act, cleanup, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, Dimensions } from 'react-native';

import {
  DASHBOARD_ERROR_MESSAGE,
  DASHBOARD_LOADING_LABEL,
  DASHBOARD_RETRY_ACCESSIBILITY_LABEL,
  STREAK_HINT,
  WORD_CLOUD_EMPTY_TEXT,
} from '@/constants/dashboard';
import { useEntriesRepository } from '@/hooks/useRepositories';
import type { EntriesRepository } from '@/services/db/entriesRepository';
import { queryKeys } from '@/services/query/queryKeys';
import { entryOn } from '@/tests/helpers/dashboardEntries';
import { routerFocus } from '@/tests/helpers/expoRouterFocusMock';
import { makeProviders } from '@/tests/helpers/renderWithProviders';
import { expectWrappingText } from '@/tests/helpers/wrappingText';
import type { LocalDateKey } from '@/types/dates';
import type { MoodEntryRow } from '@/types/db';
import { DashboardScreen } from '@/ui/screens/DashboardScreen/DashboardScreen';
import { addDaysToKey } from '@/utils/dates';

jest.mock('@/hooks/useRepositories');
jest.mock('expo-router', () => require('@/tests/helpers/expoRouterFocusMock').expoRouterMock());

type Repo = jest.Mocked<Pick<EntriesRepository, 'getEntriesInLocalRange' | 'getDistinctLocalDates'>>;
let repo: Repo;
let announce: jest.SpyInstance;
const clients: { clear: () => void }[] = [];

function setFontScale(fontScale: number) {
  const window = Dimensions.get('window');
  Dimensions.set({ window: { ...window, fontScale }, screen: { ...Dimensions.get('screen'), fontScale } });
}

// The clock is pinned (fake timers that still advance on their own, so queries settle): local noon,
// far from midnight, so a slow run can't change the day mid-test. Local-time constructors keep the
// keys right in any TZ (yarn test:tz).
const NOON = new Date(2026, 11, 8, 12, 0, 0);
const TODAY = '2026-12-08' as LocalDateKey;

function today(): LocalDateKey {
  return TODAY;
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function retryButton() {
  return screen.getByRole('button', { name: DASHBOARD_RETRY_ACCESSIBILITY_LABEL });
}

function setData(entries: MoodEntryRow[], dates: LocalDateKey[]) {
  repo.getEntriesInLocalRange.mockResolvedValue(entries);
  repo.getDistinctLocalDates.mockResolvedValue(dates);
}

async function renderDashboard() {
  const { Wrapper, queryClient } = makeProviders();
  clients.push(queryClient);
  queryClient.setDefaultOptions({ queries: { retry: false } });
  await render(<DashboardScreen />, { wrapper: Wrapper });
  return { queryClient, user: userEvent.setup() };
}

async function ready() {
  const ctx = await renderDashboard();
  await screen.findByTestId('streak');
  return ctx;
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOON, advanceTimers: true });
  routerFocus.reset();
  setFontScale(1);
  repo = {
    getEntriesInLocalRange: jest.fn(),
    getDistinctLocalDates: jest.fn(),
  };
  setData([], []);
  jest.mocked(useEntriesRepository).mockReturnValue(repo as unknown as EntriesRepository);
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  // spyOn can hand back an earlier test's spy with its calls: start from none.
  announce.mockClear();
});

afterEach(async () => {
  // Unmount before the query clients are cleared, so an old tree can't refetch into the next test.
  await cleanup();
  clients.splice(0).forEach((c) => c.clear());
  setFontScale(1);
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('DashboardScreen', () => {
  it('shows a labelled spinner while loading, then the cards in order', async () => {
    let resolve: (rows: MoodEntryRow[]) => void = () => undefined;
    repo.getEntriesInLocalRange.mockImplementation(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    await renderDashboard();
    expect(screen.getByLabelText(DASHBOARD_LOADING_LABEL)).toBeTruthy();
    expect(screen.queryByTestId('chart-mood')).toBeNull();
    await act(async () => resolve([]));
    await screen.findByTestId('streak');
    expect(screen.queryByLabelText(DASHBOARD_LOADING_LABEL)).toBeNull();
    const headers = screen.getAllByRole('header').map((h) => h.props.children);
    expect(headers).toEqual([
      'Dashboard',
      'Mood',
      'Stress',
      'Top Stressors',
      'Anxiety',
      'Top Anxiety Triggers',
      'Daily Streak',
    ]);
  });

  it('empty: stubs in every chart, "No check-ins" summaries, old empty texts and the streak hint', async () => {
    await ready();
    expect(screen.getAllByRole('image').map((i) => i.props.accessibilityLabel)).toEqual([
      'Mood, last 7 days. Taller bar = better mood. No check-ins in the last 7 days.',
      'Stress, last 7 days. Taller bar = more stress. No check-ins in the last 7 days.',
      'Anxiety, last 7 days. Taller bar = more anxiety. No check-ins in the last 7 days.',
    ]);
    expect(screen.getByText(WORD_CLOUD_EMPTY_TEXT.stress)).toBeTruthy();
    expect(screen.getByText(WORD_CLOUD_EMPTY_TEXT.anxiety)).toBeTruthy();
    expect(screen.getByLabelText(`0 days in a row. ${STREAK_HINT}`)).toBeTruthy();
    expect(screen.getAllByTestId(/^bar-empty-/, { includeHiddenElements: true })).toHaveLength(21);
  });

  it('loads one Year window (+2 days) and the distinct dates', async () => {
    await ready();
    const t = today();
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(1);
    const [, end] = repo.getEntriesInLocalRange.mock.calls[0];
    expect(end).toBe(addDaysToKey(t, 2));
    expect(repo.getDistinctLocalDates).toHaveBeenCalledTimes(1);
  });

  it('data: word-only chart summaries, word clouds from the range, and the streak', async () => {
    const t = today();
    setData(
      [
        entryOn(addDaysToKey(t, -1), { mood: 5, stress: 4, anxiety: 5 }, { stress: ['Work deadline'], anxiety: ['exam'] }),
        entryOn(t, { mood: 4, stress: 4, anxiety: 4 }, { stress: ['work'], anxiety: [null, 'exam'] }),
        // Older than a week: in Month, not in Week.
        entryOn(addDaysToKey(t, -10), { mood: 1 }, { stress: ['traffic'] }),
      ],
      [t, addDaysToKey(t, -1), addDaysToKey(t, -10)],
    );
    await ready();
    const mood = within(screen.getByTestId('chart-mood')).getByRole('image').props.accessibilityLabel as string;
    expect(mood).toMatch(/^Mood, last 7 days\. Taller bar = better mood\. /);
    expect(mood).toMatch(/: Happy\. \w+: Content\.$/);
    const stress = within(screen.getByTestId('chart-stress')).getByRole('image').props.accessibilityLabel as string;
    expect(stress).toContain('Stressed, high stress');
    expect(screen.getByLabelText('Top stressors in the last 7 days: work, 2 times; deadline, 1 time.')).toBeTruthy();
    expect(screen.getByLabelText('Top anxiety triggers in the last 7 days: exam, 2 times.')).toBeTruthy();
    expect(screen.queryByText('traffic', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByLabelText('2 days in a row')).toBeTruthy();
  });

  it('switching range recomputes from the same data without a new query; Week is selected first', async () => {
    const t = today();
    setData([entryOn(addDaysToKey(t, -10), { mood: 2 }, { stress: ['traffic'] })], [addDaysToKey(t, -10)]);
    const { user } = await ready();
    expect(screen.getByRole('tab', { name: 'Week, last 7 days' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    await user.press(screen.getByRole('tab', { name: 'Month, last 4 weeks' }));
    expect(screen.getByRole('tab', { name: 'Month, last 4 weeks' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    const mood = within(screen.getByTestId('chart-mood')).getByRole('image').props.accessibilityLabel as string;
    expect(mood).toMatch(/^Mood, last 4 weeks\. Taller bar = better mood\. Week 1, /);
    expect(mood).toContain(': Unhappy.');
    expect(screen.getByLabelText('Top stressors in the last 4 weeks: traffic, 1 time.')).toBeTruthy();

    await user.press(screen.getByRole('tab', { name: 'Year, last 12 months' }));
    const year = within(screen.getByTestId('chart-mood')).getByRole('image').props.accessibilityLabel as string;
    expect(year).toMatch(/^Mood, last 12 months\./);
    expect(year.split('. ').length).toBeGreaterThanOrEqual(13);
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(1);
  });

  it('Year at fontScale ≥ 1.5 hides the bar emoji and draws only every third month label', async () => {
    setFontScale(1.5);
    const t = today();
    setData([entryOn(t, { mood: 5 })], [t]);
    const { user } = await ready();
    // Week keeps the emoji at large text.
    expect(screen.getByText('😄', { includeHiddenElements: true })).toBeTruthy();
    await user.press(screen.getByRole('tab', { name: 'Year, last 12 months' }));
    expect(screen.queryByText('😄', { includeHiddenElements: true })).toBeNull();
    const moodChart = within(screen.getByTestId('chart-mood'));
    for (const label of ['Jan', 'Apr', 'Jul', 'Oct']) {
      expect(moodChart.getByText(label, { includeHiddenElements: true })).toBeTruthy();
    }
    expect(moodChart.queryByText('Feb', { includeHiddenElements: true })).toBeNull();
  });

  it('a check-in elsewhere (entries.all invalidation) refreshes the dashboard', async () => {
    const t = today();
    const { queryClient } = await ready();
    setData([entryOn(t, { mood: 5 })], [t]);
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.entries.all });
    });
    await waitFor(() => expect(screen.getByLabelText('1 day in a row')).toBeTruthy());
  });

  it('error: message and Try again, announced while focused; Try again recovers', async () => {
    repo.getDistinctLocalDates.mockRejectedValue(new Error('db'));
    const { user } = await renderDashboard();
    // Multi-line at large text: wraps freely and carries the iOS pixel-rounding guard.
    expectWrappingText(await screen.findByText(DASHBOARD_ERROR_MESSAGE));
    // Nothing partial: no charts even though the entries query succeeded.
    expect(screen.queryByTestId('chart-mood')).toBeNull();
    expect(announce).toHaveBeenCalledWith(DASHBOARD_ERROR_MESSAGE);
    repo.getDistinctLocalDates.mockResolvedValue([]);
    await user.press(screen.getByLabelText(DASHBOARD_RETRY_ACCESSIBILITY_LABEL));
    await screen.findByTestId('streak');
    expect(screen.queryByText(DASHBOARD_ERROR_MESSAGE)).toBeNull();
    // Only the failed query was refetched.
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(1);
  });

  it('does not announce the error while the Dashboard is not focused', async () => {
    routerFocus.set(false);
    repo.getEntriesInLocalRange.mockRejectedValue(new Error('db'));
    await renderDashboard();
    await screen.findByText(DASHBOARD_ERROR_MESSAGE);
    expect(announce).not.toHaveBeenCalled();
  });

  it('Try again stays visible, loading and disabled while the refetch runs; a failed retry announces again', async () => {
    repo.getDistinctLocalDates.mockRejectedValue(new Error('db'));
    const { user } = await renderDashboard();
    await screen.findByText(DASHBOARD_ERROR_MESSAGE);
    expect(announce).toHaveBeenCalledTimes(1);
    const pending = deferred<LocalDateKey[]>();
    repo.getDistinctLocalDates.mockReturnValue(pending.promise);
    await user.press(retryButton());
    // The card and the (focused) button stay mounted; the button shows loading and is disabled.
    expect(screen.getByText(DASHBOARD_ERROR_MESSAGE)).toBeTruthy();
    expect(screen.queryByLabelText(DASHBOARD_LOADING_LABEL)).toBeNull();
    expect(retryButton().props.accessibilityState).toMatchObject({ disabled: true });
    expect(within(retryButton()).getByRole('progressbar')).toBeTruthy();
    // A second tap while disabled starts nothing new.
    await user.press(retryButton());
    expect(repo.getDistinctLocalDates).toHaveBeenCalledTimes(2);
    await act(async () => pending.reject(new Error('db')));
    await waitFor(() => expect(retryButton().props.accessibilityState).toMatchObject({ disabled: false }));
    expect(within(retryButton()).queryByRole('progressbar')).toBeNull();
    expect(screen.getByText(DASHBOARD_ERROR_MESSAGE)).toBeTruthy();
    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith(DASHBOARD_ERROR_MESSAGE);
    // Only the failed query was refetched.
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(1);
  });

  it('entries failing, streak succeeding: Try again refetches only the entries', async () => {
    repo.getEntriesInLocalRange.mockRejectedValue(new Error('db'));
    const { user } = await renderDashboard();
    await screen.findByText(DASHBOARD_ERROR_MESSAGE);
    repo.getEntriesInLocalRange.mockResolvedValue([]);
    await user.press(retryButton());
    await screen.findByTestId('streak');
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(2);
    expect(repo.getDistinctLocalDates).toHaveBeenCalledTimes(1);
  });

  it('a failed refetch after data has loaded shows the error card; Try again shows the loading button', async () => {
    const t = today();
    setData([entryOn(t, { mood: 5 })], [t]);
    const { queryClient, user } = await ready();
    repo.getEntriesInLocalRange.mockRejectedValue(new Error('db'));
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.entries.all });
    });
    await screen.findByText(DASHBOARD_ERROR_MESSAGE);
    expect(screen.queryByTestId('chart-mood')).toBeNull();
    const pending = deferred<MoodEntryRow[]>();
    repo.getEntriesInLocalRange.mockReturnValue(pending.promise);
    await user.press(retryButton());
    expect(retryButton().props.accessibilityState).toMatchObject({ disabled: true });
    expect(within(retryButton()).getByRole('progressbar')).toBeTruthy();
    await act(async () => pending.resolve([entryOn(t, { mood: 5 })]));
    await screen.findByTestId('streak');
    expect(screen.queryByText(DASHBOARD_ERROR_MESSAGE)).toBeNull();
  });

  it('entries dated 1 to 2 days ahead count as today in the Week bars and the streak (D46)', async () => {
    // Written in UTC+14, so their local dates are 9 and 10 Dec while today is 8 Dec.
    setData(
      [entryOn('2026-12-09', { mood: 5 }, {}, 840), entryOn('2026-12-10', { mood: 5 }, {}, 840)],
      ['2026-12-09' as LocalDateKey, '2026-12-10' as LocalDateKey],
    );
    await ready();
    const mood = within(screen.getByTestId('chart-mood'));
    expect(mood.getByTestId('bar-fill-2026-12-08', { includeHiddenElements: true })).toBeTruthy();
    expect(mood.queryByTestId('bar-fill-2026-12-09', { includeHiddenElements: true })).toBeNull();
    expect(mood.queryByTestId('bar-fill-2026-12-10', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByLabelText('1 day in a row')).toBeTruthy();
  });

  it('both queries failing: one Try again refetches both and recovers', async () => {
    repo.getEntriesInLocalRange.mockRejectedValue(new Error('db'));
    repo.getDistinctLocalDates.mockRejectedValue(new Error('db'));
    const { user } = await renderDashboard();
    await screen.findByText(DASHBOARD_ERROR_MESSAGE);
    repo.getEntriesInLocalRange.mockResolvedValue([]);
    repo.getDistinctLocalDates.mockResolvedValue([]);
    await user.press(retryButton());
    await screen.findByTestId('streak');
    expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(2);
    expect(repo.getDistinctLocalDates).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(DASHBOARD_ERROR_MESSAGE)).toBeNull();
  });

  it('rolls over at local midnight while mounted: Week shifts a day, a new window loads, old data stays', async () => {
    jest.setSystemTime(new Date(2026, 11, 8, 23, 59, 0));
    setData([entryOn(TODAY, { mood: 5 })], [TODAY]);
    await ready();
    const mood = () => within(screen.getByTestId('chart-mood'));
    expect(mood().getByTestId('bar-fill-2026-12-08', { includeHiddenElements: true })).toBeTruthy();
    expect(mood().getByTestId('bar-empty-2026-12-02', { includeHiddenElements: true })).toBeTruthy();
    expect(mood().queryByTestId('bar-empty-2026-12-09', { includeHiddenElements: true })).toBeNull();
    const pending = deferred<MoodEntryRow[]>();
    repo.getEntriesInLocalRange.mockReturnValue(pending.promise);
    await act(async () => {
      jest.advanceTimersByTime(2 * 60_000);
    });
    await waitFor(() => expect(repo.getEntriesInLocalRange).toHaveBeenCalledTimes(2));
    const [, end] = repo.getEntriesInLocalRange.mock.calls[1];
    expect(end).toBe('2026-12-11');
    // While the new key loads, the previous data stays on screen with the shifted Week.
    expect(screen.queryByLabelText(DASHBOARD_LOADING_LABEL)).toBeNull();
    expect(mood().getByTestId('bar-empty-2026-12-09', { includeHiddenElements: true })).toBeTruthy();
    expect(mood().getByTestId('bar-fill-2026-12-08', { includeHiddenElements: true })).toBeTruthy();
    expect(mood().queryByTestId('bar-empty-2026-12-02', { includeHiddenElements: true })).toBeNull();
    await act(async () => pending.resolve([]));
    await waitFor(() =>
      expect(mood().getByTestId('bar-empty-2026-12-08', { includeHiddenElements: true })).toBeTruthy(),
    );
  });
});
