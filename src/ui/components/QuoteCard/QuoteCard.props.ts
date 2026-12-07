import { StyleSheet } from 'react-native';

import { MIN_TOUCH_TARGET } from '@/constants/touchTarget';
import type { AppTheme } from '@/themes/paperTheme';

export const QUOTE_CARD_TITLE = 'Daily Inspiration';
export const QUOTE_ATTRIBUTION = 'Powered by ZenQuotes.io';
export const QUOTE_LOADING_LABEL = 'Loading quote';
export const QUOTE_ERROR_MESSAGE = "Couldn't load today's quote. Check your connection and try again.";
export const QUOTE_FALLBACK_MESSAGE = "Couldn't load today's quote, so here's the last one.";
/** Same wording as Profile's own "Try again" button. */
export const QUOTE_RETRY_LABEL = 'Try again';
/**
 * Starts with the visible label (WCAG 2.5.3: the accessible name contains the visible text) and
 * tells it apart from Profile's "Try again" for loading the profile.
 */
export const QUOTE_RETRY_ACCESSIBILITY_LABEL = 'Try again loading the quote';

/**
 * Text sizes grow freely (no caps, WCAG 1.4.4): no fixed heights, only minHeight, and every text
 * wraps. All text is Paper `Text`, so the live text-size relayout pass covers it (ADR 013).
 */
export const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    // `surfaceVariant`: on* text tokens on it are asserted ≥ 4.5:1 in contrast.test.ts.
    card: {
      backgroundColor: theme.colors.surfaceVariant,
      borderRadius: theme.roundness * 3,
      padding: 16,
      gap: 8,
    },
    title: { color: theme.colors.onSurfaceVariant },
    quoteGroup: { gap: 4 },
    quote: { color: theme.colors.onSurface },
    author: { color: theme.colors.onSurfaceVariant },
    attribution: { color: theme.colors.onSurfaceVariant },
    message: { color: theme.colors.onSurfaceVariant },
    error: { color: theme.colors.error },
    loading: { alignSelf: 'flex-start', minHeight: MIN_TOUCH_TARGET },
    // Paper's Button label is one line: never let the button grow wider than the card, and let the
    // label shrink (and wrap) instead. minHeight keeps the 48dp target and grows with the text.
    button: { maxWidth: '100%', alignSelf: 'flex-start' },
    buttonContent: { minHeight: MIN_TOUCH_TARGET },
    buttonLabel: { flexShrink: 1 },
  });
