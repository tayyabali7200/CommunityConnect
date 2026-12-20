import { StyleSheet, Text, View } from 'react-native';

import { Card, Chip, StatusBadge } from '@/components/ui';
import { type CommunityUpdateItem } from '@/features/admin/schemas';
import { BeforeAfterCard } from '@/features/posts/components/BeforeAfterCard';
import { getCategoryLabel } from '@/features/posts/schemas';
import { colors, spacing, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export interface UpdateFeedCardProps {
  item: CommunityUpdateItem;
  onPress: () => void;
}

export function UpdateFeedCard({ item, onPress }: UpdateFeedCardProps) {
  const showBeforeAfter = item.new_status === 'resolved' && Boolean(item.resolution_photo_path);
  const categoryLabel = getCategoryLabel(item.post_category, item.post_custom_category);

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`Official update for ${categoryLabel} report`}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <StatusBadge status={item.new_status} />
        <Text style={styles.timestamp}>{timeAgo(item.created_at)}</Text>
      </View>

      {item.note ? <Text style={styles.note}>{item.note}</Text> : null}

      <View style={styles.postRef}>
        <Text style={styles.snippet} numberOfLines={3}>
          {item.post_snippet}
        </Text>
        <Chip label={categoryLabel} category={item.post_category} />
      </View>

      {showBeforeAfter && item.resolution_photo_path ? (
        <BeforeAfterCard
          beforePhotoPath={item.post_photo_path}
          afterPhotoPath={item.resolution_photo_path}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  note: {
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  postRef: {
    gap: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  snippet: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
});
