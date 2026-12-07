import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

import {
  HTTP_TIMEOUT_MS,
  HttpError,
  httpClient,
  isHttpError,
  rejectInsecureRequest,
  sanitizeHttpError,
} from '@/services/http/httpClient';

function config(url: string): InternalAxiosRequestConfig {
  return { url, headers: new AxiosHeaders({ 'x-api-key': 'sk-secret' }) };
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (e) {
    return e;
  }
  throw new Error('expected a rejection');
}

function expectClean(error: HttpError) {
  const dump = `${error.message} ${JSON.stringify(error)} ${Object.keys(error).join(',')}`;
  expect(dump).not.toContain('sk-secret');
  expect(dump).not.toContain('example.com');
  expect(dump).not.toContain('secret-body');
  expect(Object.keys(error).sort()).toEqual(['code', 'name', 'status']);
  for (const key of ['config', 'request', 'response', 'headers', 'data', 'url']) {
    expect(error).not.toHaveProperty(key);
  }
}

describe('httpClient defaults', () => {
  it('has a 10 s timeout, Accept json and no credentials', () => {
    expect(HTTP_TIMEOUT_MS).toBe(10_000);
    expect(httpClient.defaults.timeout).toBe(10_000);
    expect(httpClient.defaults.headers.Accept).toBe('application/json');
    expect(httpClient.defaults.withCredentials).toBe(false);
  });
});

describe('isHttpError', () => {
  it('recognises only HttpError instances', () => {
    expect(isHttpError(new HttpError(500, 'ERR_BAD_RESPONSE'))).toBe(true);
    expect(isHttpError(new Error('x'))).toBe(false);
    expect(isHttpError({ status: 500 })).toBe(false);
    expect(isHttpError(null)).toBe(false);
  });
});

describe('HttpError', () => {
  it('describes a status without leaking anything else', () => {
    const e = new HttpError(503, 'ERR_BAD_RESPONSE');
    expect(e.name).toBe('HttpError');
    expect(e.message).toBe('HTTP request failed (status 503)');
    expect(e.status).toBe(503);
    expect(e.code).toBe('ERR_BAD_RESPONSE');
  });

  it('describes a code-only failure, and an unknown one', () => {
    expect(new HttpError(undefined, 'ECONNABORTED').message).toBe('HTTP request failed (ECONNABORTED)');
    expect(new HttpError(undefined, undefined).message).toBe('HTTP request failed (unknown)');
  });
});

