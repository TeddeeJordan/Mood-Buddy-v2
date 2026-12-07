# ADR 015: HTTP client and third-party quote content

**Status:** Accepted. Spec: D21, D23, SPEC §6.3. Related: [ADR 002](002-state-and-storage-stack.md), [ADR 009](009-env-files-policy.md).

## Context

The Daily Inspiration card on Profile is the app's first network call, and the first use of Axios (owner-chosen in D23). The AI chat will add a second call later, with an API key in a header. The ZenQuotes response is third-party text we do not control, and Axios errors normally carry the URL, headers and bodies, which would later include the key.

## Decision

- **One Axios instance** (`httpClient`, `src/services/http/httpClient.ts`): 10 s timeout, no credentials. Only `src/services/**` may import `axios` (ESLint); screens and components use TanStack Query hooks over typed service functions. Services pass absolute URLs from `getEnv()`.
- **HTTPS only:** a request interceptor rejects any non-`https://` URL with `ERR_INSECURE_URL`. `getEnv()` also rejects a non-https URL at startup.
- **Sanitized errors:** a response-error interceptor replaces every failure with `HttpError`, which carries only `status` and the Axios `code`. Never the URL, query, headers, or request or response body. This is built now so the later Anthropic `x-api-key` cannot leak through an error or log.
- **Third-party text is untrusted:** the service validates the response (`[{ q, a }]`, non-empty trimmed strings, capped at 500 code points with an ellipsis). A response whose author is "zenquotes.io" is treated as the free tier's rate-limit pseudo-quote and rejected (behaviour **unverified** against ZenQuotes docs). The text is rendered only as plain `Text`: never a link, markup or WebView.
- **Bare GET:** the quote request has no parameters and no user data.
- **No automatic retries** (`retry: 0`): the free tier allows 5 requests per 30 s per IP (unverified), so the card's Try again button replaces retries.
- Axios 1.20.0 uses the XHR adapter on React Native.

## Consequences

- Every future service gets the same timeout, HTTPS check and safe errors. Services map `HttpError` to user-facing copy; raw Axios errors must never be logged or rethrown.
- The generic error hides useful debugging detail (URL, response body). Add a safe field to `HttpError` deliberately if one is needed.
- The Anthropic service will need a longer timeout or a per-request override; the 10 s default suits the quote.
- Open owner questions about ZenQuotes terms (attribution as a link, personal non-commercial use) are listed in [ARCHITECTURE](../ARCHITECTURE.md#profile-feature) and the SPEC verification log; they are not decided here.
