import { ScrollView, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';

import {
  DASHBOARD_ERROR_MESSAGE,
  DASHBOARD_LOADING_LABEL,
  DASHBOARD_RETRY_ACCESSIBILITY_LABEL,
  DASHBOARD_RETRY_LABEL,
  DASHBOARD_TITLE,
} from '@/constants/dashboard';
import { ANXIETY_SCALE, MOOD_SCALE, STRESS_SCALE } from '@/constants/scales';
import { useAppTheme } from '@/themes/useAppTheme';
import { BarChartCard } from '@/ui/components/BarChartCard/BarChartCard';
import { ScreenHeader } from '@/ui/components/ScreenHeader/ScreenHeader';
import { StreakCard } from '@/ui/components/StreakCard/StreakCard';
import { WordCloudCard } from '@/ui/components/WordCloudCard/WordCloudCard';
import { RangeSelector } from '@/ui/widgets/RangeSelector/RangeSelector';

import { makeStyles } from './DashboardScreen.props';
import { useDashboardScreen } from './useDashboardScreen';

/**
 * Dashboard (SPEC §1.4): range selector, Mood / Stress / Anxiety bars, Top Stressors and Top
 * Anxiety Triggers word clouds, and the Daily Streak. Screen-reader order = visual order.
 */
export function DashboardScreen() {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const { status, range, setRange, charts, wordClouds, streak, showEmoji, compactLabels, isRetrying, retry } =
    useDashboardScreen();

  const chartProps = { showEmoji, compactLabels };

  return (
    <View style={styles.container}>
      <ScreenHeader title={DASHBOARD_TITLE} variant="menu" />
      <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
        <RangeSelector value={range} onChange={setRange} />
        {status === 'loading' ? (
          <ActivityIndicator accessibilityLabel={DASHBOARD_LOADING_LABEL} style={styles.loading} />
        ) : null}
        {status === 'error' ? (
          <View style={styles.errorCard}>
            <Text variant="bodyLarge" style={styles.errorText}>
              {DASHBOARD_ERROR_MESSAGE}
            </Text>
            <Button
              mode="outlined"
              onPress={retry}
              loading={isRetrying}
              disabled={isRetrying}
              accessibilityLabel={DASHBOARD_RETRY_ACCESSIBILITY_LABEL}
              style={styles.button}
              contentStyle={styles.buttonContent}
              labelStyle={styles.buttonLabel}>
              {DASHBOARD_RETRY_LABEL}
            </Button>
          </View>
        ) : null}
        {status === 'ready' ? (
          <>
            <BarChartCard
              {...charts.mood}
              {...chartProps}
              scale={MOOD_SCALE}
              barColor={theme.colors.primaryUi}
              testID="chart-mood"
            />
            <BarChartCard
              {...charts.stress}
              {...chartProps}
              scale={STRESS_SCALE}
              barColor={theme.colors.stressBar}
              testID="chart-stress"
            />
            <WordCloudCard {...wordClouds.stress} testID="words-stress" />
            <BarChartCard
              {...charts.anxiety}
              {...chartProps}
              scale={ANXIETY_SCALE}
              barColor={theme.colors.anxietyBar}
              testID="chart-anxiety"
            />
            <WordCloudCard {...wordClouds.anxiety} testID="words-anxiety" />
            <StreakCard streak={streak} testID="streak" />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
