import { StyleSheet, type TextStyle } from 'react-native';

import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';
import type { AppTheme } from '@/themes/paperTheme';
import type { WordCount } from '@/utils/wordCloud';

/** Vertical padding (pt) around the empty-state text; the bottom also carries TEXT_ROUNDING_GUARD. */
export const EMPTY_TEXT_PADDING = 8;

export interface WordCloudCardProps {
  title: string;
  /** Top words, highest count first. Empty shows `emptyText`. */
  words: readonly WordCount[];
  emptyText: string;
  /** The cloud's single text alternative (wordCloudSummary). */
  summary: string;
  testID?: string;
}

/**
 * Word sizes come from the data (wordWeight), so one cached style per size keeps identities stable
 * without building style objects in the view. Paper `Text` still scales them with the system text
 * size (no cap).
 */
const wordSizeStyles = new Map<number, TextStyle>();
export function wordSizeStyle(fontSize: number): TextStyle {
  let style = wordSizeStyles.get(fontSize);
  if (style === undefined) {
    style = { fontSize, lineHeight: Math.round(fontSize * 1.3) };
    wordSizeStyles.set(fontSize, style);
  }
  return style;
}

export const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { backgroundColor: theme.colors.surfaceVariant },
    content: { gap: 8 },
    // Wrapping text carries the iOS pixel-rounding guard (TEXT_ROUNDING_GUARD, ADR 016).
    title: { color: theme.colors.onSurfaceVariant, paddingBottom: TEXT_ROUNDING_GUARD },
    cloud: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
    // A chip can take the whole row (`maxWidth: '100%'`) and its word wraps inside it (`flexShrink:
    // 1`): no width, height or line limit, no shrink-to-fit, no cap. A word wider than the chip's text
    // box breaks between letters, so every letter stays visible (WCAG 1.4.4) and the group's summary
    // label still has the whole word. That happens at the largest sizes: the 26pt top word at iOS AX5
    // is ≈ 93pt ("deadline" ≈ 351pt wide; the text box is 287pt on a 375pt phone, 314 on 402), and
    // no layout inside the card fits it. Owner decision (2026-12-10): kept as is; revisit (flatter sizes
    // at large text, ellipsis) only by changing ADR 010/016.
    chip: {
      maxWidth: '100%',
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    // Full-opacity `primary` (≥ 4.5:1 on surface); the old app's 0.6–1.0 opacity is dropped (§5.6).
    word: { color: theme.colors.primary, fontWeight: '600', flexShrink: 1, paddingBottom: TEXT_ROUNDING_GUARD },
    // Not italic: an explicit fontStyle would override the live text-size relayout marker (ADR 013).
    empty: {
      color: theme.colors.onSurfaceVariant,
      paddingTop: EMPTY_TEXT_PADDING,
      paddingBottom: EMPTY_TEXT_PADDING + TEXT_ROUNDING_GUARD,
    },
  });
