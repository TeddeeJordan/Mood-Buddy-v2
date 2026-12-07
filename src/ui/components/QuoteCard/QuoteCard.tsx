import { View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';

import { useAppTheme } from '@/themes/useAppTheme';

import {
  makeStyles,
  QUOTE_ATTRIBUTION,
  QUOTE_CARD_TITLE,
  QUOTE_ERROR_MESSAGE,
  QUOTE_FALLBACK_MESSAGE,
  QUOTE_LOADING_LABEL,
  QUOTE_RETRY_ACCESSIBILITY_LABEL,
  QUOTE_RETRY_LABEL,
} from './QuoteCard.props';
import { quoteAccessibilityLabel, useQuoteCard } from './useQuoteCard';

/**
 * Profile's "Daily Inspiration" card (SPEC §1.7, D21): today's ZenQuotes quote, the last good one
 * when today's fetch fails, or an error with Try again when there is none. The quote is untrusted
 * third-party text: rendered only as plain Text (no added quotation marks or dash; the author on its
 * own line), never as a link or markup.
 */
export function QuoteCard() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { quote, status, isRetrying, retry } = useQuoteCard();

  const retryButton = (
    <Button
      mode="outlined"
      onPress={retry}
      loading={isRetrying}
      disabled={isRetrying}
      accessibilityLabel={QUOTE_RETRY_ACCESSIBILITY_LABEL}
      style={styles.button}
      contentStyle={styles.buttonContent}
      labelStyle={styles.buttonLabel}>
      {QUOTE_RETRY_LABEL}
    </Button>
  );

  return (
    <View style={styles.card}>
      <Text variant="titleMedium" accessibilityRole="header" style={styles.title}>
        {QUOTE_CARD_TITLE}
      </Text>
      {status === 'loading' ? (
        <ActivityIndicator accessibilityLabel={QUOTE_LOADING_LABEL} style={styles.loading} />
      ) : null}
      {status === 'fallback' ? (
        <Text variant="bodyMedium" style={styles.message}>
          {QUOTE_FALLBACK_MESSAGE}
        </Text>
      ) : null}
      {quote !== null ? (
        // One item for screen readers: the quote, then its author.
        <View style={styles.quoteGroup} accessible accessibilityLabel={quoteAccessibilityLabel(quote)}>
          <Text variant="bodyLarge" style={styles.quote}>
            {quote.q}
          </Text>
          <Text variant="bodyMedium" style={styles.author}>
            {quote.a}
          </Text>
        </View>
      ) : null}
      {status === 'error' ? (
        <Text variant="bodyMedium" style={styles.error}>
          {QUOTE_ERROR_MESSAGE}
        </Text>
      ) : null}
      {status === 'error' || status === 'fallback' ? retryButton : null}
      {/* Required by the ZenQuotes free tier; visible in every state. */}
      <Text variant="bodySmall" style={styles.attribution}>
        {QUOTE_ATTRIBUTION}
      </Text>
    </View>
  );
}
