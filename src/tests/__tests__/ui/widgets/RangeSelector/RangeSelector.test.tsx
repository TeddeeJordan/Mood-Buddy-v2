import { render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { RANGE_SELECTOR_LABEL } from '@/constants/dashboard';
import { MIN_TOUCH_TARGET } from '@/constants/touchTarget';
import { makeProviders } from '@/tests/helpers/renderWithProviders';
import { expectWrappingText } from '@/tests/helpers/wrappingText';
import { buildPaperTheme } from '@/themes/paperTheme';
import { rangeAccessibilityLabel, RangeSelector } from '@/ui/widgets/RangeSelector/RangeSelector';

async function renderSelector(value: 'week' | 'month' | 'year' = 'week') {
  const onChange = jest.fn();
  const { Wrapper } = makeProviders();
  await render(<RangeSelector value={value} onChange={onChange} />, { wrapper: Wrapper });
  return { onChange, user: userEvent.setup() };
}

describe('RangeSelector', () => {
  it('is a labelled tablist of three tabs with full spoken names', async () => {
    await renderSelector();
    expect(screen.getByLabelText(RANGE_SELECTOR_LABEL).props.accessibilityRole).toBe('tablist');
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual([
      'Week, last 7 days',
      'Month, last 4 weeks',
      'Year, last 12 months',
    ]);
    expect(rangeAccessibilityLabel('month')).toBe('Month, last 4 weeks');
  });

  it('exposes the selected state and marks it with a check icon (not colour only)', async () => {
    await renderSelector('month');
    expect(screen.getByRole('tab', { name: 'Month, last 4 weeks' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByRole('tab', { name: 'Week, last 7 days' }).props.accessibilityState).toMatchObject({
      selected: false,
    });
    expect(screen.getByTestId('range-month-check')).toBeTruthy();
    expect(screen.queryByTestId('range-week-check')).toBeNull();
    const selectedStyle = StyleSheet.flatten(screen.getByTestId('range-month').props.style);
    expect(selectedStyle.borderColor).toBe(buildPaperTheme('lavender').colors.primaryUi);
    expect(selectedStyle.borderWidth).toBe(2);
  });

  it('reports the pressed range', async () => {
    const { onChange, user } = await renderSelector('week');
    await user.press(screen.getByRole('tab', { name: 'Year, last 12 months' }));
    expect(onChange).toHaveBeenCalledWith('year');
  });

  it('keeps a 48dp minimum target that can grow (minHeight, no fixed height)', async () => {
    await renderSelector();
    for (const tab of screen.getAllByRole('tab')) {
      const style = StyleSheet.flatten(tab.props.style);
      expect(style.minHeight).toBe(MIN_TOUCH_TARGET);
      expect(style.height).toBeUndefined();
    }
  });

  it('labels wrap freely and carry the iOS pixel-rounding guard', async () => {
    await renderSelector('month');
    // Selected and unselected label styles both keep the guard.
    for (const label of ['Week', 'Month', 'Year']) {
      expectWrappingText(screen.getByText(label));
    }
  });
});
