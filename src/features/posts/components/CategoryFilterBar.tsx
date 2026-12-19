import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/ui';
import { POST_CATEGORIES } from '@/features/posts/schemas';
import { CATEGORY_META, colors, spacing, type CategoryKey } from '@/theme';

export interface CategoryFilterBarProps {
  selected: CategoryKey | null;
  onSelect: (category: CategoryKey | null) => void;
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexGrow: 0,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
    alignItems: 'center',
  },
});
