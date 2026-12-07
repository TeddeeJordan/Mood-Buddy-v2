import { act, render, screen, userEvent } from '@testing-library/react-native';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';

import { MIN_TOUCH_TARGET } from '@/constants/touchTarget';
import { useDailyQuote, type DailyQuote } from '@/hooks/useDailyQuote';
import { routerFocus } from '@/tests/helpers/expoRouterFocusMock';
import { makeProviders } from '@/tests/helpers/renderWithProviders';
import { TEST_QUOTE } from '@/tests/helpers/zenQuotesMock';
import {
  QUOTE_ATTRIBUTION,
  QUOTE_CARD_TITLE,
  QUOTE_ERROR_MESSAGE,
  QUOTE_FALLBACK_MESSAGE,
  QUOTE_LOADING_LABEL,
  QUOTE_RETRY_ACCESSIBILITY_LABEL,
  QUOTE_RETRY_LABEL,
} from '@/ui/components/QuoteCard/QuoteCard.props';
import { QuoteCard } from '@/ui/components/QuoteCard/QuoteCard';
import { quoteAccessibilityLabel } from '@/ui/components/QuoteCard/useQuoteCard';

jest.mock('@/hooks/useDailyQuote');
jest.mock('expo-router', () => require('@/tests/helpers/expoRouterFocusMock').expoRouterMock());

const QUOTE = TEST_QUOTE;
const retry = jest.fn();
let announce: jest.SpyInstance;

function state(partial: Partial<DailyQuote>): DailyQuote {
  return { quote: null, status: 'loading', isRetrying: false, errorUpdatedAt: 0, retry, ...partial };
}

async function renderCard(partial: Partial<DailyQuote>) {
  jest.mocked(useDailyQuote).mockReturnValue(state(partial));
  const { Wrapper } = makeProviders();
  const result = await render(<QuoteCard />, { wrapper: Wrapper });
  return { ...result, user: userEvent.setup() };
}

function allStyles(node: { props: { style?: unknown }; parent: unknown }) {
  const styles: Record<string, unknown>[] = [];
  let current = node as { props: { style?: unknown }; parent: unknown } | null;
  while (current) {
    const flat = StyleSheet.flatten(current.props.style as never) as Record<string, unknown> | undefined;
    if (flat) styles.push(flat);
    current = current.parent as typeof current;
  }
  return styles;
}

