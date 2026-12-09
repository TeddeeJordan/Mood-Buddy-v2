import { View } from 'react-native';
import { Appbar, Text } from 'react-native-paper';

import { useAppTheme } from '@/themes/useAppTheme';

import { makeStyles, type ScreenHeaderProps } from './ScreenHeader.props';
import { useScreenHeader } from './useScreenHeader';

/**
 * Screen header laid out like Paper's MD3 `Appbar.Header`, built from plain views so it grows with
 * the title on iOS too (see `HEADER_MIN_HEIGHT`). The actions are still Paper `Appbar.Action` /
 * `Appbar.BackAction`, which work outside an `Appbar`. When a title word would break mid-word at a
 * very large text size, the title moves below the actions at full width (`stacked`, see
 * `useScreenHeader`).
 */
export function ScreenHeader({ title, variant = 'menu', actions }: ScreenHeaderProps) {
  const theme = useAppTheme();
  const { openDrawer, goBack, layout, showTrailingSpacer, stacked, onTitleTextLayout } = useScreenHeader({
    title,
    variant,
    actions,
  });
  const styles = makeStyles(theme, layout);

  const leading =
    variant === 'back' ? (
      <Appbar.BackAction onPress={goBack} accessibilityLabel="Go back" style={styles.action} />
    ) : (
      <Appbar.Action icon="menu" onPress={openDrawer} accessibilityLabel="Open menu" style={styles.action} />
    );
  const trailing = actions?.map((action) => (
    <Appbar.Action
      key={action.accessibilityLabel}
      ref={action.ref}
      icon={action.icon}
      onPress={action.onPress}
      disabled={action.disabled}
      accessibilityLabel={action.accessibilityLabel}
      style={styles.action}
    />
  ));
  // Wraps instead of truncating, and the bar grows with it. Not capped (WCAG 1.4.4).
  const titleText = (
    <Text variant="titleLarge" accessibilityRole="header" style={styles.title} onTextLayout={onTitleTextLayout}>
      {title}
    </Text>
  );

  if (stacked) {
    return (
      <View style={styles.root}>
        <View style={styles.bar}>
          {leading}
          <View style={styles.actionsSpacer} />
          {trailing}
        </View>
        <View style={styles.stackedTitleContainer} testID="screen-header-stacked-title">
          {titleText}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.bar}>
        {leading}
        <View style={styles.titleContainer}>{titleText}</View>
        {trailing}
        {showTrailingSpacer ? <View style={styles.trailingSpacer} /> : null}
      </View>
    </View>
  );
}
