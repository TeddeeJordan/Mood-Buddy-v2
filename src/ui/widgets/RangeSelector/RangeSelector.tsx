import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';

import {
  DASHBOARD_RANGES,
  type DashboardRange,
  RANGE_LABELS,
  RANGE_PERIODS,
  RANGE_SELECTOR_LABEL,
} from '@/constants/dashboard';
import { useAppTheme } from '@/themes/useAppTheme';

import { CHECK_ICON_SIZE, makeStyles, type RangeSelectorProps } from './RangeSelector.props';

/** Accessible name of a segment, e.g. "Week, last 7 days". */
export function rangeAccessibilityLabel(range: DashboardRange): string {
  return `${RANGE_LABELS[range]}, ${RANGE_PERIODS[range]}`;
}

/** Week / Month / Year segmented control: a tablist of three tabs with a real selected state. */
export function RangeSelector({ value, onChange }: RangeSelectorProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.row} accessibilityRole="tablist" accessibilityLabel={RANGE_SELECTOR_LABEL}>
      {DASHBOARD_RANGES.map((range) => {
        const selected = range === value;
        return (
          <TouchableRipple
            key={range}
            testID={`range-${range}`}
            onPress={() => onChange(range)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={rangeAccessibilityLabel(range)}
            style={[styles.segment, selected && styles.segmentSelected]}>
            <View style={styles.content}>
              {selected ? (
                <MaterialCommunityIcons
                  name="check"
                  size={CHECK_ICON_SIZE}
                  color={theme.colors.onSecondaryContainer}
                  testID={`range-${range}-check`}
                />
              ) : null}
              <Text variant="labelLarge" style={[styles.label, selected && styles.labelSelected]}>
                {RANGE_LABELS[range]}
              </Text>
            </View>
          </TouchableRipple>
        );
      })}
    </View>
  );
}
