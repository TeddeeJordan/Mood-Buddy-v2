import { create, isAxiosError, type InternalAxiosRequestConfig } from 'axios';

/** Per-request timeout. */
export const HTTP_TIMEOUT_MS = 10_000;

/**
 * The only error the shared client ever rejects with. It carries the HTTP status and Axios error
 * code only: never the URL, query, headers (the future Anthropic `x-api-key`), request or response
 * body, so it is safe to log or show. Services map it to user-facing copy.
 */
export class HttpError extends Error {
  /** HTTP status when the server answered; undefined for network errors, timeouts and aborts. */
  readonly status: number | undefined;
  /** Axios error code, e.g. `ECONNABORTED`, `ERR_NETWORK`, `ERR_CANCELED`, `ERR_INSECURE_URL`. */
  readonly code: string | undefined;

  constructor(status: number | undefined, code: string | undefined) {
    super(status !== undefined ? `HTTP request failed (status ${status})` : `HTTP request failed (${code ?? 'unknown'})`);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}

const HTTPS_PREFIX = 'https://';

/** Request interceptor: only https:// URLs leave the app (SPEC §6.3, CLAUDE.md). */
export function rejectInsecureRequest(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  const fullUrl = httpClient.getUri(config);
  if (!fullUrl.toLowerCase().startsWith(HTTPS_PREFIX)) {
    throw new HttpError(undefined, 'ERR_INSECURE_URL');
  }
  return config;
}

/** Response-error interceptor: replaces any error with a sanitized HttpError. */
export function sanitizeHttpError(error: unknown): Promise<never> {
  if (isHttpError(error)) return Promise.reject(error);
  if (isAxiosError(error)) {
    return Promise.reject(new HttpError(error.response?.status, error.code));
  }
  return Promise.reject(new HttpError(undefined, undefined));
}

/**
 * The single Axios instance (SPEC §6.3, D23). Services pass absolute URLs (there are two hosts:
 * ZenQuotes now, Anthropic later). Only `src/services/**` may import axios (ESLint-enforced);
 * components and screens use TanStack Query hooks over typed service functions.
 */
export const httpClient = create({
  timeout: HTTP_TIMEOUT_MS,
  headers: { Accept: 'application/json' },
  // Never send cookies or other credentials.
  withCredentials: false,
});

// A request interceptor that throws rejects the request before it is sent; the response-error
// interceptor below then sanitizes it like any other failure.
httpClient.interceptors.request.use(rejectInsecureRequest);
httpClient.interceptors.response.use(undefined, sanitizeHttpError);
