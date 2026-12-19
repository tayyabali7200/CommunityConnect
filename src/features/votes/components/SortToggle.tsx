import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export type FeedSort = 'top' | 'new';

export interface SortToggleProps {
  value: FeedSort;
  onChange: (next: FeedSort) => void;
}

const SORT_OPTIONS: readonly { value: FeedSort; label: string }[] = [
  { value: 'top', label: 'Top Voted' },
  { value: 'new', label: 'Newest' },
];

export function SortToggle({ value, onChange }: SortToggleProps) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {SORT_OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segment,
              selected && styles.segmentSelected,
              pressed && !selected && styles.segmentPressed,
            ]}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xs / 2,
    marginHorizontal: spacing.base,
  },
  segment: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm + 2,
  },
  segmentSelected: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentPressed: {
    opacity: 0.75,
  },
  label: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.textSecondary,
  },
  labelSelected: {
    color: colors.primary,
  },
});
