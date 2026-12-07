import { EnvConfigError } from '@/constants/env';
import { httpClient } from '@/services/http/httpClient';
import {
  fetchRandomQuote,
  normalizeQuote,
  parseRandomQuoteResponse,
  QUOTE_MAX_LENGTH,
  QuoteResponseError,
} from '@/services/zenquotes/zenQuotesService';

describe('normalizeQuote', () => {
  it('trims q and a', () => {
    expect(normalizeQuote({ q: '  Hello  ', a: '\n Me ' })).toEqual({ q: 'Hello', a: 'Me' });
  });

  it.each([
    ['null', null],
    ['a string', 'x'],
    ['a number', 3],
    ['an array', ['q', 'a']],
    ['missing q', { a: 'A' }],
    ['missing a', { q: 'Q' }],
    ['non-string q', { q: 1, a: 'A' }],
    ['non-string a', { q: 'Q', a: null }],
    ['whitespace-only q', { q: '  \n', a: 'A' }],
    ['whitespace-only a', { q: 'Q', a: '   ' }],
    ['empty q', { q: '', a: 'A' }],
  ])('returns null for %s', (_name, value) => {
    expect(normalizeQuote(value)).toBeNull();
  });

  it('keeps text of exactly the cap unchanged', () => {
    const q = 'x'.repeat(QUOTE_MAX_LENGTH);
    expect(normalizeQuote({ q, a: 'A' })?.q).toBe(q);
  });

  it('caps long text at 500 characters ending with an ellipsis', () => {
    const out = normalizeQuote({ q: 'x'.repeat(900), a: 'A' })?.q ?? '';
    expect(Array.from(out)).toHaveLength(QUOTE_MAX_LENGTH);
    expect(out.endsWith('…')).toBe(true);
  });

  it('caps the author too', () => {
    const out = normalizeQuote({ q: 'Q', a: 'y'.repeat(600) })?.a ?? '';
    expect(Array.from(out)).toHaveLength(QUOTE_MAX_LENGTH);
    expect(out.endsWith('…')).toBe(true);
  });

  it('does not split an emoji (surrogate pair) at the cut', () => {
    // 499 ASCII chars then emoji: the emoji straddles the 499/500 boundary in UTF-16.
    const q = `${'a'.repeat(498)}😀😀😀`;
    const out = normalizeQuote({ q, a: 'A' })?.q ?? '';
    expect(out).toBe(`${'a'.repeat(498)}😀…`);
    // No lone surrogates anywhere.
    expect(out.isWellFormed()).toBe(true);
  });

  it('drops trailing whitespace before the ellipsis', () => {
    // Whitespace runs collapse to one space first, so the 499th kept code point is that space.
    const q = `${'a'.repeat(498)}   ${'b'.repeat(50)}`;
    const out = normalizeQuote({ q, a: 'A' })?.q ?? '';
    expect(out).toBe(`${'a'.repeat(498)}…`);
  });
});

describe('parseRandomQuoteResponse', () => {
  it('returns the first item, normalized', () => {
    expect(parseRandomQuoteResponse([{ q: ' Q ', a: ' A ', h: '<blockquote>' }, { q: 'other', a: 'x' }])).toEqual({
      q: 'Q',
      a: 'A',
    });
  });

  it.each([
    ['an object', { q: 'Q', a: 'A' }],
    ['a string (non-JSON body)', '<html>rate limited</html>'],
    ['undefined', undefined],
    ['an empty array', []],
    ['a non-object item', ['text']],
    ['a null item', [null]],
    ['a missing q', [{ a: 'A' }]],
    ['a non-string a', [{ q: 'Q', a: 7 }]],
    ['whitespace-only fields', [{ q: ' ', a: ' ' }]],
  ])('throws QuoteResponseError for %s', (_name, data) => {
    expect(() => parseRandomQuoteResponse(data)).toThrow(QuoteResponseError);
  });

  it.each(['zenquotes.io', 'ZenQuotes.io', 'ZENQUOTES.IO', '  zenquotes.IO  '])(
    'treats the rate-limit pseudo-quote (author %j) as an error',
    (author) => {
      expect(() =>
        parseRandomQuoteResponse([{ q: 'Too many requests. Obtain an auth key for unlimited access.', a: author }]),
      ).toThrow(QuoteResponseError);
    },
  );

  it('accepts a real author that merely contains the service name', () => {
    expect(parseRandomQuoteResponse([{ q: 'Q', a: 'Not zenquotes.io' }]).a).toBe('Not zenquotes.io');
  });

  it('QuoteResponseError carries no response content', () => {
    let error: unknown;
    try {
      parseRandomQuoteResponse([{ q: 'private words', a: 'zenquotes.io' }]);
    } catch (e) {
      error = e;
    }
    const err = error as QuoteResponseError;
    expect(err).toBeInstanceOf(QuoteResponseError);
    expect(err.name).toBe('QuoteResponseError');
    expect(err.message).toBe('Unexpected ZenQuotes response');
    expect(JSON.stringify(err)).not.toContain('private');
    expect(Object.keys(err)).toEqual(['name']);
  });
});

