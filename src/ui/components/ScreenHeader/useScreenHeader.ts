import { useState } from 'react';
import { type NativeSyntheticEvent, Platform, type TextLayoutEventData, useWindowDimensions } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { DrawerActions } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasMidWordBreak } from '@/utils/textLayout';

import type { ScreenHeaderLayout, ScreenHeaderProps } from './ScreenHeader.props';

/**
 * Most trailing actions that still keep the iOS title centred (Paper's `center-aligned` rule:
 * fewer than 3 trailing items).
 */
const MAX_TRAILING_ACTIONS_CENTRED = 2;

/**
 * Header actions and layout. The drawer action bubbles up from the tab screen to the parent Drawer.
 *
 * Layout mirrors Paper 5.15.3 `Appbar.Header` (see ScreenHeader.props.ts): safe-area top inset as
 * padding, the larger horizontal inset on both sides, iOS `center-aligned` / Android `small` title.
 *
 * **Stacked layout.** At the largest text sizes a one-word title can be wider than the space between
 * the actions (e.g. "Dashboard" at iOS AX4/AX5), and the line breaker then splits the word
 * ("Dashboar" / "d"). When the title's laid-out lines show such a break (`hasMidWordBreak`), the
 * header switches to a stacked layout: the actions on their own row, the title below at full width
 * (like an iOS large title). The decision is kept for the current title, font scale, window width
 * and actions, and re-measured in the inline layout when any of them changes. No font-size cap.
 */
export function useScreenHeader({
  title,
  variant = 'menu',
  actions,
}: Pick<ScreenHeaderProps, 'title' | 'variant' | 'actions'>) {
  const navigation = useNavigation();
  const { top, left, right } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const openDrawer = () => navigation.dispatch(DrawerActions.openDrawer());
  const goBack = () => router.back();

  const trailingCount = actions?.length ?? 0;
  const centerTitle = Platform.OS === 'ios' && trailingCount <= MAX_TRAILING_ACTIONS_CENTRED;
  const layout: ScreenHeaderLayout = {
    insetTop: top,
    insetHorizontal: Math.max(left, right),
    centerTitle,
    // Paper adds a 12 margin before a left-aligned title only when it is the first item after the
    // back action (the `back` variant); after the menu action it has none.
    titleInsetStart: !centerTitle && variant === 'back' ? 12 : 0,
  };
  // Paper balances a centred title with an action-sized spacer when there is no trailing action.
  const showTrailingSpacer = centerTitle && trailingCount === 0;

  // The layout inputs the stacked decision was made for; a change re-measures inline.
  const layoutKey = `${title}|${fontScale}|${width}|${left}|${right}|${variant}|${trailingCount}`;
  const [stackedFor, setStackedFor] = useState<string | null>(null);
  const stacked = stackedFor === layoutKey;

  const onTitleTextLayout = (event: NativeSyntheticEvent<TextLayoutEventData>) => {
    if (!stacked && hasMidWordBreak(event.nativeEvent.lines)) setStackedFor(layoutKey);
  };

  return { openDrawer, goBack, layout, showTrailingSpacer, stacked, onTitleTextLayout };
}
