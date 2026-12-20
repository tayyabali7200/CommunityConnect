import { useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  CATEGORY_META,
  colors,
  elevation,
  radii,
  spacing,
  TOUCH_TARGET_MIN,
  typography,
  type CategoryKey,
} from '@/theme';

export interface ChipProps {
  label: string;
  selected?: boolean;
  category?: CategoryKey;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Chip({
  label,
  selected = false,
  category,
  onPress,
  accessibilityLabel,
  style,
  testID,
}: ChipProps) {
  const categoryColor = category ? CATEGORY_META[category].color : undefined;
  const activeBg = categoryColor ? categoryColor.tint : colors.primaryTint;
  const activeBorder = categoryColor ? categoryColor.solid : colors.primary;
  const activeText = categoryColor ? categoryColor.solid : colors.primary;
  const [pressScale] = useState(() => new Animated.Value(1));

  const animateScale = (toValue: number) => {
    Animated.spring(pressScale, {
      toValue,
      speed: 50,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  const pillContent = (
    <View
      style={[
        styles.pill,
        selected
          ? [{ backgroundColor: activeBg, borderColor: activeBorder }, styles.selectedPill]
          : categoryColor
            ? { backgroundColor: categoryColor.tint, borderColor: categoryColor.tint }
            : styles.unselectedPill,
      ]}
    >
      {categoryColor ? (
        <View style={[styles.dot, { backgroundColor: categoryColor.solid }]} />
      ) : null}
      <Text
        style={[
          styles.label,
          selected || categoryColor ? { color: activeText } : styles.unselectedLabel,
        ]}
      >
        {label}
      </Text>
    </View>
  );

  if (!onPress) {
    return (
      <View
        testID={testID}
        accessibilityRole="text"
        accessibilityLabel={accessibilityLabel ?? label}
        style={[styles.touchWrapper, style]}
      >
        {pillContent}
      </View>
    );
  }

  return (
    <Animated.View style={{ transform: [{ scale: pressScale }] }}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={() => animateScale(0.95)}
        onPressOut={() => animateScale(1)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ selected }}
        style={({ pressed }) => [styles.touchWrapper, pressed && styles.pressed, style]}
      >
        {pillContent}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  touchWrapper: {
    minHeight: TOUCH_TARGET_MIN,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  selectedPill: {
    ...elevation.pill,
  },
  unselectedPill: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
  },
  label: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
  },
  unselectedLabel: {
    color: colors.textSecondary,
  },
  pressed: {
    opacity: 0.8,
  },
});