describe('fetchRandomQuote', () => {
  const realAdapter = httpClient.defaults.adapter;
  const original = process.env.EXPO_PUBLIC_ZENQUOTES_URL;
  let getSpy: jest.SpyInstance;

  beforeEach(() => {
    getSpy = jest.spyOn(httpClient, 'get');
  });

  afterEach(() => {
    getSpy.mockRestore();
    httpClient.defaults.adapter = realAdapter;
    process.env.EXPO_PUBLIC_ZENQUOTES_URL = original;
  });

  it('requests the env URL with no params and the abort signal, and returns the parsed quote', async () => {
    process.env.EXPO_PUBLIC_ZENQUOTES_URL = 'https://quotes.example/api/random';
    getSpy.mockResolvedValue({ data: [{ q: ' Hi ', a: 'Me' }] });
    const controller = new AbortController();

    await expect(fetchRandomQuote(controller.signal)).resolves.toEqual({ q: 'Hi', a: 'Me' });

    expect(getSpy).toHaveBeenCalledTimes(1);
    const [url, options] = getSpy.mock.calls[0];
    expect(url).toBe('https://quotes.example/api/random');
    expect(options).toEqual({ signal: controller.signal, responseType: 'json' });
    expect(options).not.toHaveProperty('params');
    expect(options).not.toHaveProperty('data');
  });

  it('works without a signal', async () => {
    getSpy.mockResolvedValue({ data: [{ q: 'Q', a: 'A' }] });
    await expect(fetchRandomQuote()).resolves.toEqual({ q: 'Q', a: 'A' });
    expect(getSpy.mock.calls[0][0]).toBe('https://zenquotes.io/api/random');
  });

  it('rejects with QuoteResponseError for a bad body', async () => {
    getSpy.mockResolvedValue({ data: 'not json' });
    await expect(fetchRandomQuote()).rejects.toBeInstanceOf(QuoteResponseError);
  });

  it('rejects with EnvConfigError when the env is invalid, without calling the network', async () => {
    process.env.EXPO_PUBLIC_ZENQUOTES_URL = 'http://zenquotes.io/api/random';
    await expect(fetchRandomQuote()).rejects.toBeInstanceOf(EnvConfigError);
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('sends the real request through the client with no query string (custom adapter)', async () => {
    getSpy.mockRestore();
    const seen: { url?: string; params?: unknown; signal?: unknown; data?: unknown }[] = [];
    httpClient.defaults.adapter = async (c) => {
      seen.push({ url: c.url, params: c.params, signal: c.signal, data: c.data });
      return { data: [{ q: 'Q', a: 'A' }], status: 200, statusText: 'OK', headers: {}, config: c };
    };
    const controller = new AbortController();
    await fetchRandomQuote(controller.signal);
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('https://zenquotes.io/api/random');
    expect(seen[0].params).toBeUndefined();
    expect(seen[0].data).toBeUndefined();
    expect(seen[0].signal).toBe(controller.signal);
  });
});
