import { View } from 'react-native';
import { Card, Text } from 'react-native-paper';

import { emojiForValue } from '@/constants/scales';
import { useAppTheme } from '@/themes/useAppTheme';
import { barHeight, compactLabelCells } from '@/utils/dashboard';

import {
  barColorStyle,
  barHeightStyle,
  type BarChartCardProps,
  labelAlignStyles,
  labelSpanStyle,
  makeStyles,
} from './BarChartCard.props';

/** Hides decorative children from VoiceOver and TalkBack (the plot has one summary label). */
const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/**
 * One metric's bars for the selected range, drawn with plain Views (ADR 016). The plot is a single
 * accessible image whose label lists every bucket in words; the emoji, bars and short labels inside
 * it are hidden from screen readers.
 */
export function BarChartCard({
  title,
  caption,
  summary,
  buckets,
  scale,
  barColor,
  showEmoji,
  compactLabels,
  testID,
}: BarChartCardProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const fill = barColorStyle(barColor);

  return (
    <Card mode="contained" style={styles.card} testID={testID}>
      <Card.Content style={styles.content}>
        <Text variant="titleMedium" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {/* The summary below starts with this caption, so it is not read twice. */}
        <Text variant="bodySmall" style={styles.caption} {...HIDDEN}>
          {caption}
        </Text>
        <View style={styles.plot} accessible accessibilityRole="image" accessibilityLabel={summary}>
          <View style={styles.columns} {...HIDDEN}>
            {buckets.map((bucket) => (
              <View key={bucket.key} style={styles.column} testID={`bar-${bucket.key}`}>
                {bucket.value !== null && showEmoji ? (
                  <Text variant="bodyLarge" style={styles.emoji}>
                    {emojiForValue(scale, Math.round(bucket.value))}
                  </Text>
                ) : null}
                {bucket.value !== null ? (
                  <View
                    testID={`bar-fill-${bucket.key}`}
                    style={[styles.bar, fill, barHeightStyle(barHeight(bucket.value))]}
                  />
                ) : (
                  <View testID={`bar-empty-${bucket.key}`} style={styles.emptyBar} />
                )}
              </View>
            ))}
          </View>
          <View style={styles.labels} testID={testID ? `${testID}-labels` : undefined} {...HIDDEN}>
            {compactLabels
              ? compactLabelCells(buckets).map((cell) => (
                  <Text
                    key={cell.key}
                    variant="labelSmall"
                    style={[styles.compactLabel, labelAlignStyles[cell.align], labelSpanStyle(cell.span)]}>
                    {cell.label}
                  </Text>
                ))
              : buckets.map((bucket) => (
                  <Text key={bucket.key} variant="labelSmall" style={styles.label}>
                    {bucket.label}
                  </Text>
                ))}
          </View>
        </View>
      </Card.Content>
    </Card>
  );
}
