import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  CATEGORY_META,
  colors,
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

  const pillContent = (
    <View
      style={[
        styles.pill,
        selected
          ? { backgroundColor: activeBg, borderColor: activeBorder }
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
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.touchWrapper, pressed && styles.pressed, style]}
    >
      {pillContent}
    </Pressable>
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
