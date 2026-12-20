import { Ionicons } from '@expo/vector-icons';
import { memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { Card, Chip, StatusBadge } from '@/components/ui';
import { type AdminQueueItem } from '@/features/admin/schemas';
import { PostPhoto } from '@/features/posts/components/PostPhoto';
import { getCategoryLabel, type UrgencyLevel } from '@/features/posts/schemas';
import { colors, radii, spacing, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export interface AdminQueueRowProps {
  item: AdminQueueItem;
  rank: number;
  onPress: () => void;
}

function getUrgencyStyle(urgency: UrgencyLevel) {
  switch (urgency) {
    case 'high':
      return { bg: colors.dangerTint, text: colors.danger, label: 'High' };
    case 'medium':
      return {
        bg: colors.status.pending.tint,
        text: colors.status.pending.solid,
        label: 'Medium',
      };
    case 'low':
      return { bg: colors.surfaceMuted, text: colors.textSecondary, label: 'Low' };
  }
}

function AdminQueueRowInner({ item, rank, onPress }: AdminQueueRowProps) {
  const authorLabel = item.author_name?.trim() || 'Community Member';
  const categoryLabel = getCategoryLabel(item.category, item.custom_category);
  const snippet = item.body.length > 140 ? `${item.body.slice(0, 140).trimEnd()}...` : item.body;
  const urgencyStyle = item.urgency ? getUrgencyStyle(item.urgency) : null;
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
        accessibilityLabel={`Rank ${rank}, ${categoryLabel} report with score ${item.score}`}
        style={styles.card}
      >
        <View style={styles.topRow}>
          <View style={styles.rankScoreRow}>
            <View style={styles.rankBadge}>
              <Text style={styles.rankText}>#{rank}</Text>
            </View>
            <View style={styles.scorePill}>
              <Ionicons
                name="arrow-up"
                size={14}
                color={colors.primary}
                accessibilityElementsHidden
              />
              <Text style={styles.scoreText}>{item.score}</Text>
            </View>
            <Text style={styles.timestamp}>{timeAgo(item.created_at)}</Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        <View style={styles.contentRow}>
          <Text style={styles.snippet} numberOfLines={3}>
            {snippet}
          </Text>
          {item.photo_path ? (
            <View style={styles.thumbWrap}>
              <PostPhoto path={item.photo_path} aspectRatio={1} />
            </View>
          ) : null}
        </View>

        <View style={styles.metaRow}>
          <Chip label={categoryLabel} category={item.category} />
          {urgencyStyle ? (
            <View style={[styles.urgencyBadge, { backgroundColor: urgencyStyle.bg }]}>
              <Text style={[styles.urgencyText, { color: urgencyStyle.text }]}>
                {urgencyStyle.label} urgency
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.authorRow}>
          <Text style={styles.authorText} numberOfLines={1}>
            By: {authorLabel}
          </Text>
          {item.is_anonymous ? (
            <View style={styles.anonBadge}>
              <Text style={styles.anonBadgeText}>Anonymous to members</Text>
            </View>
          ) : null}
        </View>
      </Card>
    </Animated.View>
  );
}

export const AdminQueueRow = memo(AdminQueueRowInner);

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rankScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  rankBadge: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  rankText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.primaryTint,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  scoreText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  snippet: {
    flex: 1,
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  thumbWrap: {
    width: 64,
    height: 64,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  urgencyBadge: {
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  urgencyText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  authorText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.textSecondary,
    flexShrink: 1,
  },
  anonBadge: {
    backgroundColor: colors.status.underReview.tint,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  anonBadgeText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.status.underReview.solid,
  },
});
