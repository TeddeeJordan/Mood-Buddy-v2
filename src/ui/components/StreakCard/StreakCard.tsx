import { View } from 'react-native';
import { Card, Text } from 'react-native-paper';

import { STREAK_HINT, STREAK_TITLE } from '@/constants/dashboard';
import { useAppTheme } from '@/themes/useAppTheme';
import { streakAccessibilityLabel, streakText } from '@/utils/dashboard';

import { makeStyles, type StreakCardProps } from './StreakCard.props';

/** 🔥 + the streak count, "n days in a row", and a hint at 0. One accessible group; 🔥 is decorative. */
export function StreakCard({ streak, testID }: StreakCardProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  return (
    <Card mode="contained" style={styles.card} testID={testID}>
      <Card.Content style={styles.content}>
        <Text variant="titleMedium" accessibilityRole="header" style={styles.title}>
          {STREAK_TITLE}
        </Text>
        <View style={styles.body} accessible accessibilityLabel={streakAccessibilityLabel(streak)}>
          <View style={styles.row}>
            <Text variant="displayMedium" accessibilityElementsHidden importantForAccessibility="no">
              🔥
            </Text>
            <Text variant="displayLarge" style={styles.count}>
              {streak}
            </Text>
          </View>
          <Text variant="bodyLarge" style={styles.subLabel}>
            {streakText(streak)}
          </Text>
          {streak === 0 ? (
            <Text variant="bodyMedium" style={styles.hint}>
              {STREAK_HINT}
            </Text>
          ) : null}
        </View>
      </Card.Content>
    </Card>
  );
}
