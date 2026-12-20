import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

function getCommunityInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed[0].toUpperCase() : 'C';
}

export function CommunitySwitcher() {
  const router = useRouter();
  const { activeCommunity, isLoading } = useActiveCommunity();
  const [pressScale] = useState(() => new Animated.Value(1));

  const label = isLoading
    ? 'Loading...'
    : activeCommunity
      ? activeCommunity.name
      : 'Select community';

  const animateScale = (toValue: number) => {
    Animated.spring(pressScale, {
      toValue,
      speed: 45,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: pressScale }] }}>
      <Pressable
        onPress={() => router.push('/(app)/communities/switch')}
        onPressIn={() => animateScale(0.96)}
        onPressOut={() => animateScale(1)}
        accessibilityRole="button"
        accessibilityLabel={`Active community: ${label}. Tap to switch community`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <View style={styles.monogram} accessibilityElementsHidden>
          <Text style={styles.monogramText}>
            {activeCommunity ? getCommunityInitial(activeCommunity.name) : 'C'}
          </Text>
        </View>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <Ionicons
          name="chevron-down"
          size={15}
          color={colors.textSecondary}
          accessibilityElementsHidden
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.xs + 2,
    paddingRight: spacing.md,
    borderRadius: radii.full,
    maxWidth: 260,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  monogram: {
    width: 28,
    height: 28,
    borderRadius: radii.sm + 2,
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.primaryRing,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  label: {
    ...typography.variants.heading,
    fontSize: 17,
    color: colors.textPrimary,
    flexShrink: 1,
  },
});
