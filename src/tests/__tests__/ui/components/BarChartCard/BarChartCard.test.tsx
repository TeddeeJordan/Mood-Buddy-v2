import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { BAR_MAX_H, BAR_MIN_H, CHART_CAPTIONS, EMPTY_BAR_H } from '@/constants/dashboard';
import { MOOD_SCALE } from '@/constants/scales';
import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';
import { entryOn, key } from '@/tests/helpers/dashboardEntries';
import { makeProviders } from '@/tests/helpers/renderWithProviders';
import { expectWrappingText } from '@/tests/helpers/wrappingText';
import { BarChartCard } from '@/ui/components/BarChartCard/BarChartCard';
import { barColorStyle, barHeightStyle } from '@/ui/components/BarChartCard/BarChartCard.props';
import { buildBuckets, chartSummary, toDatedEntries } from '@/utils/dashboard';

const TODAY = key('2026-12-08');
const COLOR = '#123456';

async function renderChart(
  options: { range?: 'week' | 'year'; showEmoji?: boolean; compactLabels?: boolean; today?: string } = {},
) {
  const range = options.range ?? 'week';
  const today = options.today === undefined ? TODAY : key(options.today);
  const dated = toDatedEntries([entryOn('2026-12-08', { mood: 5, stress: 4 }), entryOn('2026-12-07', { mood: 1 })], today);
  const buckets = buildBuckets(dated, range, today, 'mood');
  const summary = chartSummary('mood', range, buckets);
  const { Wrapper } = makeProviders();
  await render(
    <BarChartCard
      title="Mood"
      caption={CHART_CAPTIONS.mood}
      summary={summary}
      buckets={buckets}
      scale={MOOD_SCALE}
      barColor={COLOR}
      showEmoji={options.showEmoji ?? true}
      compactLabels={options.compactLabels ?? false}
      testID="chart"
    />,
    { wrapper: Wrapper },
  );
  return { buckets, summary };
}

