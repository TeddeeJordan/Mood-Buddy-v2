import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { CHART_MIN_H, EMPTY_BAR_H } from '@/constants/dashboard';
import type { Scale } from '@/constants/scales';
import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';
import type { AppTheme } from '@/themes/paperTheme';
import type { ChartBucket } from '@/utils/dashboard';

export interface BarChartCardProps {
  title: string;
  /** Direction caption, e.g. "Taller bar = better mood". Also starts `summary`. */
  caption: string;
  /** The plot's single text alternative (chartSummary). */
  summary: string;
  buckets: readonly ChartBucket[];
  scale: Scale;
  /** A ≥ 3:1 UI token: `primaryUi`, `stressBar` or `anxietyBar`. */
  barColor: string;
  /** Draw the emoji above each bar (hidden in the compact Year view). */
  showEmoji: boolean;
  /** Draw only the buckets' `compactLabel` labels (compact Year view). */
  compactLabels: boolean;
  testID?: string;
}

/** Bar width as a share of its column (old app). */
const BAR_WIDTH = '62%';

/**
 * Bar heights are data, so they can't be static entries. One cached style object per rounded
 * height keeps identities stable across renders without building style objects in the view.
 */
const barHeightStyles = new Map<number, ViewStyle>();
export function barHeightStyle(height: number): ViewStyle {
  const rounded = Math.round(height);
  let style = barHeightStyles.get(rounded);
  if (style === undefined) {
    style = { height: rounded };
    barHeightStyles.set(rounded, style);
  }
  return style;
}

/**
 * Text grows freely (no caps): the column and label have minHeight only and labels wrap. The bar
 * area itself is a graphic, so its heights are fixed numbers.
 */
export const makeStyles = (theme: AppTheme) =>
  StyleSheet.create({
    card: { backgroundColor: theme.colors.surfaceVariant },
    content: { gap: 4 },
    // Wrapping text: no height or line limit, plus the iOS pixel-rounding guard (TEXT_ROUNDING_GUARD;
    // without it the caption could lose a pixel at AX4 and draw "Taller bar = more stre" clipped).
    title: { color: theme.colors.onSurfaceVariant, paddingBottom: TEXT_ROUNDING_GUARD },
    caption: { color: theme.colors.onSurfaceVariant, paddingBottom: TEXT_ROUNDING_GUARD },
    plot: { marginTop: 8 },
    columns: { flexDirection: 'row' },
    // Stretches to the tallest column, so every bar sits on the same baseline.
    column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', minHeight: CHART_MIN_H },
    emoji: { textAlign: 'center', marginBottom: 4 },
    bar: { width: BAR_WIDTH, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
    // Empty bucket: a short stub in the ≥ 3:1 outline colour (no opacity).
    emptyBar: { width: BAR_WIDTH, height: EMPTY_BAR_H, borderRadius: 2, backgroundColor: theme.colors.outline },
    labels: { flexDirection: 'row', marginTop: 6 },
    // Week/Month labels wrap to two lines from AX4 ("W / e"): pixel-rounding guard, so the second
    // line can't be clipped away. Vertical only, so the column widths are unchanged.
    label: { flex: 1, textAlign: 'center', color: theme.colors.onSurfaceVariant, paddingBottom: TEXT_ROUNDING_GUARD },
    // Compact Year: each label cell is three columns wide (compactLabelCells, labelSpanStyle). One
    // line by width maths (ADR 016); the guard is for consistency and only adds height, not width.
    compactLabel: { color: theme.colors.onSurfaceVariant, paddingBottom: TEXT_ROUNDING_GUARD },
  });

/**
 * Compact Year label alignment (`CompactLabelCell.align`): start / end keep the text against its
 * own column's outer edge, centre centres it on its column. Theme-independent, so one static sheet.
 */
export const labelAlignStyles = StyleSheet.create({
  start: { textAlign: 'left' },
  center: { textAlign: 'center' },
  end: { textAlign: 'right' },
});

/**
 * Width of a compact Year label cell, in bucket columns (`flex: span`, so the cells line up with
 * the `flex: 1` bar columns above). Cached per span, like the bar heights.
 */
const spanStyles = new Map<number, TextStyle>();
export function labelSpanStyle(span: number): TextStyle {
  let style = spanStyles.get(span);
  if (style === undefined) {
    style = { flex: span };
    spanStyles.set(span, style);
  }
  return style;
}

/** Bar fill colour (one of the ≥ 3:1 UI tokens passed in by the screen). */
const barColorStyles = new Map<string, ViewStyle>();
export function barColorStyle(color: string): ViewStyle {
  let style = barColorStyles.get(color);
  if (style === undefined) {
    style = { backgroundColor: color };
    barColorStyles.set(color, style);
  }
  return style;
}
