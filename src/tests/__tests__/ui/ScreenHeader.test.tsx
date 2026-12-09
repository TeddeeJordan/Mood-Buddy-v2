import { act, fireEvent, screen } from '@testing-library/react-native';
import { Dimensions, Platform, StyleSheet } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ICON_BUTTON_TOUCH_TARGET, MIN_TOUCH_TARGET } from '@/constants/touchTarget';
import { iconButtonContainerStyle } from '@/tests/helpers/touchTarget';
import { renderWithProviders } from '@/tests/helpers/renderWithProviders';
import { HEADER_MIN_HEIGHT, HEADER_TRAILING_SPACER_WIDTH } from '@/ui/components/ScreenHeader/ScreenHeader.props';
import { ScreenHeader } from '@/ui/components/ScreenHeader/ScreenHeader';

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useNavigation: jest.fn(),
  router: { navigate: jest.fn(), back: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: jest.fn(),
}));

jest.mock('expo-router/react-navigation', () => ({
  ...jest.requireActual('expo-router/react-navigation'),
  DrawerActions: { openDrawer: jest.fn(() => ({ type: 'OPEN_DRAWER' })) },
}));

type Style = Record<string, unknown>;
const originalOS = Platform.OS;

function setOS(os: typeof Platform.OS) {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
}

/** Flattened styles of the node and all its ancestors, innermost first. */
function ancestorStyles(node: ReturnType<typeof screen.getByText>): Style[] {
  const styles: Style[] = [];
  for (let n: typeof node | null = node; n; n = n.parent) {
    styles.push((StyleSheet.flatten(n.props.style) ?? {}) as Style);
  }
  return styles;
}

function titleContainerStyle(): Style {
  return ancestorStyles(screen.getByText('Title')).find((style) => style.flex === 1) ?? {};
}

/** Widths of the direct children of the bar row (the node carrying minHeight). */
function barChildWidths(): unknown[] {
  let node: ReturnType<typeof screen.getByText> | null = screen.getByText('Title');
  while (node && StyleSheet.flatten(node.props.style)?.minHeight !== HEADER_MIN_HEIGHT) node = node.parent;
  return (node?.children ?? []).map((c) => (typeof c === 'string' ? undefined : StyleSheet.flatten(c.props.style)?.width));
}

const twoActions = [
  { icon: 'close', accessibilityLabel: 'Cancel editing', onPress: jest.fn() },
  { icon: 'check', accessibilityLabel: 'Save profile', onPress: jest.fn() },
];
const threeActions = [...twoActions, { icon: 'pencil', accessibilityLabel: 'Edit profile', onPress: jest.fn() }];

