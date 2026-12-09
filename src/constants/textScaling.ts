/**
 * Text scaling (WCAG 1.4.4). See CLAUDE.md → Theme and accessibility.
 */

/**
 * `maxFontSizeMultiplier` value that removes any cap, so text follows the system size fully.
 * Must be 0 (or null), never `undefined`: react-native-paper 5.15.3 `HelperText` and `TextInput`
 * default it with `const { maxFontSizeMultiplier = 1.5 } = rest`, and `undefined` triggers that
 * default. Re-check those defaults whenever react-native-paper is upgraded.
 */
export const UNCAPPED_FONT_SCALE = 0;

/**
 * After a live font-scale change, the text re-layout pass runs once when the change reaches JS
 * and once more after this delay, so at least one pass lands after the native side has applied
 * the new scale to the surface (Android re-measures it on the next frame after the config
 * change, which can arrive before or after the JS event). See `useFontScaleRelayoutPass`.
 */
export const FONT_SCALE_RELAYOUT_DELAY_MS = 500;

/**
 * Bottom padding (pt) for wrapping Paper `Text` on the Dashboard screen, cards and RangeSelector
 * (iOS pixel-rounding guard, ADR 016). Observed on a simulator at AX4: a two-line text box came out
 * one pixel shorter than its measured text (100.333 < 100.576), so TextKit, with RN's
 * `NSLineBreakByClipping`, drew the string as one clipped line ("Taller bar = more stre"). The most
 * likely mechanism (consistent with the measured native frames, not proven in Yoga's source): RN
 * iOS ceils the measured height to the pixel grid (100.576 → 302/3 = 100.667) but stores it as a
 * float32 just below that value (100.66666412), so Yoga treats it as on-grid and floors the bottom
 * edge, while float noise in the absolute top (deep in a long ScrollView) rounds the top up. A
 * fractional padding makes the box height off-grid, so Yoga ceils the bottom edge instead and the
 * content box is never shorter than the measurement. Correctness only needs `guard × scale` to be
 * off the pixel grid on 2x and 3x; the ≤ 1px upper bound is a design limit that keeps the added
 * space tiny (`isPixelRoundingGuardSafe`). Not a size cap: the text itself is unchanged.
 */
export const TEXT_ROUNDING_GUARD = 0.25;
