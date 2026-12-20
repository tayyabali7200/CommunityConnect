import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, Chip, StatusBadge } from '@/components/ui';
import { PostPhoto } from '@/features/posts/components/PostPhoto';
import { getCategoryLabel, getDisplayAuthor, type PostItem } from '@/features/posts/schemas';
import { normalizeMyVote, type VoteValue } from '@/features/votes/applyVote';
import { VoteButtons } from '@/features/votes/components/VoteButtons';
import { colors, radii, spacing, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export interface PostCardProps {
  post: PostItem;
  onPress: () => void;
  onVote: (direction: VoteValue) => void;
  isVoting?: boolean;
}

function PostCardInner({ post, onPress, onVote, isVoting = false }: PostCardProps) {
  const displayAuthor = getDisplayAuthor(post);
  const categoryLabel = getCategoryLabel(post.category, post.custom_category);
  const isAnon = post.is_anonymous;
  const [fadeOpacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(10));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeOpacity, translateY]);

  return (
    <Animated.View style={{ opacity: fadeOpacity, transform: [{ translateY }] }}>
      <Card
        onPress={onPress}
        accessibilityLabel={`${categoryLabel} report by ${displayAuthor}`}
        style={styles.card}
      >
        <View style={styles.topRow}>
          <View style={styles.authorRow}>
            {isAnon ? (
              <View style={styles.anonIconCircle} accessibilityElementsHidden>
                <Ionicons name="shield-outline" size={16} color={colors.textSecondary} />
              </View>
            ) : (
              <Avatar name={displayAuthor} size="md" />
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
          <Chip label={categoryLabel} category={post.category} />
          <VoteButtons
            score={post.score}
            myVote={normalizeMyVote(post.my_vote)}
            disabled={isVoting}
            onVote={onVote}
          />
        </View>
      </Card>
    </Animated.View>
  );
}

export const PostCard = memo(PostCardInner);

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
    gap: spacing.sm + 2,
    flexShrink: 1,
  },
  anonIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorMeta: {
    flexShrink: 1,
    gap: 1,
  },
  authorName: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textTertiary,
  },
  body: {
    ...typography.variants.body,
    color: colors.textPrimary,
    lineHeight: 23,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
});
