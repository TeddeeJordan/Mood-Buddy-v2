import type { screen } from '@testing-library/react-native';
import { StyleSheet, type TextStyle } from 'react-native';

import { TEXT_ROUNDING_GUARD } from '@/constants/textScaling';

type TestInstance = ReturnType<typeof screen.getByText>;

export interface WrappingTextOptions {
  /** Bottom padding the component adds on top of the guard (default 0). */
  extraBottom?: number;
  /** Expect the iOS pixel-rounding guard in the bottom padding (default true). */
  roundingGuard?: boolean;
}

/**
 * Asserts the Text-scaling rules for a text that must wrap at large sizes (CLAUDE.md → Theme and
 * accessibility): no line limit, no shrink-to-fit, no font-scale cap, no fixed height, and (unless
 * `roundingGuard: false`) the iOS pixel-rounding guard as bottom padding (TEXT_ROUNDING_GUARD,
 * ADR 016). With `roundingGuard: false` the bottom padding must equal `extraBottom` (or be unset
 * when that is 0).
 */
export function expectWrappingText(
  text: TestInstance,
  { extraBottom = 0, roundingGuard = true }: WrappingTextOptions = {},
): void {
  expect(text.props.numberOfLines).toBeUndefined();
  expect(text.props.adjustsFontSizeToFit).toBeFalsy();
  expect(text.props.maxFontSizeMultiplier).toBeUndefined();
  const style = StyleSheet.flatten(text.props.style) as TextStyle;
  expect(style.height).toBeUndefined();
  expect(style.maxHeight).toBeUndefined();
  if (roundingGuard) {
    expect(style.paddingBottom).toBe(extraBottom + TEXT_ROUNDING_GUARD);
  } else {
    expect(style.paddingBottom ?? 0).toBe(extraBottom);
  }
}
