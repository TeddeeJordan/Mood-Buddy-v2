import * as SplashScreen from 'expo-splash-screen';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { storage } from '@/services/storage/mmkv';
import { secureStoreMock } from '@/tests/helpers/secureStoreMock';

/**
 * A missing or non-https EXPO_PUBLIC_ZENQUOTES_URL must fail loudly at startup: useAppReadyGate
 * calls getEnv() during render, so the throw reaches AppErrorBoundary, which shows the message
 * (naming the variable, never its value) and hides the splash. Same harness as startupFailure.test.tsx.
 */
jest.mock('expo-sqlite', () => ({
  SQLiteProvider: ({ children }: { children: React.ReactNode }) => children,
  useSQLiteContext: () => ({}),
}));
jest.mock('expo-splash-screen', () => ({
  hide: jest.fn(),
  hideAsync: jest.fn(async () => undefined),
  preventAutoHideAsync: jest.fn(async () => true),
}));

const original = process.env.EXPO_PUBLIC_ZENQUOTES_URL;

beforeEach(() => {
  jest.mocked(SplashScreen.hide).mockClear();
  storage.clearAll();
  secureStoreMock().__resetSecureStore();
});

afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_ZENQUOTES_URL;
  else process.env.EXPO_PUBLIC_ZENQUOTES_URL = original;
});

async function expectBoundaryShowing() {
  const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const result = renderRouter('src/app', { initialUrl: '/' });
  await result;
  await waitFor(() => expect(screen.getByText('Something went wrong')).toBeTruthy());
  const message = screen.getByTestId('router_error_message');
  expect(message).toHaveTextContent(/EXPO_PUBLIC_ZENQUOTES_URL/);
  expect(screen.queryByTestId('app-ready-root')).toBeNull();
  expect(SplashScreen.hide).toHaveBeenCalled();
  errorSpy.mockRestore();
  return message;
}

describe('startup with an invalid environment', () => {
  it('shows the error boundary and hides the splash when the URL is missing', async () => {
    delete process.env.EXPO_PUBLIC_ZENQUOTES_URL;
    await expectBoundaryShowing();
  });

  it('rejects an http URL without echoing it', async () => {
    process.env.EXPO_PUBLIC_ZENQUOTES_URL = 'http://leaky-host.example/api/random';
    const message = await expectBoundaryShowing();
    expect(message).not.toHaveTextContent(/leaky-host/);
  });
});
