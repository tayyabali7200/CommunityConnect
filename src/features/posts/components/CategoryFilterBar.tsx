import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/ui';
import { POST_CATEGORIES } from '@/features/posts/schemas';
import { CATEGORY_META, colors, spacing, type CategoryKey } from '@/theme';

export type CategoryFilter = CategoryKey | 'other' | null;

export interface CategoryFilterBarProps {
  selected: CategoryFilter;
  onSelect: (category: CategoryFilter) => void;
}

export function CategoryFilterBar({ selected, onSelect }: CategoryFilterBarProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.wrapper}
      contentContainerStyle={styles.content}
    >
      <Chip
        label="All"
        selected={selected === null}
        onPress={() => onSelect(null)}
        accessibilityLabel="Show all categories"
      />
      {POST_CATEGORIES.map((category) => (
        <Chip
          key={category}
          label={CATEGORY_META[category].label}
          category={category}
          selected={selected === category}
          onPress={() => onSelect(selected === category ? null : category)}
        />
      ))}
      <Chip
        label="Other"
        selected={selected === 'other'}
        onPress={() => onSelect(selected === 'other' ? null : 'other')}
        accessibilityLabel="Show custom category reports"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexGrow: 0,
    backgroundColor: colors.surface,
  },
  content: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
    alignItems: 'center',
  },
});
