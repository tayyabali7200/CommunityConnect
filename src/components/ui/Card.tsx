import { useState, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, elevation, radii, spacing, TOUCH_TARGET_MIN } from '@/theme';

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({ children, onPress, accessibilityLabel, style, testID }: CardProps) {
  const [pressScale] = useState(() => new Animated.Value(1));

  const animateScale = (toValue: number) => {
    Animated.spring(pressScale, {
      toValue,
      speed: 45,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  if (onPress) {
    return (
      <Animated.View style={{ transform: [{ scale: pressScale }] }}>
        <Pressable
          testID={testID}
          onPress={onPress}
          onPressIn={() => animateScale(0.985)}
          onPressOut={() => animateScale(1)}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={({ pressed }) => [styles.card, styles.pressable, pressed && styles.pressed, style]}
        >
          {children}
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <View testID={testID} style={[styles.card, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg + 2,
    padding: spacing.base,
    ...elevation.card,
  },
  pressable: {
    minHeight: TOUCH_TARGET_MIN,
  },
  pressed: {
    opacity: 0.94,
  },
});