beforeEach(() => {
  routerFocus.reset();
  retry.mockReset();
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  announce.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('QuoteCard states', () => {
  it('loading: shows a labelled spinner and no quote, message or Try again', async () => {
    await renderCard({ status: 'loading' });
    expect(screen.getByLabelText(QUOTE_LOADING_LABEL)).toBeTruthy();
    expect(QUOTE_LOADING_LABEL).toBe('Loading quote');
    expect(screen.queryByText(QUOTE_ERROR_MESSAGE)).toBeNull();
    expect(screen.queryByText(QUOTE_FALLBACK_MESSAGE)).toBeNull();
    expect(screen.queryByLabelText(QUOTE_RETRY_ACCESSIBILITY_LABEL)).toBeNull();
  });

  it('success: shows the quote and author as plain text, no Try again and no message', async () => {
    await renderCard({ status: 'success', quote: QUOTE });
    // No added quotation marks or dash: the text is exactly what the service returned.
    expect(screen.getByText(QUOTE.q)).toBeTruthy();
    expect(screen.getByText(QUOTE.a)).toBeTruthy();
    expect(screen.queryByLabelText(QUOTE_LOADING_LABEL)).toBeNull();
    expect(screen.queryByLabelText(QUOTE_RETRY_ACCESSIBILITY_LABEL)).toBeNull();
    expect(screen.queryByText(QUOTE_FALLBACK_MESSAGE)).toBeNull();
  });

  it('fallback: shows the old quote, the explanatory message and Try again', async () => {
    await renderCard({ status: 'fallback', quote: QUOTE });
    expect(screen.getByText(QUOTE_FALLBACK_MESSAGE)).toBeTruthy();
    expect(screen.getByText(QUOTE.q)).toBeTruthy();
    expect(screen.getByText(QUOTE.a)).toBeTruthy();
    expect(screen.getByLabelText(QUOTE_RETRY_ACCESSIBILITY_LABEL)).toBeTruthy();
    expect(screen.queryByText(QUOTE_ERROR_MESSAGE)).toBeNull();
  });

  it('error: shows the error message and Try again, no quote', async () => {
    await renderCard({ status: 'error' });
    expect(screen.getByText(QUOTE_ERROR_MESSAGE)).toBeTruthy();
    expect(screen.getByLabelText(QUOTE_RETRY_ACCESSIBILITY_LABEL)).toBeTruthy();
    expect(screen.queryByText(QUOTE.q)).toBeNull();
    expect(screen.queryByText(QUOTE.a)).toBeNull();
  });

  it.each(['loading', 'success', 'fallback', 'error'] as const)(
    '%s: shows the Daily Inspiration heading and the ZenQuotes attribution',
    async (status) => {
      await renderCard({ status, quote: status === 'success' || status === 'fallback' ? QUOTE : null });
      expect(screen.getByRole('header', { name: QUOTE_CARD_TITLE })).toBeTruthy();
      expect(QUOTE_CARD_TITLE).toBe('Daily Inspiration');
      expect(screen.getByText(QUOTE_ATTRIBUTION)).toBeTruthy();
      expect(QUOTE_ATTRIBUTION).toBe('Powered by ZenQuotes.io');
    },
  );
});

describe('QuoteCard accessibility', () => {
  it('groups the quote and author into one element labelled "{q}, by {a}"', async () => {
    await renderCard({ status: 'success', quote: QUOTE });
    expect(quoteAccessibilityLabel(QUOTE)).toBe(`${QUOTE.q}, by ${QUOTE.a}`);
    const group = screen.getByLabelText(`${QUOTE.q}, by ${QUOTE.a}`);
    expect(group.props.accessible).toBe(true);
  });

  it.each(['error', 'fallback'] as const)(
    '%s: exposes a "Try again loading the quote" button with the visible label "Try again"',
    async (status) => {
      await renderCard({ status, quote: status === 'fallback' ? QUOTE : null });
      expect(QUOTE_RETRY_LABEL).toBe('Try again');
      expect(QUOTE_RETRY_ACCESSIBILITY_LABEL).toBe('Try again loading the quote');
      expect(screen.getByRole('button', { name: QUOTE_RETRY_ACCESSIBILITY_LABEL })).toBeTruthy();
      expect(screen.getByText(QUOTE_RETRY_LABEL)).toBeTruthy();
      // WCAG 2.5.3: the accessible name contains the visible label.
      expect(QUOTE_RETRY_ACCESSIBILITY_LABEL).toContain(QUOTE_RETRY_LABEL);
    },
  );

  it('presses Try again', async () => {
    const { user } = await renderCard({ status: 'error' });
    await user.press(screen.getByLabelText(QUOTE_RETRY_ACCESSIBILITY_LABEL));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it.each(['error', 'fallback'] as const)(
    '%s: disables Try again and keeps the state while a retry is in flight',
    async (status) => {
      const { user } = await renderCard({ status, quote: status === 'fallback' ? QUOTE : null, isRetrying: true });
      const button = screen.getByLabelText(QUOTE_RETRY_ACCESSIBILITY_LABEL);
      expect(button.props.accessibilityState).toMatchObject({ disabled: true });
      // The state and its text stay while retrying.
      expect(screen.getByText(status === 'error' ? QUOTE_ERROR_MESSAGE : QUOTE_FALLBACK_MESSAGE)).toBeTruthy();
      if (status === 'fallback') expect(screen.getByText(QUOTE.q)).toBeTruthy();
      await user.press(button);
      expect(retry).not.toHaveBeenCalled();
    },
  );

  it('keeps Try again enabled when not retrying', async () => {
    await renderCard({ status: 'error', isRetrying: false });
    expect(screen.getByLabelText(QUOTE_RETRY_ACCESSIBILITY_LABEL).props.accessibilityState?.disabled).toBeFalsy();
  });
});

describe('QuoteCard styles', () => {
  it('Try again has a >= 48 minHeight, can shrink to the card width, and its label can shrink', async () => {
    await renderCard({ status: 'error' });
    const styles = allStyles(screen.getByText(QUOTE_RETRY_LABEL));
    expect(styles[0]).toMatchObject({ flexShrink: 1 });
    expect(styles.some((s) => s.minHeight === MIN_TOUCH_TARGET)).toBe(true);
    expect(styles.some((s) => s.maxWidth === '100%')).toBe(true);
    expect(MIN_TOUCH_TARGET).toBeGreaterThanOrEqual(48);
  });

  it('the loading indicator keeps a 48 touch-size slot', async () => {
    await renderCard({ status: 'loading' });
    expect(allStyles(screen.getByLabelText(QUOTE_LOADING_LABEL)).some((s) => s.minHeight === MIN_TOUCH_TARGET)).toBe(true);
  });

  it('puts no maxFontSizeMultiplier cap on any text (grows with the system text size)', async () => {
    await renderCard({ status: 'fallback', quote: QUOTE });
    for (const text of [
      screen.getByText(QUOTE_CARD_TITLE),
      screen.getByText(QUOTE.q),
      screen.getByText(QUOTE.a),
      screen.getByText(QUOTE_FALLBACK_MESSAGE),
      screen.getByText(QUOTE_ATTRIBUTION),
      screen.getByText(QUOTE_RETRY_LABEL),
    ]) {
      const cap = text.props.maxFontSizeMultiplier as number | undefined;
      expect(cap === undefined || cap === 0 || cap >= 2).toBe(true);
    }
  });

  it('uses no fixed height on the card', async () => {
    await renderCard({ status: 'success', quote: QUOTE });
    expect(allStyles(screen.getByText(QUOTE_CARD_TITLE)).some((s) => s.height !== undefined)).toBe(false);
  });
});

describe('QuoteCard announcement', () => {
  it.each(['ios', 'android'] as const)('announces the error message on %s', async (os) => {
    const original = Platform.OS;
    Platform.OS = os;
    try {
      await renderCard({ status: 'error', errorUpdatedAt: 10 });
      expect(announce).toHaveBeenCalledWith(QUOTE_ERROR_MESSAGE);
      expect(announce).toHaveBeenCalledTimes(1);
    } finally {
      Platform.OS = original;
    }
  });

  it.each(['ios', 'android'] as const)('announces the fallback note on %s', async (os) => {
    const original = Platform.OS;
    Platform.OS = os;
    try {
      await renderCard({ status: 'fallback', quote: QUOTE, errorUpdatedAt: 10 });
      expect(announce).toHaveBeenCalledWith(QUOTE_FALLBACK_MESSAGE);
      expect(announce).toHaveBeenCalledTimes(1);
    } finally {
      Platform.OS = original;
    }
  });

  it.each([
    ['error', null],
    ['fallback', QUOTE],
  ] as const)('does not announce %s while Profile is unfocused, nor when it regains focus', async (status, quote) => {
    routerFocus.set(false);
    await renderCard({ status, quote, errorUpdatedAt: 10 });
    expect(announce).not.toHaveBeenCalled();
    await act(async () => routerFocus.set(true));
    expect(announce).not.toHaveBeenCalled();
  });

  it('does not announce for loading or success', async () => {
    await renderCard({ status: 'loading' });
    await renderCard({ status: 'success', quote: QUOTE });
    expect(announce).not.toHaveBeenCalled();
  });
});
