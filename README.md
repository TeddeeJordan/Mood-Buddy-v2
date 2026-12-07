# Mood Buddy v2

A rewrite of Mood Buddy, a private mood journal for iPhone and Android phones. You log mood,
stress and anxiety; the data stays on the device in SQLite.

**Status:** early. The app shell (navigation, theme, storage, database schema and
startup), the Home check-in and Profile (bio, photo and the Daily Inspiration quote) are built; the other screens are placeholders. Feature work follows [docs/SPEC.md](docs/SPEC.md).

## Requirements

- Node.js 22.13 or later (tests use the built-in `node:sqlite`)
- Yarn 1 (the repo uses `yarn.lock`)
- A **development build** on a simulator, emulator or device. Expo Go is not supported, because
  the app uses native modules Expo Go doesn't include (MMKV / Nitro).

## Getting started

```bash
yarn                       # install dependencies
cp .env.example .env       # public config (the quote URL); .env is git-ignored
npx expo run:ios           # or: npx expo run:android — builds and installs a development build
npx expo start             # start the dev server for an installed development build
```

The app refuses to start without a valid `.env` (it shows an error naming the missing variable).
After changing `.env`, restart the dev server with a cleared cache: `npx expo start -c`. EAS builds
take these values from EAS environment variables, not from a file.

Cloud development builds: `npx eas-cli@latest build --profile development` (profiles in `eas.json`).

Add dependencies only with `npx expo install <package>`.

## Scripts

| Script | What it does |
|---|---|
| `yarn lint` | ESLint (`expo lint`) |
| `yarn typecheck` | `tsc --noEmit` |
| `yarn test` | Jest |
| `yarn test:coverage` | Jest with coverage thresholds |
| `yarn test:tz` | The whole suite in `Asia/Kolkata` and `America/Los_Angeles` |
| `yarn run check` | lint + typecheck + coverage + time-zone runs (the done-gate). Use `run`: bare `yarn check` is Yarn's built-in lockfile check. |

## Docs

- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md): getting started, done-gate and how decisions are recorded
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): folder map, startup sequence, environment variables, HTTP layer, state placement, adding a screen
- [docs/adr/](docs/adr/README.md): architecture decision records
- [docs/SPEC.md](docs/SPEC.md): product spec and decisions (D1 to D50)
- [CHANGELOG.md](CHANGELOG.md): release notes
- [CLAUDE.md](CLAUDE.md): project conventions
- [AGENTS.md](AGENTS.md): Expo version rules and commands

## Privacy

There are no accounts, no analytics and no backend. Your data stays on the device.

- **No backups.** The app's data is excluded from OS backups on both platforms. On Android, app
  backup is turned off. On iOS, the app marks its data folders as excluded from iCloud and computer
  backups each time it starts. The API key is stored in the device's secure storage and never moves
  to another device.
- **What that means for you:** your entries are lost if you change phones, restore a phone from a
  backup, or delete and reinstall the app. Use **Export my data** (CSV of your entries) to keep a
  copy, and **Delete all my data** to erase everything. Both are planned features (SPEC D14, D30).
- **Profile photo:** chosen with the phone's own photo picker, so the app asks for no photo or camera
  permission. The photo is copied into the app's data folder on your device and stays there
  ([ADR 011](docs/adr/011-profile-photo-storage.md)). The copy keeps whatever metadata the picked file had
  (for example location); the app does not strip it.
- **Network:** the app's only network call today is the Daily Inspiration quote on Profile, from
  [ZenQuotes.io](https://zenquotes.io/). It is a plain request for a random quote, made at most once a
  day, and it sends none of your data (no entries, bio, photo or identifiers beyond what any web
  request carries, such as your IP address). Only the last quote is saved on the device so it can be
  shown when you are offline. Planned (not built yet): an optional AI chat that calls the Anthropic
  API with a key you supply. Together these will be the only network calls.

Details: [ADR 006](docs/adr/006-no-backup.md).
