import { View } from 'react-native';
import { Card, Text } from 'react-native-paper';

import { useAppTheme } from '@/themes/useAppTheme';
import { wordWeight } from '@/utils/wordCloud';

import { makeStyles, type WordCloudCardProps, wordSizeStyle } from './WordCloudCard.props';

/**
 * Top words from the notes in the selected range. Words are user content: shown only as plain
 * `Text`, never logged. The cloud is one accessible group with a spoken list of words and counts.
 */
export function WordCloudCard({ title, words, emptyText, summary, testID }: WordCloudCardProps) {
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const max = words.length > 0 ? words[0].count : 0;

  return (
    <Card mode="contained" style={styles.card} testID={testID}>
      <Card.Content style={styles.content}>
        <Text variant="titleMedium" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {words.length === 0 ? (
          <Text variant="bodyMedium" style={styles.empty}>
            {emptyText}
          </Text>
        ) : (
          <View style={styles.cloud} accessible accessibilityLabel={summary}>
            {words.map(({ word, count }) => (
              <View key={word} style={styles.chip}>
                <Text style={[styles.word, wordSizeStyle(wordWeight(count, max))]}>{word}</Text>
              </View>
            ))}
          </View>
        )}
      </Card.Content>
    </Card>
  );
}
