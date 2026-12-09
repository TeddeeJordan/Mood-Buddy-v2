import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { WORD_CLOUD_EMPTY_TEXT } from '@/constants/dashboard';
import { makeProviders } from '@/tests/helpers/renderWithProviders';
import { expectWrappingText } from '@/tests/helpers/wrappingText';
import { buildPaperTheme } from '@/themes/paperTheme';
import { WordCloudCard } from '@/ui/components/WordCloudCard/WordCloudCard';
import { EMPTY_TEXT_PADDING, wordSizeStyle } from '@/ui/components/WordCloudCard/WordCloudCard.props';
import { wordCloudSummary } from '@/utils/wordCloud';

const WORDS = [
  { word: 'work', count: 4 },
  { word: 'café', count: 2 },
];

async function renderCloud(words = WORDS) {
  const { Wrapper } = makeProviders();
  const summary = wordCloudSummary('Top stressors', 'last 7 days', words);
  await render(
    <WordCloudCard title="Top Stressors" words={words} emptyText={WORD_CLOUD_EMPTY_TEXT.stress} summary={summary} />,
    { wrapper: Wrapper },
  );
  return summary;
}

describe('WordCloudCard', () => {
  it('shows the words as plain text, sized by count, at full opacity', async () => {
    await renderCloud();
    expect(screen.getByRole('header', { name: 'Top Stressors' })).toBeTruthy();
    const top = StyleSheet.flatten(screen.getByText('work', { includeHiddenElements: true }).props.style);
    const next = StyleSheet.flatten(screen.getByText('café', { includeHiddenElements: true }).props.style);
    expect(top.fontSize).toBe(26);
    expect(next.fontSize).toBe(20);
    expect(top.opacity).toBeUndefined();
    expect(top.color).toBe(buildPaperTheme('lavender').colors.primary);
  });

  it('is one accessible group with a spoken list of words and counts', async () => {
    const summary = await renderCloud();
    expect(summary).toBe('Top stressors in the last 7 days: work, 4 times; café, 2 times.');
    expect(screen.getByLabelText(summary).props.accessible).toBe(true);
  });

  it('shows the old empty-state text without words', async () => {
    await renderCloud([]);
    expect(screen.getByText(WORD_CLOUD_EMPTY_TEXT.stress)).toBeTruthy();
    expectWrappingText(screen.getByText(WORD_CLOUD_EMPTY_TEXT.stress), { extraBottom: EMPTY_TEXT_PADDING });
  });

  it('a word chip can take the whole row and its word wraps inside it, uncapped (no ellipsis, no shrink-to-fit)', async () => {
    await renderCloud([{ word: 'presentation', count: 5 }]);
    expectWrappingText(screen.getByRole('header', { name: 'Top Stressors' }));
    const word = screen.getByText('presentation', { includeHiddenElements: true });
    expectWrappingText(word);
    expect(StyleSheet.flatten(word.props.style).flexShrink).toBe(1);
    expect(word.props.ellipsizeMode).toBeUndefined();
    // The chip is the nearest host View around the word.
    let chipNode = word.parent;
    while (chipNode && chipNode.type !== 'View') chipNode = chipNode.parent;
    const chip = StyleSheet.flatten(chipNode?.props.style);
    expect(chip.maxWidth).toBe('100%');
    expect(chip.width).toBeUndefined();
    expect(chip.height).toBeUndefined();
  });

  it('keeps the group label as the full word list when a long word wraps', async () => {
    const summary = await renderCloud([{ word: 'presentation', count: 5 }]);
    expect(summary).toBe('Top stressors in the last 7 days: presentation, 5 times.');
    expect(screen.getByLabelText(summary).props.accessible).toBe(true);
  });

  it('caches one style per size', () => {
    expect(wordSizeStyle(18)).toBe(wordSizeStyle(18));
    expect(wordSizeStyle(20)).toEqual({ fontSize: 20, lineHeight: 26 });
  });
});
