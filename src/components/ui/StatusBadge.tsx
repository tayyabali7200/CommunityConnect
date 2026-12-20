import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { radii, spacing, STATUS_META, typography, type PostStatus } from '@/theme';

export interface StatusBadgeProps {
  status: PostStatus;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function StatusBadge({ status, style, testID }: StatusBadgeProps) {
  const { label, color } = STATUS_META[status];

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={`Status: ${label}`}
      style={[styles.badge, { backgroundColor: color.tint }, style]}
    >
      <View style={[styles.dot, { backgroundColor: color.solid }]} />
      <Text style={[styles.label, { color: color.solid }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'transparent',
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
});
