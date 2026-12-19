import { StyleSheet, Switch, Text, View } from 'react-native';

import { colors, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export interface AnonymousToggleProps {
  value: boolean;
  disabled?: boolean;
  onValueChange: (next: boolean) => void;
}

export function AnonymousToggle({ value, disabled = false, onValueChange }: AnonymousToggleProps) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>Post anonymously</Text>
        <Switch
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          accessibilityLabel="Post anonymously"
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.surface}
        />
      </View>
      <Text style={styles.helper}>
        Other members will see &apos;Anonymous Member&apos;. The community Admin can still see who
        you are.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  row: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  label: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  helper: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
});