describe('rejectInsecureRequest', () => {
  it('rejects an http URL with ERR_INSECURE_URL and no URL in the message', () => {
    let thrown: unknown;
    try {
      rejectInsecureRequest(config('http://example.com/x'));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(HttpError);
    expect((thrown as HttpError).code).toBe('ERR_INSECURE_URL');
    expect((thrown as HttpError).status).toBeUndefined();
    expect((thrown as HttpError).message).not.toContain('example.com');
  });

  it('rejects other schemes', () => {
    expect(() => rejectInsecureRequest(config('ftp://example.com/x'))).toThrow(HttpError);
  });

  it('passes an https URL through unchanged, in any case', () => {
    const c = config('https://example.com/x');
    expect(rejectInsecureRequest(c)).toBe(c);
    const upper = config('HTTPS://example.com/x');
    expect(rejectInsecureRequest(upper)).toBe(upper);
  });

  it('rejects a relative URL with no baseURL', () => {
    expect(() => rejectInsecureRequest(config('/x'))).toThrow(HttpError);
    expect(() => rejectInsecureRequest(config('example.com/x'))).toThrow(HttpError);
  });

  it('checks the URL after baseURL is combined', () => {
    const c = config('/x');
    c.baseURL = 'http://example.com';
    expect(() => rejectInsecureRequest(c)).toThrow(HttpError);
  });
});

describe('sanitizeHttpError', () => {
  it('turns an AxiosError with a response into status + code only', async () => {
    const c = config('https://example.com/x?token=abc');
    const axiosError = new AxiosError('Request failed with status code 429', 'ERR_BAD_REQUEST', c, {}, {
      status: 429,
      statusText: 'Too Many',
      headers: {},
      config: c,
      data: 'secret-body',
    });
    const e = (await rejection(sanitizeHttpError(axiosError))) as HttpError;
    expect(e).toBeInstanceOf(HttpError);
    expect(e.status).toBe(429);
    expect(e.code).toBe('ERR_BAD_REQUEST');
    expectClean(e);
    expect(e.message).not.toContain('token');
  });

  it('keeps only the code for a network error without a response', async () => {
    const axiosError = new AxiosError('Network Error', 'ERR_NETWORK', config('https://example.com/x'));
    const e = (await rejection(sanitizeHttpError(axiosError))) as HttpError;
    expect(e.status).toBeUndefined();
    expect(e.code).toBe('ERR_NETWORK');
    expectClean(e);
  });

  it('keeps ECONNABORTED for a timeout', async () => {
    const axiosError = new AxiosError('timeout of 10000ms exceeded', 'ECONNABORTED', config('https://example.com/x'));
    const e = (await rejection(sanitizeHttpError(axiosError))) as HttpError;
    expect(e.code).toBe('ECONNABORTED');
    expect(e.status).toBeUndefined();
  });

  it('keeps ERR_CANCELED for an aborted request', async () => {
    const axiosError = new AxiosError('canceled', AxiosError.ERR_CANCELED, config('https://example.com/x'));
    const e = (await rejection(sanitizeHttpError(axiosError))) as HttpError;
    expect(e.code).toBe('ERR_CANCELED');
  });

  it('passes an HttpError through as the same instance', async () => {
    const original = new HttpError(undefined, 'ERR_INSECURE_URL');
    expect(await rejection(sanitizeHttpError(original))).toBe(original);
  });

  it('replaces a non-Axios error with a blank HttpError and drops its message', async () => {
    const e = (await rejection(sanitizeHttpError(new Error('boom sk-secret')))) as HttpError;
    expect(e).toBeInstanceOf(HttpError);
    expect(e.status).toBeUndefined();
    expect(e.code).toBeUndefined();
    expectClean(e);
    expect(e.message).not.toContain('boom');
  });

  it('handles a non-error value', async () => {
    expect(await rejection(sanitizeHttpError('oops'))).toBeInstanceOf(HttpError);
  });
});

describe('httpClient end to end (custom adapter, no network)', () => {
  const sent: InternalAxiosRequestConfig[] = [];
  const realAdapter = httpClient.defaults.adapter;

  afterEach(() => {
    httpClient.defaults.adapter = realAdapter;
    sent.length = 0;
  });

  it('rejects http before the adapter runs, as a sanitized HttpError', async () => {
    httpClient.defaults.adapter = async (c) => {
      sent.push(c);
      throw new Error('should not be called');
    };
    const e = await rejection(httpClient.get('http://example.com/x'));
    expect(e).toBeInstanceOf(HttpError);
    expect((e as HttpError).code).toBe('ERR_INSECURE_URL');
    expect(sent).toHaveLength(0);
  });

  it('sends an https request with the default headers and returns the data', async () => {
    httpClient.defaults.adapter = async (c) => {
      sent.push(c);
      return { data: [{ ok: true }], status: 200, statusText: 'OK', headers: {}, config: c };
    };
    const res = await httpClient.get('https://example.com/x');
    expect(res.data).toEqual([{ ok: true }]);
    expect(sent[0].timeout).toBe(10_000);
    expect(sent[0].withCredentials).toBe(false);
    expect(sent[0].headers.get('Accept')).toBe('application/json');
  });

  it('sanitizes an adapter failure that carries a response body', async () => {
    httpClient.defaults.adapter = async (c) => {
      throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', c, {}, {
        status: 500,
        statusText: 'x',
        headers: {},
        config: c,
        data: 'secret-body',
      });
    };
    const e = (await rejection(httpClient.get('https://example.com/x'))) as HttpError;
    expect(e).toBeInstanceOf(HttpError);
    expect(e.status).toBe(500);
    expectClean(e);
  });
});
