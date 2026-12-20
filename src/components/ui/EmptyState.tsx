import { Ionicons } from '@expo/vector-icons';
import { type ComponentProps } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from './Button';
import { colors, radii, spacing, typography } from '@/theme';

export interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  style,
  testID,
}: EmptyStateProps) {
  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.iconHalo}>
        <View style={styles.iconCircle}>
          <Ionicons name={icon} size={28} color={colors.primary} accessibilityElementsHidden />
        </View>
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} style={styles.actionButton} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    gap: spacing.sm,
  },
  iconHalo: {
    width: 76,
    height: 76,
    borderRadius: radii.full,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryRing,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.variants.heading,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...typography.variants.body,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  actionButton: {
    marginTop: spacing.md,
  },
});