describe('ScreenHeader', () => {
  const dispatch = jest.fn();

  afterEach(() => setOS(originalOS));

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 47, left: 0, right: 0, bottom: 34 });
    jest.mocked(useNavigation).mockReturnValue({ dispatch } as unknown as ReturnType<typeof useNavigation>);
  });

  it('defaults to the menu variant: shows the title and an "Open menu" button, no back button', async () => {
    await renderWithProviders(<ScreenHeader title="Home" />);
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByLabelText('Open menu')).toBeTruthy();
    expect(screen.queryByLabelText('Go back')).toBeNull();
  });

  it('does not cap the title font scaling (it follows the system text size)', async () => {
    await renderWithProviders(<ScreenHeader title="Home" />);
    // Neither the old 1.5 cap nor an accidental 0: undefined leaves RN's default (uncapped).
    expect(screen.getByText('Home').props.maxFontSizeMultiplier).toBeUndefined();
  });

  it('marks the title as a header for screen readers', async () => {
    await renderWithProviders(<ScreenHeader title="Home" />);
    expect(screen.getByRole('header', { name: 'Home' })).toBeTruthy();
  });

  it('lets the bar grow with the title: a 64 minimum and no fixed height', async () => {
    await renderWithProviders(<ScreenHeader title="Home" />);
    const styles = ancestorStyles(screen.getByText('Home'));
    expect(styles.some((style) => style.minHeight === HEADER_MIN_HEIGHT)).toBe(true);
    expect(styles.some((style) => typeof style.height === 'number' && style.height === 64)).toBe(false);
    expect(styles.some((style) => style.height !== undefined)).toBe(false);
    expect(HEADER_MIN_HEIGHT).toBe(64);
  });

  describe('layout per platform', () => {
    it('iOS: centres the title and balances it with a trailing spacer when there are no actions', async () => {
      setOS('ios');
      await renderWithProviders(<ScreenHeader title="Title" />);
      expect(StyleSheet.flatten(screen.getByText('Title').props.style)).toMatchObject({ textAlign: 'center' });
      expect(titleContainerStyle()).toMatchObject({ alignItems: 'center', marginStart: 0 });
      expect(barChildWidths()).toContain(HEADER_TRAILING_SPACER_WIDTH);
      expect(HEADER_TRAILING_SPACER_WIDTH).toBe(52);
    });

    it('iOS: keeps the title centred with one or two actions but without the spacer', async () => {
      setOS('ios');
      await renderWithProviders(<ScreenHeader title="Title" actions={twoActions} />);
      expect(StyleSheet.flatten(screen.getByText('Title').props.style)).toMatchObject({ textAlign: 'center' });
      expect(barChildWidths()).not.toContain(HEADER_TRAILING_SPACER_WIDTH);
    });

    it('iOS: has no spacer with exactly one action', async () => {
      setOS('ios');
      await renderWithProviders(<ScreenHeader title="Title" actions={twoActions.slice(0, 1)} />);
      expect(StyleSheet.flatten(screen.getByText('Title').props.style)).toMatchObject({ textAlign: 'center' });
      expect(barChildWidths()).not.toContain(HEADER_TRAILING_SPACER_WIDTH);
    });

    it('iOS: left-aligns the title with three or more actions', async () => {
      setOS('ios');
      await renderWithProviders(<ScreenHeader title="Title" actions={threeActions} />);
      expect(StyleSheet.flatten(screen.getByText('Title').props.style)).toMatchObject({ textAlign: 'left' });
      expect(titleContainerStyle()).toMatchObject({ alignItems: 'stretch' });
    });

    it('Android: left-aligns the title with no start margin in the menu variant and no spacer', async () => {
      setOS('android');
      await renderWithProviders(<ScreenHeader title="Title" />);
      expect(StyleSheet.flatten(screen.getByText('Title').props.style)).toMatchObject({ textAlign: 'left' });
      expect(titleContainerStyle()).toMatchObject({ alignItems: 'stretch', marginStart: 0 });
      expect(barChildWidths()).not.toContain(HEADER_TRAILING_SPACER_WIDTH);
    });

    it('Android: adds a 12 start margin only in the back variant', async () => {
      setOS('android');
      await renderWithProviders(<ScreenHeader title="Title" variant="back" />);
      expect(titleContainerStyle()).toMatchObject({ marginStart: 12 });
    });

    it('iOS: has no start margin in the back variant (title is centred)', async () => {
      setOS('ios');
      await renderWithProviders(<ScreenHeader title="Title" variant="back" />);
      expect(titleContainerStyle()).toMatchObject({ marginStart: 0 });
    });
  });

  describe('safe area', () => {
    it('pads the top by the inset and both sides by the larger horizontal inset', async () => {
      jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 30, left: 10, right: 20, bottom: 0 });
      await renderWithProviders(<ScreenHeader title="Title" />);
      const styles = ancestorStyles(screen.getByText('Title'));
      expect(styles.some((s) => s.paddingTop === 30 && s.paddingHorizontal === 20)).toBe(true);
    });

    it('uses the left inset when it is the larger one', async () => {
      jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 0, left: 44, right: 0, bottom: 0 });
      await renderWithProviders(<ScreenHeader title="Title" />);
      expect(ancestorStyles(screen.getByText('Title')).some((s) => s.paddingHorizontal === 44)).toBe(true);
    });
  });

  describe('actions', () => {
    it('renders no trailing buttons without actions', async () => {
      await renderWithProviders(<ScreenHeader title="Home" />);
      expect(screen.getAllByRole('button')).toHaveLength(1);
    });

    it('renders each action as a labelled button after the title, in order', async () => {
      await renderWithProviders(
        <ScreenHeader
          title="Profile"
          actions={[
            { icon: 'close', accessibilityLabel: 'Cancel editing', onPress: jest.fn() },
            { icon: 'check', accessibilityLabel: 'Save profile', onPress: jest.fn() },
          ]}
        />,
      );
      const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
      expect(labels).toEqual(['Open menu', 'Cancel editing', 'Save profile']);
    });

    it('calls onPress of the pressed action only', async () => {
      const cancel = jest.fn();
      const save = jest.fn();
      await renderWithProviders(
        <ScreenHeader
          title="Profile"
          actions={[
            { icon: 'close', accessibilityLabel: 'Cancel editing', onPress: cancel },
            { icon: 'check', accessibilityLabel: 'Save profile', onPress: save },
          ]}
        />,
      );
      await fireEvent.press(screen.getByLabelText('Save profile'));
      expect(save).toHaveBeenCalledTimes(1);
      expect(cancel).not.toHaveBeenCalled();
    });

    it('gives actions a container of at least the minimum touch target', async () => {
      await renderWithProviders(
        <ScreenHeader title="Profile" actions={[{ icon: 'pencil', accessibilityLabel: 'Edit profile', onPress: jest.fn() }]} />,
      );
      const style = iconButtonContainerStyle(screen.getByLabelText('Edit profile'));
      expect(style.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      expect(style.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    });

    it('exposes disabled as accessibility state and blocks presses', async () => {
      const onPress = jest.fn();
      await renderWithProviders(
        <ScreenHeader
          title="Profile"
          actions={[{ icon: 'pencil', accessibilityLabel: 'Edit profile', onPress, disabled: true }]}
        />,
      );
      expect(screen.getByLabelText('Edit profile').props.accessibilityState).toMatchObject({ disabled: true });
      await fireEvent.press(screen.getByLabelText('Edit profile'));
      expect(onPress).not.toHaveBeenCalled();
    });

    it('is enabled by default', async () => {
      await renderWithProviders(
        <ScreenHeader title="Profile" actions={[{ icon: 'pencil', accessibilityLabel: 'Edit profile', onPress: jest.fn() }]} />,
      );
      expect(screen.getByLabelText('Edit profile').props.accessibilityState?.disabled).toBeFalsy();
    });

    it('forwards the ref of an action to its button', async () => {
      const ref = { current: null } as { current: unknown };
      await renderWithProviders(
        <ScreenHeader
          title="Profile"
          actions={[{ icon: 'pencil', accessibilityLabel: 'Edit profile', onPress: jest.fn(), ref: ref as never }]}
        />,
      );
      expect(ref.current).not.toBeNull();
    });
  });

  describe('stacked layout (a title word too wide for the inline title column)', () => {
    /** Fires the title's onTextLayout with these line texts, as the native text layout would. */
    async function layOutTitle(title: string, ...texts: string[]) {
      await act(async () => {
        await fireEvent(screen.getByText(title), 'textLayout', {
          nativeEvent: { lines: texts.map((text) => ({ text })) },
        });
      });
    }
    const stackedTitle = () => screen.queryByTestId('screen-header-stacked-title');
    const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
    /** Sets the window as RN does on a size or text-size change (useWindowDimensions listens). */
    function setWindow(width: number, fontScale: number) {
      Dimensions.set({
        window: { ...original.window, width, fontScale },
        screen: { ...original.screen, width, fontScale },
      });
    }
    async function changeWindow(width: number, fontScale: number) {
      await act(async () => setWindow(width, fontScale));
    }

    beforeEach(() => setWindow(375, 3.571));
    // Still mounted here (RNTL unmounts later), so the change re-renders: wrap it in act.
    afterEach(async () => {
      await act(async () => Dimensions.set(original));
    });

    it('stays inline when the title fits or wraps between words', async () => {
      await renderWithProviders(<ScreenHeader title="Dashboard" />);
      await layOutTitle('Dashboard', 'Dashboard');
      expect(stackedTitle()).toBeNull();
      await layOutTitle('Dashboard', 'Daily ', 'Dashboard');
      expect(stackedTitle()).toBeNull();
    });

    it('moves the title below the actions, at full width, when a word breaks mid-word', async () => {
      setOS('ios');
      await renderWithProviders(<ScreenHeader title="Dashboard" />);
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      const container = stackedTitle();
      expect(container).not.toBeNull();
      // Full header width: no flex share next to the actions, no side padding for a centred title.
      const flat = StyleSheet.flatten(container?.props.style);
      expect(flat).toMatchObject({ paddingHorizontal: 0, alignItems: 'center' });
      expect(flat).not.toHaveProperty('width');
      expect(flat).not.toHaveProperty('flex');
      // Still the uncapped header text, still a header for screen readers.
      expect(screen.getByRole('header', { name: 'Dashboard' }).props.maxFontSizeMultiplier).toBeUndefined();
      // The bar row keeps its 64 minimum and the menu action, but not the title or the spacer.
      expect(ancestorStyles(screen.getByText('Dashboard')).some((s) => s.minHeight === HEADER_MIN_HEIGHT)).toBe(false);
      expect(screen.getByLabelText('Open menu')).toBeTruthy();
      expect(ancestorStyles(screen.getByText('Dashboard')).some((s) => s.height !== undefined)).toBe(false);
    });

    it('keeps trailing actions (in order) and aligns a left-aligned title with the 4 inset', async () => {
      setOS('android');
      await renderWithProviders(<ScreenHeader title="Profile" actions={twoActions} />);
      await layOutTitle('Profile', 'Profi', 'le');
      expect(StyleSheet.flatten(stackedTitle()?.props.style)).toMatchObject({ paddingHorizontal: 4, alignItems: 'stretch' });
      const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
      expect(labels).toEqual(['Open menu', 'Cancel editing', 'Save profile']);
    });

    it('with the back variant keeps "Go back" first, then the actions, and no menu', async () => {
      setOS('android');
      await renderWithProviders(<ScreenHeader title="Profile" variant="back" actions={twoActions} />);
      await layOutTitle('Profile', 'Profi', 'le');
      expect(stackedTitle()).not.toBeNull();
      const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
      expect(labels).toEqual(['Go back', 'Cancel editing', 'Save profile']);
      expect(screen.queryByLabelText('Open menu')).toBeNull();
    });

    it('has no 52 trailing spacer when stacked (iOS, no actions), unlike inline', async () => {
      setOS('ios');
      await renderWithProviders(<ScreenHeader title="Title" />);
      expect(barChildWidths()).toContain(HEADER_TRAILING_SPACER_WIDTH);
      await layOutTitle('Title', 'Tit', 'le');
      expect(stackedTitle()).not.toBeNull();
      const widths: unknown[] = [];
      for (let n: ReturnType<typeof screen.getByText> | null = screen.getByLabelText('Open menu'); n; n = n.parent) {
        if (StyleSheet.flatten(n.props.style)?.minHeight === HEADER_MIN_HEIGHT) {
          widths.push(...n.children.map((c) => (typeof c === 'string' ? undefined : StyleSheet.flatten(c.props.style)?.width)));
          break;
        }
      }
      expect(widths.length).toBeGreaterThan(0);
      expect(widths).not.toContain(HEADER_TRAILING_SPACER_WIDTH);
    });

    it('keeps the 64 minimum on the actions row and the touch target on every action', async () => {
      setOS('android');
      await renderWithProviders(<ScreenHeader title="Profile" variant="back" actions={twoActions} />);
      await layOutTitle('Profile', 'Profi', 'le');
      const bar = screen.getByLabelText('Go back').parent;
      let node: typeof bar = bar;
      while (node && StyleSheet.flatten(node.props.style)?.minHeight !== HEADER_MIN_HEIGHT) node = node.parent;
      expect(node).not.toBeNull();
      expect(StyleSheet.flatten(node?.props.style)).not.toHaveProperty('height');
      for (const label of ['Go back', 'Cancel editing', 'Save profile']) {
        expect(iconButtonContainerStyle(screen.getByLabelText(label))).toMatchObject({
          width: ICON_BUTTON_TOUCH_TARGET.width,
          height: ICON_BUTTON_TOUCH_TARGET.height,
        });
      }
    });

    it('re-measures inline when a safe-area inset changes (left, then right)', async () => {
      const view = await renderWithProviders(<ScreenHeader title="Dashboard" />);
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      expect(stackedTitle()).not.toBeNull();
      jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 47, left: 44, right: 0, bottom: 34 });
      await view.rerender(<ScreenHeader title="Dashboard" />);
      expect(stackedTitle()).toBeNull();
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      expect(stackedTitle()).not.toBeNull();
      jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 47, left: 44, right: 20, bottom: 34 });
      await view.rerender(<ScreenHeader title="Dashboard" />);
      expect(stackedTitle()).toBeNull();
    });

    it('does not re-measure when only the top inset changes (it does not narrow the title)', async () => {
      const view = await renderWithProviders(<ScreenHeader title="Dashboard" />);
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 20, left: 0, right: 0, bottom: 34 });
      await view.rerender(<ScreenHeader title="Dashboard" />);
      expect(stackedTitle()).not.toBeNull();
    });

    it('re-measures inline when the number of actions changes', async () => {
      const view = await renderWithProviders(<ScreenHeader title="Profile" actions={twoActions} />);
      await layOutTitle('Profile', 'Profi', 'le');
      expect(stackedTitle()).not.toBeNull();
      await view.rerender(<ScreenHeader title="Profile" actions={twoActions.slice(0, 1)} />);
      expect(stackedTitle()).toBeNull();
      await layOutTitle('Profile', 'Profi', 'le');
      expect(stackedTitle()).not.toBeNull();
      await view.rerender(<ScreenHeader title="Profile" actions={threeActions} />);
      expect(stackedTitle()).toBeNull();
    });

    it('re-measures inline when the variant changes', async () => {
      const view = await renderWithProviders(<ScreenHeader title="Dashboard" />);
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      await view.rerender(<ScreenHeader title="Dashboard" variant="back" />);
      expect(stackedTitle()).toBeNull();
    });

    it('a font-scale decrease after a stacked decision returns to inline once a correct layout arrives', async () => {
      await renderWithProviders(<ScreenHeader title="Dashboard" />);
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      expect(stackedTitle()).not.toBeNull();
      await changeWindow(375, 2);
      expect(stackedTitle()).toBeNull();
      await layOutTitle('Dashboard', 'Dashboard');
      expect(stackedTitle()).toBeNull();
      expect(screen.getByRole('header', { name: 'Dashboard' })).toBeTruthy();
    });

    it('ignores later layouts while stacked, and re-measures inline when the layout inputs change', async () => {
      const view = await renderWithProviders(<ScreenHeader title="Dashboard" />);
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      await layOutTitle('Dashboard', 'Dashboard');
      expect(stackedTitle()).not.toBeNull();
      await changeWindow(375, 1);
      expect(stackedTitle()).toBeNull();
      // Back to exactly the inputs it was decided for: the decision still holds.
      await changeWindow(375, 3.571);
      expect(stackedTitle()).not.toBeNull();
      // A wider window or a new title is measured inline again too.
      await changeWindow(402, 3.571);
      expect(stackedTitle()).toBeNull();
      await layOutTitle('Dashboard', 'Dashboar', 'd');
      await view.rerender(<ScreenHeader title="Settings" />);
      expect(stackedTitle()).toBeNull();
    });
  });

  it('opens the drawer when the menu button is pressed', async () => {
    await renderWithProviders(<ScreenHeader title="Home" />);
    await fireEvent.press(screen.getByLabelText('Open menu'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'OPEN_DRAWER' });
  });

  it('shows a "Go back" button instead of the menu in the back variant and navigates back', async () => {
    await renderWithProviders(<ScreenHeader title="Chat" variant="back" />);
    expect(screen.queryByLabelText('Open menu')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Go back'));
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('gives the "Open menu" button a container of at least the minimum touch target', async () => {
    await renderWithProviders(<ScreenHeader title="Home" />);
    const style = iconButtonContainerStyle(screen.getByLabelText('Open menu'));
    expect(style.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    expect(style.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });

  it('renders the back action with the back variant, keeping the title as a header', async () => {
    await renderWithProviders(<ScreenHeader title="Chat" variant="back" />);
    expect(screen.getByRole('header', { name: 'Chat' })).toBeTruthy();
    expect(screen.getByLabelText('Go back')).toBeTruthy();
  });

  it('gives trailing actions the touch-target container alongside the leading one', async () => {
    await renderWithProviders(<ScreenHeader title="Title" actions={twoActions} />);
    for (const label of ['Open menu', 'Cancel editing', 'Save profile']) {
      const style = iconButtonContainerStyle(screen.getByLabelText(label));
      expect(style.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      expect(style.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    }
  });

  it('gives the "Go back" button a container of at least the minimum touch target', async () => {
    await renderWithProviders(<ScreenHeader title="Chat" variant="back" />);
    const style = iconButtonContainerStyle(screen.getByLabelText('Go back'));
    expect(style.width).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    expect(style.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });
});
