import { StyleSheet } from 'react-native';

import type { DashboardRange } from '@/constants/dashboard';
import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';
import { MIN_TOUCH_TARGET } from '@/constants/touchTarget';
import type { AppTheme } from '@/themes/paperTheme';

export interface RangeSelectorProps {
  value: DashboardRange;
  onChange: (range: DashboardRange) => void;
}

export const CHECK_ICON_SIZE = 18;

const SELECTED_BORDER = 2;
const UNSELECTED_BORDER = 1;
const BORDER_DELTA = SELECTED_BORDER - UNSELECTED_BORDER;
const PADDING_VERTICAL = 8;
const PADDING_HORIZONTAL = 12;

/**
 * Not Paper `SegmentedButtons` (it forces one-line labels). Segments size to their text and grow
 * to fill the row; at very large text the row wraps instead of clipping. Labels wrap, and every
 * segment keeps the 48dp minimum target (minHeight, never height).
 */
export const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    segment: {
      flexGrow: 1,
      minHeight: MIN_TOUCH_TARGET,
      minWidth: MIN_TOUCH_TARGET,
      justifyContent: 'center',
      borderRadius: theme.roundness * 5,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface,
      borderWidth: UNSELECTED_BORDER,
      borderColor: theme.colors.outline,
      paddingVertical: PADDING_VERTICAL + BORDER_DELTA,
      paddingHorizontal: PADDING_HORIZONTAL + BORDER_DELTA,
    },
    // Selected is not colour-only (WCAG 1.4.1): a check icon and a thicker ≥ 3:1 border.
    segmentSelected: {
      backgroundColor: theme.colors.secondaryContainer,
      borderWidth: SELECTED_BORDER,
      borderColor: theme.colors.primaryUi,
      paddingVertical: PADDING_VERTICAL,
      paddingHorizontal: PADDING_HORIZONTAL,
    },
    content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
    // Wraps at large text: iOS pixel-rounding guard (TEXT_ROUNDING_GUARD, ADR 016).
    label: { flexShrink: 1, textAlign: 'center', color: theme.colors.onSurface, paddingBottom: TEXT_ROUNDING_GUARD },
    labelSelected: { color: theme.colors.onSecondaryContainer },
  });
