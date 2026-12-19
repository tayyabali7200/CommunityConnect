import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useUnreadCount } from '@/features/notifications/hooks';
import { formatUnreadBadge } from '@/features/notifications/routing';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export function NotificationBell() {
  const router = useRouter();
  const { data: unreadCount = 0 } = useUnreadCount();
  const badgeLabel = formatUnreadBadge(unreadCount);

  return (
    <Pressable
      onPress={() => router.push('/(app)/notifications')}
      accessibilityRole="button"
      accessibilityLabel={`Notifications, ${unreadCount} unread`}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name="notifications-outline" size={24} color={colors.textPrimary} />
      {badgeLabel ? (
        <View style={styles.badge} accessibilityElementsHidden>
          <Text style={styles.badgeText}>{badgeLabel}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
    borderRadius: radii.full,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: radii.full,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  badgeText: {
    ...typography.variants.caption,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: typography.weights.bold,
    color: colors.onPrimary,
  },
});
