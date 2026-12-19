import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/ui';
import { type QueueFilter } from '@/features/admin/schemas';
import { colors, spacing } from '@/theme';

export interface QueueFilterBarProps {
  selected: QueueFilter;
  onSelect: (filter: QueueFilter) => void;
}

const FILTERS: readonly { value: QueueFilter; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'all', label: 'All' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

export function QueueFilterBar({ selected, onSelect }: QueueFilterBarProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.wrapper}
      contentContainerStyle={styles.content}
    >
      {FILTERS.map((item) => (
        <Chip
          key={item.value}
          label={item.label}
          selected={selected === item.value}
          onPress={() => onSelect(item.value)}
          accessibilityLabel={`Filter queue by ${item.label}`}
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
