import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, Chip, StatusBadge } from '@/components/ui';
import { PostPhoto } from '@/features/posts/components/PostPhoto';
import { getDisplayAuthor, type PostItem } from '@/features/posts/schemas';
import { CATEGORY_META, colors, radii, spacing, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export interface PostCardProps {
  post: PostItem;
  onPress: () => void;
}

export function PostCard({ post, onPress }: PostCardProps) {
  const displayAuthor = getDisplayAuthor(post);
  const isAnon = post.is_anonymous;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${CATEGORY_META[post.category].label} report by ${displayAuthor}`}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <View style={styles.authorRow}>
          {isAnon ? (
            <View style={styles.anonIconCircle} accessibilityElementsHidden>
              <Ionicons name="person-outline" size={16} color={colors.textSecondary} />
            </View>
          ) : (
            <Avatar name={displayAuthor} size="sm" />
          )}
          <View style={styles.authorMeta}>
            <Text style={styles.authorName} numberOfLines={1}>
              {displayAuthor}
            </Text>
            <Text style={styles.timestamp}>{timeAgo(post.created_at)}</Text>
          </View>
        </View>
        <StatusBadge status={post.status} />
      </View>

      <Text style={styles.body}>{post.body}</Text>

      {post.photo_path ? <PostPhoto path={post.photo_path} /> : null}

      <View style={styles.footer}>
        <Chip label={CATEGORY_META[post.category].label} category={post.category} />
        <View
          style={styles.scorePill}
          accessibilityRole="text"
          accessibilityLabel={`Score ${post.score}`}
        >
          <Ionicons name="arrow-up" size={15} color={colors.primary} accessibilityElementsHidden />
          <Text style={styles.scoreText}>{post.score}</Text>
        </View>
      </View>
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
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  anonIconCircle: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorMeta: {
    flexShrink: 1,
  },
  authorName: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  body: {
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primaryTint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
  },
  scoreText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
});
