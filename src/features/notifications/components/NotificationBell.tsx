import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { useUnreadCount } from '@/features/notifications/hooks';
import { formatUnreadBadge } from '@/features/notifications/routing';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export function NotificationBell() {
  const router = useRouter();
  const { data: unreadCount = 0 } = useUnreadCount();
  const badgeLabel = formatUnreadBadge(unreadCount);
  const [pressScale] = useState(() => new Animated.Value(1));
  const [badgeScale] = useState(() => new Animated.Value(1));
  const prevUnreadRef = useRef(unreadCount);

  useEffect(() => {
    const prev = prevUnreadRef.current;
    prevUnreadRef.current = unreadCount;
    if (unreadCount > prev) {
      badgeScale.setValue(0.6);
      Animated.spring(badgeScale, {
        toValue: 1,
        tension: 180,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }
  }, [badgeScale, unreadCount]);

  const animatePress = (toValue: number) => {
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
        onPress={() => router.push('/(app)/notifications')}
        onPressIn={() => animatePress(0.9)}
        onPressOut={() => animatePress(1)}
        accessibilityRole="button"
        accessibilityLabel={`Notifications, ${unreadCount} unread`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Ionicons
          name={unreadCount > 0 ? 'notifications' : 'notifications-outline'}
          size={23}
          color={unreadCount > 0 ? colors.primary : colors.textPrimary}
        />
        {badgeLabel ? (
          <Animated.View
            style={[styles.badge, { transform: [{ scale: badgeScale }] }]}
            accessibilityElementsHidden
          >
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </Animated.View>
        ) : null}
      </Pressable>
    </Animated.View>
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
    minWidth: 19,
    height: 19,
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
