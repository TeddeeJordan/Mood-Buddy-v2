import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useDailyQuote } from '@/hooks/useDailyQuote';
import type { Quote } from '@/services/zenquotes/zenQuotesService';

import { QUOTE_ERROR_MESSAGE, QUOTE_FALLBACK_MESSAGE } from './QuoteCard.props';

/** One spoken label for the quote and its author, read as a single item. */
export function quoteAccessibilityLabel(quote: Quote): string {
  return `${quote.q}, by ${quote.a}`;
}

/**
 * Card state from useDailyQuote, plus the screen-reader announcement: the error message and the
 * fallback note appear without focus moving, so they are announced on both platforms (CLAUDE.md →
 * Screen-reader announcements), again after every failed Try again. Only while the screen is
 * focused: JS Tabs keep Profile mounted in the background, where an announcement would interrupt
 * whatever screen the user is on.
 */
export function useQuoteCard() {
  const { quote, status, isRetrying, errorUpdatedAt, retry } = useDailyQuote();
  const isFocused = useIsFocused();

  // An effect event reads the latest focus without being a dependency, so regaining focus alone
  // doesn't repeat an announcement.
  const announce = useEffectEvent((message: string) => {
    if (isFocused) AccessibilityInfo.announceForAccessibility(message);
  });

  useEffect(() => {
    if (status === 'error') announce(QUOTE_ERROR_MESSAGE);
    else if (status === 'fallback') announce(QUOTE_FALLBACK_MESSAGE);
  }, [status, errorUpdatedAt]);

  return { quote, status, isRetrying, retry };
}
