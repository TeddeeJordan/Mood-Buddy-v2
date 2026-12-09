import { render, screen } from '@testing-library/react-native';

import { STREAK_HINT, STREAK_TITLE } from '@/constants/dashboard';
import { makeProviders } from '@/tests/helpers/renderWithProviders';
import { expectWrappingText } from '@/tests/helpers/wrappingText';
import { StreakCard } from '@/ui/components/StreakCard/StreakCard';

async function renderStreak(streak: number) {
  const { Wrapper } = makeProviders();
  await render(<StreakCard streak={streak} />, { wrapper: Wrapper });
}

describe('StreakCard', () => {
  it('"1 day in a row", no hint', async () => {
    await renderStreak(1);
    expect(screen.getByRole('header', { name: STREAK_TITLE })).toBeTruthy();
    expect(screen.getByText('1 day in a row', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(STREAK_HINT, { includeHiddenElements: true })).toBeNull();
    expect(screen.getByLabelText('1 day in a row')).toBeTruthy();
  });

  it('"n days in a row" with the count and the flame', async () => {
    await renderStreak(5);
    expect(screen.getByText('5', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('🔥', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByLabelText('5 days in a row')).toBeTruthy();
  });

  it('title, label and hint wrap freely and carry the iOS pixel-rounding guard', async () => {
    await renderStreak(0);
    expectWrappingText(screen.getByRole('header', { name: STREAK_TITLE }));
    expectWrappingText(screen.getByText('0 days in a row', { includeHiddenElements: true }));
    expectWrappingText(screen.getByText(STREAK_HINT, { includeHiddenElements: true }));
  });

  it('adds the hint at 0, also in the spoken label', async () => {
    await renderStreak(0);
    expect(screen.getByText(STREAK_HINT, { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByLabelText(`0 days in a row. ${STREAK_HINT}`)).toBeTruthy();
  });
});
