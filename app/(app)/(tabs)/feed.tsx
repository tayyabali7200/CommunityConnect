import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, Chip, Skeleton, StatusBadge } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NoCommunityEmptyState } from '@/features/communities/components/NoCommunityEmptyState';
import {
  CATEGORY_META,
  colors,
  radii,
  spacing,
  typography,
  type CategoryKey,
  type PostStatus,
} from '@/theme';

interface SamplePost {
  id: string;
  title: string;
  summary: string;
  author: string;
  timeAgo: string;
  category: CategoryKey;
  status: PostStatus;
  votes: number;
}

// TEMPORARY fake data — remove in Phase 5
const SAMPLE_POSTS: SamplePost[] = [
  {
    id: 'sample-1',
    title: 'Low water pressure in Block B since 6 AM',
    summary: 'Third floor apartments have barely a trickle in the kitchen and bathroom taps today.',
    author: 'Maya Lin',
    timeAgo: '2h ago',
    category: 'water_power',
    status: 'in_progress',
    votes: 42,
  },
  {
    id: 'sample-2',
    title: 'Broken streetlight near North Gate walkway',
    summary: 'The lamp post beside the pedestrian crossing flickers off completely after 8 PM.',
    author: 'Anonymous',
    timeAgo: '5h ago',
    category: 'security',
    status: 'under_review',
    votes: 31,
  },
  {
    id: 'sample-3',
    title: 'Overflowing recycling bin behind Building 4',
    summary: 'Pickup missed the corner enclosure yesterday; cardboard is spilling onto the path.',
    author: 'Jordan Patel',
    timeAgo: '1d ago',
    category: 'cleanliness',
    status: 'resolved',
    votes: 19,
  },
];

export default function FeedScreen() {
  const { activeCommunity, isLoading } = useActiveCommunity();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Card style={styles.card}>
          <Skeleton width="45%" height={18} />
          <Skeleton width="90%" height={16} />
          <Skeleton width="70%" height={14} />
        </Card>
        <Card style={styles.card}>
          <Skeleton width="40%" height={18} />
          <Skeleton width="85%" height={16} />
          <Skeleton width="60%" height={14} />
        </Card>
      </View>
    );
  }

  if (!activeCommunity) {
    return <NoCommunityEmptyState />;
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Feed</Text>
        <Text style={styles.subtitle}>Top issues in {activeCommunity.name}</Text>
      </View>

      {/* TEMPORARY fake data — remove in Phase 5 */}
      {SAMPLE_POSTS.map((post) => (
        <Card key={post.id} style={styles.card}>
          <View style={styles.cardTopRow}>
            <View style={styles.authorRow}>
              <Avatar name={post.author} size="sm" />
              <View>
                <Text style={styles.authorName}>{post.author}</Text>
                <Text style={styles.timestamp}>{post.timeAgo}</Text>
              </View>
            </View>
            <StatusBadge status={post.status} />
          </View>

          <Text style={styles.postTitle}>{post.title}</Text>
          <Text style={styles.postSummary}>{post.summary}</Text>

          <View style={styles.cardFooter}>
            <Chip label={CATEGORY_META[post.category].label} category={post.category} />
            <View
              style={styles.votePill}
              accessibilityRole="text"
              accessibilityLabel={`${post.votes} votes`}
            >
              <Ionicons
                name="arrow-up"
                size={16}
                color={colors.primary}
                accessibilityElementsHidden
              />
              <Text style={styles.voteCount}>{post.votes}</Text>
            </View>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.base,
    gap: spacing.md,
  },
  content: {
    padding: spacing.base,
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  card: {
    gap: spacing.md,
  },
  cardTopRow: {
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
  authorName: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  postTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  postSummary: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  votePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primaryTint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.full,
  },
  voteCount: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
});
