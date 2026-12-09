import { StyleSheet } from 'react-native';

import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';
import { MIN_TOUCH_TARGET } from '@/constants/touchTarget';
import type { AppTheme } from '@/themes/paperTheme';

export const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    flex: { flex: 1 },
    scrollContent: { padding: 16, gap: 16 },
    loading: { alignSelf: 'center', minHeight: MIN_TOUCH_TARGET, marginTop: 24 },
    errorCard: {
      backgroundColor: theme.colors.surfaceVariant,
      borderRadius: theme.roundness * 3,
      padding: 16,
      gap: 12,
    },
    // Wrapping text: iOS pixel-rounding guard (TEXT_ROUNDING_GUARD, ADR 016).
    errorText: { color: theme.colors.error, paddingBottom: TEXT_ROUNDING_GUARD },
    // Paper's Button label is one line: never wider than the card; the label shrinks instead.
    button: { maxWidth: '100%', alignSelf: 'flex-start' },
    buttonContent: { minHeight: MIN_TOUCH_TARGET },
    buttonLabel: { flexShrink: 1 },
  });
