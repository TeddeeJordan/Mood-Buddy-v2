/**
 * Keeps suites off the network. ZenQuotes' free tier allows 5 requests / 30 s, so any test that
 * renders the Daily Inspiration card (ProfileScreen, the route tree) must mock the service:
 *
 *   jest.mock('@/services/zenquotes/zenQuotesService', () =>
 *     require('@/tests/helpers/zenQuotesMock').zenQuotesServiceMock());
 *
 * then call `fetchRandomQuote` mocks per test (`mockedFetchRandomQuote()` resolves a quote by default).
 */
import type { Quote } from '@/services/zenquotes/zenQuotesService';

export const TEST_QUOTE: Quote = { q: 'Begin anywhere.', a: 'John Cage' };

/** Module factory: the real parsing helpers, with `fetchRandomQuote` replaced by a jest.fn. */
export function zenQuotesServiceMock() {
  return {
    ...jest.requireActual<typeof import('@/services/zenquotes/zenQuotesService')>('@/services/zenquotes/zenQuotesService'),
    fetchRandomQuote: jest.fn(),
  };
}

/** Resets the mocked `fetchRandomQuote` to resolve `quote` (default TEST_QUOTE). */
export function resetFetchRandomQuote(
  fetchRandomQuote: unknown,
  quote: Quote = TEST_QUOTE,
): jest.Mock<Promise<Quote>, [AbortSignal?]> {
  const mock = fetchRandomQuote as jest.Mock<Promise<Quote>, [AbortSignal?]>;
  mock.mockReset();
  mock.mockResolvedValue(quote);
  return mock;
}
