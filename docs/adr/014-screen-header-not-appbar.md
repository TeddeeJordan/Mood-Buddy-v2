# ADR 014: ScreenHeader is a plain-view header, not Paper's `Appbar.Header`

**Status:** Accepted. Related: [ADR 010](010-font-scale-caps.md) (no header cap, WCAG 1.4.4), [ADR 013](013-live-text-size-relayout.md).

## Context

After the header title cap was removed (ADR 010), a large system text size still clipped the title on iOS only. Cause, from react-native-paper 5.15.3 source: `Appbar` renders the bar inside a `Surface`. On iOS, `SurfaceIOS` moves `height` to an outer view and sets `flex: 1` on the inner row whenever any height is set (even `'auto'`), and Paper always sets one. The bar therefore never grows past `minHeight` (64). Android's `Surface` is a single view and does grow.

## Decision

- `ScreenHeader` (`src/ui/components/ScreenHeader/`) is built from plain views that copy Paper's MD3 small-mode layout: a root view with the background colour, safe-area top inset and left/right inset; a row with `paddingHorizontal: 4` and `minHeight: HEADER_MIN_HEIGHT` (64) and **no `height`**.
- Title: iOS centred, with a 52 trailing spacer when there are no actions (centred only with at most 2 trailing actions); Android left-aligned, with a 12 start margin only in the back variant.
- The title is an uncapped, wrapping `Text` (`titleLarge`, `header` role).
- The buttons are still Paper `Appbar.Action` / `Appbar.BackAction`, which work outside an `Appbar`, with `ICON_BUTTON_TOUCH_TARGET`.
- Do not return to `Appbar.Header` / `Appbar`, and do not give the bar a `height`.

## Consequences

- The header grows with the title at any text size on both platforms.
- The copied layout values (insets, 52 spacer, 12 margin, paddings) can drift from Paper. Re-check them on every react-native-paper upgrade.
- We own the header layout and no longer get Paper header changes automatically.

## Amendment (Dashboard feature): stacked title

Device QA found "Dashboard" breaking mid-word at iOS AX4/AX5 ("Dashboar / d", "Dashbo / ard"): titleLarge is about 69 to 79pt there, so "Dashboard" is about 322 to 364pt wide, but the inline title column on a 402pt phone is 402 − 8 (row padding) − 52 (menu action) − 52 (spacer) ≈ 290pt. No inline layout can fit it: the screen itself is 375 to 402pt.

- When the title's `onTextLayout` lines show a word broken mid-word (`hasMidWordBreak`, `src/utils/textLayout.ts`: a line other than the last that does not end in whitespace or a hyphen), `ScreenHeader` stacks: the bar row keeps the actions (leading action, flexible space, trailing actions) and the title moves below at the full header width (no side padding when centred, 4 when left-aligned), like an iOS large title. "Dashboard" at AX5 (≈ 364pt) then fits a 375pt phone with about 11pt to spare; "Settings" (≈ 271pt) also stacks on a 375pt phone at AX5.
- The decision is kept for the current title, font scale, window width, insets, variant and action count, and the title is laid out inline again when any of them changes. The first frame after such a change can show the broken title before it stacks.
- **Device-verified** (iOS simulator QA, Dashboard round): live text-size changes AX5 → AX1 → AX5 and AX5 → Default re-layout correctly (stacked at AX5, inline again at AX1 and Default), with 1 to 3 s of stale layout after each change. No change needed to the per-layout-key decision.
- No shrink-to-fit (`adjustsFontSizeToFit`) and no cap: both shrink text below the system size, which ADR 010 treats as a cap needing an owner decision. A single word wider than the whole screen at the chosen size would still break; that would be an owner decision.
