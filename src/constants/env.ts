/**
 * The app's environment config, read once here and nowhere else (CLAUDE.md → Storage and security).
 *
 * Only public `EXPO_PUBLIC_*` values: Expo inlines them into the JS bundle, so anyone with the app
 * can read them. Never put a secret here. Each variable must be read with a static
 * `process.env.EXPO_PUBLIC_NAME` expression; dynamic access (`process.env[key]`) is not inlined and
 * is `undefined` in a build.
 */

export interface AppEnv {
  /** ZenQuotes random-quote endpoint (Daily Inspiration, D21). */
  zenQuotesUrl: string;
}

/** Raw values as read from the bundle; exported for tests. */
export interface RawEnv {
  EXPO_PUBLIC_ZENQUOTES_URL: string | undefined;
}

export class EnvConfigError extends Error {
  constructor(variable: keyof RawEnv) {
    // Names the variable, never its value.
    super(
      `${variable} is missing or is not an https:// URL. Copy .env.example to .env (or set it in the EAS environment) and restart the dev server.`,
    );
    this.name = 'EnvConfigError';
  }
}

const HTTPS_PREFIX = 'https://';

function requireHttpsUrl(variable: keyof RawEnv, value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (
    trimmed.length <= HTTPS_PREFIX.length ||
    !trimmed.toLowerCase().startsWith(HTTPS_PREFIX) ||
    /\s/.test(trimmed)
  ) {
    throw new EnvConfigError(variable);
  }
  return trimmed;
}

/** Validates raw values. Pure, so tests can pass any input. Throws EnvConfigError. */
export function parseEnv(raw: RawEnv): AppEnv {
  return {
    zenQuotesUrl: requireHttpsUrl('EXPO_PUBLIC_ZENQUOTES_URL', raw.EXPO_PUBLIC_ZENQUOTES_URL),
  };
}

/**
 * The validated env. Throws EnvConfigError when a value is missing or invalid. Called during
 * startup render (useAppReadyGate) so the error reaches AppErrorBoundary, and by each service
 * before it uses a value. Never call it at module scope: a throw at import time happens before
 * the error boundary mounts, leaving the user on the splash screen.
 */
export function getEnv(): AppEnv {
  return parseEnv({
    // Static access: required for Expo's inlining.
    EXPO_PUBLIC_ZENQUOTES_URL: process.env.EXPO_PUBLIC_ZENQUOTES_URL,
  });
}
