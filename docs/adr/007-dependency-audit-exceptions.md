# 007. Known `yarn audit` exceptions (2026-10-07, updated 2026-12-01)

**Status:** Accepted. Spec: none (release hygiene required by [CLAUDE.md](../../CLAUDE.md): "Run `yarn audit` before release; fix moderate+ or record why not").

## Context

`yarn audit --groups dependencies --level moderate` on 2026-12-01 (after the lockfile refresh in the 2026-12-01 update below) reports 16 instances of 6 advisories in 5 packages (14 moderate, 2 high, 0 critical). A full `yarn audit --level moderate` reports 19 (17 moderate, 2 high): the 3 extra are `minimatch` under `eslint-config-expo` (a dev dependency). None of these can be fixed by us: no patched version is reachable within the ranges the parent packages allow, and every instance sits under `expo`, `expo-router` or `eslint-config-expo`. (On 2026-10-07 it was 15 instances of 4 advisories; `braces` no longer appears.) Owner-pinned libraries and the Expo SDK are not swapped to work around this.

## Decision

Accept these advisories for now and re-check at each release and on each Expo SDK or `expo-router` update.

| Package | Severity | Issue | Path | Exposure |
|---|---|---|---|---|
| `decode-uri-component` | high + moderate | Denial of service on malformed percent-encoding (2 advisories) | `expo-router` > `query-string` | **Only runtime-bundled one.** Reachable through deep-link and URL parsing. A crafted link can at worst cause a failure in the app's own process. |
| `zod` | high | Memory exhaustion validating oversized constrained collections | `@expo/cli` | Build-time tooling only; not in the app bundle. |
| `glob` | moderate | `ignore` patterns lack the `braceExpandMax` limit applied to `pattern` (1250818) | `@expo/config-plugins` | Build-time only (prebuild uses it to find native project files); not in the app bundle. The `ignore` patterns it passes are hard-coded in `@expo/config-plugins` (e.g. `**/@(Carthage|Pods|vendor|node_modules)/**`), not user input. |
| `minimatch` | moderate | DoS via globparts amplification | `@expo/config-plugins`, `@expo/fingerprint`, `@typescript-eslint` (via `eslint-config-expo`) | Build-time / lint-time only; not in the app bundle. |
| `uuid` | moderate | Missing buffer bounds check in v3/v5/v6 when `buf` is provided | `@expo/config-plugins` > `xcode` | Build-time only; not in the app bundle. |

Rationale: no patched version is reachable within the ranges the parent packages allow. Patches exist, but each is outside the parent's range: `decode-uri-component` >=0.5.1 (`query-string` requires `^0.2.2`), `zod` >=4.6.6 (`@expo/cli` requires `^3.25.76`; 3.25.76 is the last 3.x), `glob` >=14.0.6 for 1250818 (`@expo/config-plugins` requires `^13.0.0`), `minimatch` >=11.0.1 (`glob` and `@typescript-eslint/typescript-estree` require `^10.2.2`), `uuid` >=11.1.1 (`xcode` requires `^7.0.3`). None can be installed without overriding. We are waiting on the Expo SDK and `expo-router`. We add no `resolutions` overrides without owner sign-off. Build-time packages run on developer and CI machines against our own trusted inputs, not on user devices.

Mitigation for the runtime one: route params and deep links are already treated as untrusted (see CLAUDE.md, Navigation). Chat accepts no text from a URL.

## Update: Axios added (Daily Inspiration), 2026-11-24

Adding `axios` 1.20.0 brought in `follow-redirects` 1.16.1, which has a **high** advisory (GHSA-mrwp-f3q8-3g9p: sensitive headers can be forwarded across redirects). It is fixed: `follow-redirects` 1.16.3 is within axios's `^1.16.0`, so its `yarn.lock` entry was re-resolved (no `resolutions`, no `package.json` change). Exposure was low anyway: `follow-redirects` is used only by axios's Node `http` adapter, and axios's `react-native`/`browser` field maps that adapter to an empty module, so Metro bundles the XHR adapter instead.

The same lockfile refresh took the in-range patches for advisories that had appeared since 2026-10-07: `node-forge` 1.4.0 → 1.4.4 (`@expo/cli`, `^1.3.3`; clears all 15 `node-forge` advisories, including the one listed here before) and `zod` 4.6.5 → 4.6.7 (`eslint-plugin-react-hooks`, `^3.25.0 || ^4.0.0`). What remains is the table above. Axios is the app's first network call; see [ADR 015](015-http-client-and-third-party-content.md).

## Update: lockfile refresh, 2026-12-01

Before this refresh the dependencies audit reported 23 instances of 8 advisories (18 moderate, 2 high, 3 critical). Two were fixable within range, so their `yarn.lock` entries were re-resolved (no `resolutions`, no `package.json` change):

- `cross-spawn` 7.0.6 → 7.1.2 clears **critical** advisory 1250823 (command injection on Windows when spawning batch files; patched >=7.1.0; 3 instances via `@expo/image-utils` > `@expo/spawn-async`, which requires `^7.0.6`). Exposure was build-time only: `@expo/image-utils` is used by the `expo-splash-screen` config plugin, `@expo/prebuild-config` and `@expo/cli` to generate icons and splash images, never in the app bundle, and only on Windows.
- `glob` 13.0.6 → 13.0.7 clears moderate advisory 1250742 (AbortSignal cancellation bypass; patched >=13.0.7, within `@expo/config-plugins`' `^13.0.0`; 4 instances).

New and not fixable: `glob` 1250818 (patched >=14.0.6, outside `^13.0.0`; 4 instances), now in the table above.

## Consequences

- Release checks will keep showing these advisories; compare against this table and investigate anything new.
- Re-check `decode-uri-component` first when a newer `expo-router` patch ships. If fixed, or if the exposure changes, supersede this ADR with a new one.
- Do not use `resolutions` overrides without owner sign-off, since they can break Expo's pinned tooling.
