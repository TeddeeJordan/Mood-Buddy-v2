import { getEnv } from '@/constants/env';
import { httpClient } from '@/services/http/httpClient';

/** A validated quote. Untrusted third-party text: render only as plain `<Text>`. */
export interface Quote {
  q: string;
  a: string;
}

/** Longest quote or author kept, in characters (code points). Longer text is cut with an ellipsis. */
export const QUOTE_MAX_LENGTH = 500;

/** The response did not have the expected `[{ q, a }]` shape. Carries no response content. */
export class QuoteResponseError extends Error {
  constructor() {
    super('Unexpected ZenQuotes response');
    this.name = 'QuoteResponseError';
  }
}

/**
 * The free tier answers 200 with a pseudo-quote authored by "zenquotes.io" when the rate limit
 * (5 requests / 30 s per IP) is hit. That is an error, not a quote, and must not be cached.
 */
const SERVICE_AUTHOR = 'zenquotes.io';

/**
 * True for the service's own pseudo-quote (author "zenquotes.io", any case). Checked on every
 * fresh response and again on the cached quote, so one can never be shown from either.
 */
export function isServicePseudoQuote(quote: Quote): boolean {
  return quote.a.toLowerCase() === SERVICE_AUTHOR;
}

/**
 * Bidi embedding/override/isolate controls (U+202A–202E, U+2066–2069) and C0/C1 control
 * characters other than whitespace: removed, so third-party text can't reorder or hide what is
 * shown around it. Whitespace controls (tab, newline …) are left for the whitespace collapse.
 */
const UNSAFE_CHARS = /[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;

/** Removes unsafe characters, collapses whitespace runs to one space and trims. */
function sanitizeText(value: string): string {
  return value.replace(UNSAFE_CHARS, '').replace(/\s+/g, ' ').trim();
}

/** Trims and caps by code points, so a surrogate pair (emoji) is never split. */
function capText(value: string): string {
  const chars = Array.from(value);
  if (chars.length <= QUOTE_MAX_LENGTH) return value;
  return `${chars
    .slice(0, QUOTE_MAX_LENGTH - 1)
    .join('')
    .trimEnd()}…`;
}

/**
 * Validates and normalizes one quote: sanitizes (see `sanitizeText`), then caps by code points.
 * Returns null for anything that is not two strings that are non-empty after sanitizing.
 */
export function normalizeQuote(value: unknown): Quote | null {
  if (typeof value !== 'object' || value === null) return null;
  const { q, a } = value as Record<string, unknown>;
  if (typeof q !== 'string' || typeof a !== 'string') return null;
  const quote = sanitizeText(q);
  const author = sanitizeText(a);
  if (quote.length === 0 || author.length === 0) return null;
  return { q: capText(quote), a: capText(author) };
}

/** Parses a `/api/random` body: `[{ q: string, a: string, ... }]`. Anything else throws. */
export function parseRandomQuoteResponse(data: unknown): Quote {
  if (!Array.isArray(data) || data.length === 0) throw new QuoteResponseError();
  const quote = normalizeQuote(data[0]);
  if (quote === null || isServicePseudoQuote(quote)) throw new QuoteResponseError();
  return quote;
}

/**
 * One random quote from ZenQuotes. Sends no parameters and no user data. Rejects with a sanitized
 * HttpError (network/HTTP failure) or QuoteResponseError (bad body).
 */
export async function fetchRandomQuote(signal?: AbortSignal): Promise<Quote> {
  const { zenQuotesUrl } = getEnv();
  // `json` with silent parsing: a non-JSON body arrives as a string and fails validation.
  const response = await httpClient.get<unknown>(zenQuotesUrl, { signal, responseType: 'json' });
  return parseRandomQuoteResponse(response.data);
}
