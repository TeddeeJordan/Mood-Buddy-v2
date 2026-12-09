import { StyleSheet } from 'react-native';

import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';
import type { AppTheme } from '@/themes/paperTheme';

export interface StreakCardProps {
  /** Consecutive logged days (computeStreak). */
  streak: number;
  testID?: string;
}

export const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { backgroundColor: theme.colors.surfaceVariant },
    content: { gap: 8 },
    // Wrapping text carries the iOS pixel-rounding guard (TEXT_ROUNDING_GUARD, ADR 016).
    title: { color: theme.colors.onSurfaceVariant, paddingBottom: TEXT_ROUNDING_GUARD },
    body: { alignItems: 'center', paddingVertical: 12, gap: 4 },
    // Wraps (flame above the number) at very large text instead of clipping.
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
    count: { color: theme.colors.primary },
    subLabel: { color: theme.colors.onSurfaceVariant, textAlign: 'center', paddingBottom: TEXT_ROUNDING_GUARD },
    hint: {
      color: theme.colors.onSurfaceVariant,
      textAlign: 'center',
      marginTop: 4,
      paddingBottom: TEXT_ROUNDING_GUARD,
    },
  });
