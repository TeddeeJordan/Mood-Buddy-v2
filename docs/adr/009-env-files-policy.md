# ADR 009: Environment files policy

**Status:** Accepted

## Context

The Axios feature introduced the first environment variable (`EXPO_PUBLIC_ZENQUOTES_URL`). Expo bundles every `EXPO_PUBLIC_*` value into the app, so these values are public. We need a rule for what is committed and how builds get values.

## Decision

- Only `.env.example` is committed. It holds placeholders or documented public defaults.
- `.env` is git-ignored. Each developer copies `.env.example` to `.env`.
- EAS builds use EAS environment variables, not a committed `.env`.
- Only public `EXPO_PUBLIC_*` values; no secrets. They are read once in `src/constants/env.ts`.

## Consequences

- No secret can leak through a committed env file, and the example file documents every variable.
- A new developer must copy the file before the first run, and every new variable must be added to `.env.example` and to the EAS environments.
- `.env.example` now exists (added with the Axios / Daily Inspiration feature) and lists `EXPO_PUBLIC_ZENQUOTES_URL`.
- `src/constants/env.ts` validates the values (https only) and `getEnv()` runs at startup, so a missing `.env` fails loudly instead of building a silently broken app. Values are inlined at bundle time: restart Metro with `-c` after editing `.env`.
