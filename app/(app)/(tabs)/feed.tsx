import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NoCommunityEmptyState } from '@/features/communities/components/NoCommunityEmptyState';
import { CategoryFilterBar } from '@/features/posts/components/CategoryFilterBar';
import { PostCard } from '@/features/posts/components/PostCard';
import { useFeed } from '@/features/posts/hooks';
import { type PostItem } from '@/features/posts/schemas';
import { colors, spacing, typography, type CategoryKey } from '@/theme';

function FeedSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2].map((index) => (
        <Card key={index} style={styles.skeletonCard}>
          <Skeleton width="45%" height={18} />
          <Skeleton width="95%" height={15} />
          <Skeleton width="75%" height={15} />
          <Skeleton width="35%" height={22} />
        </Card>
      ))}
    </View>
  );
}

function CommunityFeed({ communityId }: { communityId: string }) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | null>(null);
  const feedQuery = useFeed(communityId, selectedCategory);

  const posts = useMemo(
    () => feedQuery.data?.pages.flatMap((page) => page) ?? [],
    [feedQuery.data],
  );

  const handleOpenPost = (post: PostItem) => {
    router.push({ pathname: '/(app)/post/[id]', params: { id: post.id } });
  };

  const handleEndReached = () => {
    if (feedQuery.hasNextPage && !feedQuery.isFetchingNextPage) {
      void feedQuery.fetchNextPage();
    }
  };

  const renderEmpty = () => {
    if (feedQuery.isLoading) {
      return <FeedSkeletonList />;
    }

    if (feedQuery.isError) {
      return (
        <View style={styles.stateContainer}>
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>Could not load feed</Text>
            <Text style={styles.errorMessage}>{feedQuery.error.userMessage}</Text>
            <Button title="Retry" variant="secondary" onPress={() => void feedQuery.refetch()} />
          </Card>
        </View>
      );
    }

    return (
      <View style={styles.stateContainer}>
        <Card>
          <EmptyState
            icon="document-text-outline"
            title="No reports yet"
            message="No reports yet. Be the first to report an issue."
            actionLabel="Create report"
            onAction={() => router.push('/(app)/(tabs)/create')}
          />
        </Card>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.filterBarContainer}>
        <CategoryFilterBar selected={selectedCategory} onSelect={setSelectedCategory} />
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} onPress={() => handleOpenPost(item)} />}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={
          feedQuery.isFetchingNextPage ? (
            <View style={styles.footerLoader}>
              <Card style={styles.skeletonCard}>
                <Skeleton width="45%" height={16} />
                <Skeleton width="85%" height={14} />
              </Card>
            </View>
          ) : undefined
        }
        refreshing={feedQuery.isRefetching && !feedQuery.isFetchingNextPage}
        onRefresh={() => void feedQuery.refetch()}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

export default function FeedScreen() {
  const { activeCommunity, isLoading } = useActiveCommunity();

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <View style={styles.loadingWrapper}>
          <FeedSkeletonList />
        </View>
      </View>
    );
  }

  if (!activeCommunity) {
    return <NoCommunityEmptyState />;
  }

  return <CommunityFeed key={activeCommunity.id} communityId={activeCommunity.id} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  filterBarContainer: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  separator: {
    height: spacing.md,
  },
  skeletonList: {
    gap: spacing.md,
  },
  skeletonCard: {
    gap: spacing.sm,
  },
  footerLoader: {
    marginTop: spacing.md,
  },
  stateContainer: {
    paddingTop: spacing.base,
  },
  errorCard: {
    gap: spacing.md,
    alignItems: 'center',
  },
  errorTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorMessage: {
    ...typography.variants.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