describe('BarChartCard', () => {
  it('shows a header title and the direction caption', async () => {
    await renderChart();
    expect(screen.getByRole('header', { name: 'Mood' })).toBeTruthy();
    expect(screen.getByText(CHART_CAPTIONS.mood, { includeHiddenElements: true })).toBeTruthy();
  });

  it('the plot is one accessible image labelled with the word-only summary', async () => {
    const { summary } = await renderChart();
    const plot = screen.getByRole('image');
    expect(plot.props.accessibilityLabel).toBe(summary);
    expect(plot.props.accessible).toBe(true);
    // Short labels and emoji are hidden from screen readers.
    expect(screen.queryByText('Tu')).toBeNull();
    expect(screen.getByText('Tu', { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws bars by value with the given colour, an outline stub for empty buckets, and the emoji above', async () => {
    await renderChart();
    const full = StyleSheet.flatten(screen.getByTestId('bar-fill-2026-12-08', { includeHiddenElements: true }).props.style);
    expect(full.height).toBe(BAR_MAX_H);
    expect(full.backgroundColor).toBe(COLOR);
    const low = StyleSheet.flatten(screen.getByTestId('bar-fill-2026-12-07', { includeHiddenElements: true }).props.style);
    expect(low.height).toBe(Math.round((1 / 5) * BAR_MAX_H));
    const empty = StyleSheet.flatten(screen.getByTestId('bar-empty-2026-12-06', { includeHiddenElements: true }).props.style);
    expect(empty.height).toBe(EMPTY_BAR_H);
    expect(screen.getByText('😄', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('😭', { includeHiddenElements: true })).toBeTruthy();
  });

  it('compact Year view: no emoji, only every third month label', async () => {
    await renderChart({ range: 'year', showEmoji: false, compactLabels: true });
    expect(screen.queryByText('😄', { includeHiddenElements: true })).toBeNull();
    for (const label of ['Jan', 'Apr', 'Jul', 'Oct']) {
      expect(screen.getByText(label, { includeHiddenElements: true })).toBeTruthy();
    }
    for (const label of ['Feb', 'Mar', 'Dec']) {
      expect(screen.queryByText(label, { includeHiddenElements: true })).toBeNull();
    }
  });

  /** The compact labels row as rendered: label text, flex (columns) and textAlign per cell. */
  function labelCells() {
    const row = screen.getByTestId('chart-labels', { includeHiddenElements: true });
    return row.children.map((cell) => {
      if (typeof cell === 'string') throw new Error('unexpected raw text in the labels row');
      const style = StyleSheet.flatten(cell.props.style) as { flex?: number; textAlign?: string };
      return { label: cell.props.children as string, flex: style.flex, align: style.textAlign };
    });
  }

  it.each([
    // [today, window, alignment]: the labelled month sits at offset 0, 1 or 2 of each group of three.
    ['2026-12-08', ['Jan', 'Apr', 'Jul', 'Oct'], 'left'],
    ['2026-11-10', ['Jan', 'Apr', 'Jul', 'Oct'], 'center'],
    ['2026-01-15', ['Apr', 'Jul', 'Oct', 'Jan'], 'right'],
  ] as const)(
    'compact Year labels row (today %s): four three-column cells, aligned towards their own column',
    async (today, labels, align) => {
      const { summary } = await renderChart({ range: 'year', showEmoji: false, compactLabels: true, today });
      expect(labelCells()).toEqual(labels.map((label) => ({ label, flex: 3, align })));
      // The cells line up with the 12 bar columns, and the summary still lists every month.
      expect(labelCells().reduce((sum, c) => sum + (c.flex ?? 0), 0)).toBe(12);
      expect(screen.getByRole('image').props.accessibilityLabel).toBe(summary);
      expect(summary.match(/(January|February|March|April|May|June|July|August|September|October|November|December)/g))
        .toHaveLength(12);
    },
  );

  it('compact labels are not capped and have no fixed size', async () => {
    await renderChart({ range: 'year', showEmoji: false, compactLabels: true });
    const jan = screen.getByText('Jan', { includeHiddenElements: true });
    expect(jan.props.maxFontSizeMultiplier).toBeUndefined();
    expect(jan.props.numberOfLines).toBeUndefined();
    const style = StyleSheet.flatten(jan.props.style) as { width?: unknown; height?: unknown };
    expect(style.width).toBeUndefined();
    expect(style.height).toBeUndefined();
  });

  it('title and caption wrap freely and carry the iOS pixel-rounding guard (AX4 clipped-caption regression)', async () => {
    await renderChart();
    expectWrappingText(screen.getByRole('header', { name: 'Mood' }));
    expectWrappingText(screen.getByText(CHART_CAPTIONS.mood, { includeHiddenElements: true }));
  });

  it('Week/Month day labels wrap freely and carry the iOS pixel-rounding guard (they wrap from AX4)', async () => {
    const { buckets } = await renderChart();
    // Seven distinct weekday labels; check one (they share one style).
    expect(buckets).toHaveLength(7);
    expectWrappingText(screen.getByText(buckets[0]?.label ?? '', { includeHiddenElements: true }));
  });

  it('compact Year labels carry the guard without changing their column span', async () => {
    await renderChart({ range: 'year', showEmoji: false, compactLabels: true });
    const jan = screen.getByText('Jan', { includeHiddenElements: true });
    const style = StyleSheet.flatten(jan.props.style) as { paddingBottom?: number; flex?: number };
    expect(style.paddingBottom).toBe(TEXT_ROUNDING_GUARD);
    expect(style.flex).toBe(3);
  });

  it('full Year view draws every month label', async () => {
    await renderChart({ range: 'year' });
    expect(screen.getByText('Dec', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Feb', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('BarChartCard style helpers', () => {
  it('cache one style object per rounded height and per colour', () => {
    expect(barHeightStyle(10.4)).toBe(barHeightStyle(10.2));
    expect(barHeightStyle(BAR_MIN_H)).toEqual({ height: BAR_MIN_H });
    expect(barColorStyle('#fff')).toBe(barColorStyle('#fff'));
  });
});
