import { WORD_CLOUD_TOP_N } from '@/constants/dashboard';
import {
  splitWords,
  tokenizeNote,
  topWords,
  wordCloudSummary,
  wordListText,
  wordWeight,
} from '@/utils/wordCloud';

describe('tokenizeNote (D22)', () => {
  it('lower-cases and keeps accented, Cyrillic and Greek letters', () => {
    expect(tokenizeNote('Café WORK')).toEqual(['café', 'work']);
    expect(tokenizeNote('Работа и дедлайн')).toEqual(['работа', 'дедлайн']);
    expect(tokenizeNote('Δουλειά άγχος')).toEqual(['δουλειά', 'άγχος']);
  });

  it('splits on digits, punctuation and emoji, which never become words', () => {
    expect(tokenizeNote('work2deadline!!! 😱😱😱 123')).toEqual(['work', 'deadline']);
  });

  it('keeps words longer than 2 code points only', () => {
    expect(tokenizeNote('ok go yes')).toEqual(['yes']);
    // 3 code points even though the second is outside the BMP ("𝒜" is a letter).
    expect(tokenizeNote('a𝒜b')).toEqual(['a𝒜b']);
  });

  it('drops stop words', () => {
    expect(tokenizeNote('I feel really tired about the exam')).toEqual(['tired', 'exam']);
  });

  it("strips ASCII and typographic apostrophes inside words first (Q3: don't → dont, a stop word)", () => {
    expect(tokenizeNote("don't can’t mom's")).toEqual(['moms']);
  });
});

describe('splitWords fallback (no \\p{L} support)', () => {
  it('splits on whitespace and strips only ASCII punctuation and digits', () => {
    expect(splitWords('café,work 42 работа', null)).toEqual(['café', 'work', 'работа']);
    expect(tokenizeNote('Café; WORK!!', null)).toEqual(['café', 'work']);
  });
});

describe('tokenizeNote edge input (both splitters)', () => {
  // undefined = the Unicode splitter (default), null = the D22 ASCII fallback.
  const splitters = [undefined, null] as const;

  it('digits-only and punctuation-only text yields no words', () => {
    for (const splitter of splitters) {
      expect(tokenizeNote('12345 2026 007', splitter)).toEqual([]);
      expect(tokenizeNote('!!! ... ?!? --- ;;;', splitter)).toEqual([]);
      expect(tokenizeNote('42!!! ...99', splitter)).toEqual([]);
    }
  });

  // Known limit (SPEC Rev 10 verification log, ADR 016), not settled behaviour: the Unicode
  // splitter splits on combining marks (\p{M}) and no NFC normalisation runs, so a decomposed (NFD)
  // "café" loses its accent, while the fallback keeps the decomposed word whole. Changing it is an
  // owner/spec decision (D22).
  it('documents current behaviour for decomposed (NFD) "café"', () => {
    const nfd = 'cafe\u0301 work';
    expect(tokenizeNote(nfd)).toEqual(['cafe', 'work']);
    expect(tokenizeNote(nfd, null)).toEqual(['cafe\u0301', 'work']);
    // The fallback's NFD word is not the same string as the precomposed (NFC) one.
    expect(tokenizeNote('café', null)).not.toEqual(tokenizeNote(nfd, null).slice(0, 1));
  });
});

describe('topWords', () => {
  it('counts across notes, skips nulls and empty notes, ranks by count', () => {
    expect(topWords(['work deadline', null, '', 'work boss', 'work deadline'])).toEqual([
      { word: 'work', count: 3 },
      { word: 'deadline', count: 2 },
      { word: 'boss', count: 1 },
    ]);
  });

  it('keeps first-seen order for ties', () => {
    expect(topWords(['zebra apple', 'mango']).map((w) => w.word)).toEqual(['zebra', 'apple', 'mango']);
  });

  it(`returns at most the top ${WORD_CLOUD_TOP_N}`, () => {
    const result = topWords(['one two three four five six seven eight']);
    expect(result).toHaveLength(WORD_CLOUD_TOP_N);
    expect(topWords(['alpha beta gamma'], 2)).toHaveLength(2);
  });

  it('returns an empty list for no notes', () => {
    expect(topWords([])).toEqual([]);
    expect(topWords([null, null])).toEqual([]);
  });
});

describe('wordWeight and summary', () => {
  it('scales font size from 14 to 26 by count / max (no opacity)', () => {
    expect(wordWeight(4, 4)).toBe(26);
    expect(wordWeight(2, 4)).toBe(20);
    expect(wordWeight(1, 3)).toBe(18);
    expect(wordWeight(1, 0)).toBe(14);
  });

  it('builds a spoken list with counts', () => {
    const words = [
      { word: 'work', count: 3 },
      { word: 'boss', count: 1 },
    ];
    expect(wordListText(words)).toBe('work, 3 times; boss, 1 time');
    expect(wordCloudSummary('Top stressors', 'last 7 days', words)).toBe(
      'Top stressors in the last 7 days: work, 3 times; boss, 1 time.',
    );
  });
});
