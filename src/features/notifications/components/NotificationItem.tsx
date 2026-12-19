import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect, useState, type ComponentProps } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  type NotificationItem as NotificationRecord,
  type NotificationType,
} from '@/features/notifications/routing';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export interface NotificationItemProps {
  notification: NotificationRecord;
  onPress: () => void;
}

function getIconConfig(type: NotificationType): {
  name: ComponentProps<typeof Ionicons>['name'];
  bg: string;
  fg: string;
} {
  switch (type) {
    case 'status_changed':
      return {
        name: 'sync-outline',
        bg: colors.status.inProgress.tint,
        fg: colors.status.inProgress.solid,
      };
    case 'admin_response':
      return {
        name: 'megaphone-outline',
        bg: colors.primaryTint,
        fg: colors.primary,
      };
    case 'membership_approved':
      return {
        name: 'checkmark-circle-outline',
        bg: colors.status.resolved.tint,
        fg: colors.status.resolved.solid,
      };
    case 'membership_removed':
      return {
        name: 'person-remove-outline',
        bg: colors.dangerTint,
        fg: colors.danger,
      };
  }
}

function NotificationItemInner({ notification, onPress }: NotificationItemProps) {
  const isUnread = notification.read_at === null;
  const iconConfig = getIconConfig(notification.type);
  const [fadeOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(fadeOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [fadeOpacity]);

  return (
    <Animated.View style={{ opacity: fadeOpacity }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${isUnread ? 'Unread: ' : ''}${notification.message}`}
        style={({ pressed }) => [
          styles.container,
          isUnread && styles.unreadContainer,
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: iconConfig.bg }]}>
          <Ionicons
            name={iconConfig.name}
            size={20}
            color={iconConfig.fg}
            accessibilityElementsHidden
          />
        </View>

        <View style={styles.body}>
          <Text style={[styles.message, isUnread && styles.messageUnread]}>
            {notification.message}
          </Text>
          <View style={styles.metaRow}>
            {notification.community_name ? (
              <Text style={styles.metaText} numberOfLines={1}>
                {notification.community_name}
              </Text>
            ) : null}
            <Text style={styles.metaText}>{timeAgo(notification.created_at)}</Text>
          </View>
        </View>

        {isUnread ? <View testID="notification-unread-dot" style={styles.unreadDot} /> : null}
      </Pressable>
    </Animated.View>
  );
}

export const NotificationItem = memo(NotificationItemInner);

const styles = StyleSheet.create({
  container: {
    minHeight: TOUCH_TARGET_MIN + spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  unreadContainer: {
    backgroundColor: colors.primaryTint,
  },
  pressed: {
    opacity: 0.85,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: spacing.xs,
  },
  message: {
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  messageUnread: {
    fontWeight: typography.weights.semibold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  metaText: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
  },
});
