import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export function CommunitySwitcher() {
  const router = useRouter();
  const { activeCommunity, isLoading } = useActiveCommunity();

  const label = isLoading
    ? 'Loading...'
    : activeCommunity
      ? activeCommunity.name
      : 'Select community';

  return (
    <Pressable
      onPress={() => router.push('/(app)/communities/switch')}
      accessibilityRole="button"
      accessibilityLabel={`Active community: ${label}. Tap to switch community`}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons
        name="chevron-down"
        size={16}
        color={colors.textSecondary}
        accessibilityElementsHidden
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    maxWidth: 260,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  label: {
    ...typography.variants.heading,
    color: colors.textPrimary,
    flexShrink: 1,
  },
});
