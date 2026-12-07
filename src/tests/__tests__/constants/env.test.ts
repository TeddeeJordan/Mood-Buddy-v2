import { EnvConfigError, getEnv, parseEnv } from '@/constants/env';

const original = process.env.EXPO_PUBLIC_ZENQUOTES_URL;

afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_ZENQUOTES_URL;
  else process.env.EXPO_PUBLIC_ZENQUOTES_URL = original;
});

describe('parseEnv', () => {
  it('accepts an https URL', () => {
    expect(parseEnv({ EXPO_PUBLIC_ZENQUOTES_URL: 'https://zenquotes.io/api/random' })).toEqual({
      zenQuotesUrl: 'https://zenquotes.io/api/random',
    });
  });

  it('trims surrounding whitespace', () => {
    expect(parseEnv({ EXPO_PUBLIC_ZENQUOTES_URL: '  https://example.com/x \n' }).zenQuotesUrl).toBe('https://example.com/x');
  });

  it('accepts an uppercase scheme', () => {
    expect(parseEnv({ EXPO_PUBLIC_ZENQUOTES_URL: 'HTTPS://zenquotes.io/api/random' }).zenQuotesUrl).toBe(
      'HTTPS://zenquotes.io/api/random',
    );
  });

  it.each([
    ['undefined', undefined],
    ['empty', ''],
    ['whitespace only', '   '],
    ['only the scheme', 'https://'],
    ['only the scheme, uppercase', 'HTTPS://'],
    ['http', 'http://zenquotes.io/api/random'],
    ['no scheme', 'zenquotes.io/api/random'],
    ['whitespace inside', 'https://zenquotes.io/api /random'],
    ['a newline inside', 'https://zenquotes.io/api\nrandom'],
  ])('rejects %s', (_name, value) => {
    expect(() => parseEnv({ EXPO_PUBLIC_ZENQUOTES_URL: value })).toThrow(EnvConfigError);
  });
});

describe('EnvConfigError', () => {
  it('names the variable and never contains the value', () => {
    const secretish = 'http://user:hunter2@internal.example/path';
    let error: unknown;
    try {
      parseEnv({ EXPO_PUBLIC_ZENQUOTES_URL: secretish });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(EnvConfigError);
    const err = error as EnvConfigError;
    expect(err.name).toBe('EnvConfigError');
    expect(err.message).toContain('EXPO_PUBLIC_ZENQUOTES_URL');
    expect(err.message).not.toContain('hunter2');
    expect(err.message).not.toContain('internal.example');
    expect(JSON.stringify(err)).not.toContain('hunter2');
  });
});

describe('getEnv', () => {
  it('reads EXPO_PUBLIC_ZENQUOTES_URL from process.env on each call', () => {
    process.env.EXPO_PUBLIC_ZENQUOTES_URL = 'https://a.example/q';
    expect(getEnv().zenQuotesUrl).toBe('https://a.example/q');
    process.env.EXPO_PUBLIC_ZENQUOTES_URL = 'https://b.example/q';
    expect(getEnv().zenQuotesUrl).toBe('https://b.example/q');
  });

  it('throws when the variable is unset', () => {
    delete process.env.EXPO_PUBLIC_ZENQUOTES_URL;
    expect(() => getEnv()).toThrow(EnvConfigError);
  });

  it('throws when the variable is not https', () => {
    process.env.EXPO_PUBLIC_ZENQUOTES_URL = 'http://a.example/q';
    expect(() => getEnv()).toThrow(/EXPO_PUBLIC_ZENQUOTES_URL/);
  });
});
