import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button, Card, EmptyState, OfflineHint, Skeleton } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NoCommunityEmptyState } from '@/features/communities/components/NoCommunityEmptyState';
import { CategoryFilterBar } from '@/features/posts/components/CategoryFilterBar';
import { PostCard } from '@/features/posts/components/PostCard';
import { StatsBanner } from '@/features/posts/components/StatsBanner';
import { useFeed } from '@/features/posts/hooks';
import { type PostItem } from '@/features/posts/schemas';
import { normalizeMyVote } from '@/features/votes/applyVote';
import { SortToggle, type FeedSort } from '@/features/votes/components/SortToggle';
import { useVote } from '@/features/votes/hooks';
import { colors, radii, spacing, typography, type CategoryKey } from '@/theme';

function FeedSeparator() {
  return <View style={styles.separator} />;
}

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
  const queryClient = useQueryClient();
  const listRef = useRef<FlatList<PostItem>>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | null>(null);
  const [sort, setSort] = useState<FeedSort>('new');
  const feedQuery = useFeed(communityId, selectedCategory, sort);
  const { vote, isVoting, errorMessage: voteError, clearError } = useVote(communityId);

  const isAccessRevoked = feedQuery.isError && feedQuery.error.code === 'ACCESS_REVOKED';
  const isNetworkError = feedQuery.isError && feedQuery.error.code === 'NETWORK_ERROR';

  useEffect(() => {
    if (!isAccessRevoked) return;
    void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    router.replace('/(app)/communities/switch');
  }, [isAccessRevoked, queryClient, router]);

  const posts = useMemo(
    () => feedQuery.data?.pages.flatMap((page) => page) ?? [],
    [feedQuery.data],
  );

  const handleSortChange = (next: FeedSort) => {
    setSort(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const handleOpenPost = useCallback(
    (post: PostItem) => {
      router.push({ pathname: '/(app)/post/[id]', params: { id: post.id } });
    },
    [router],
  );

  const keyExtractor = useCallback((item: PostItem) => item.id, []);

  const renderItem = useCallback(
    ({ item }: { item: PostItem }) => (
      <PostCard
        post={item}
        isVoting={isVoting(item.id)}
        onPress={() => handleOpenPost(item)}
        onVote={(direction) =>
          vote(item.id, direction, {
            score: item.score,
            myVote: normalizeMyVote(item.my_vote),
          })
        }
      />
    ),
    [handleOpenPost, isVoting, vote],
  );

  const handleRefresh = useCallback(() => {
    void feedQuery.refetch();
  }, [feedQuery]);

  const handleEndReached = useCallback(() => {
    if (feedQuery.hasNextPage && !feedQuery.isFetchingNextPage) {
      void feedQuery.fetchNextPage();
    }
  }, [feedQuery]);

  const renderEmpty = () => {
    if (feedQuery.isLoading) {
      return <FeedSkeletonList />;
    }

    if (feedQuery.isError) {
      return (
        <View style={styles.stateContainer}>
          {isNetworkError ? <OfflineHint /> : null}
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>Could not load feed</Text>
            <Text style={styles.errorMessage}>{feedQuery.error.userMessage}</Text>
            {isAccessRevoked ? (
              <Button
                title="Switch community"
                onPress={() => router.replace('/(app)/communities/switch')}
              />
            ) : (
              <Button title="Retry" variant="secondary" onPress={() => void feedQuery.refetch()} />
            )}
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
        <SortToggle value={sort} onChange={handleSortChange} />
        <CategoryFilterBar selected={selectedCategory} onSelect={setSelectedCategory} />
      </View>

      {voteError ? (
        <Pressable
          onPress={clearError}
          accessibilityRole="alert"
          accessibilityLabel={`${voteError}. Tap to dismiss.`}
          style={styles.voteErrorBanner}
        >
          <Text style={styles.voteErrorText}>{voteError}</Text>
        </Pressable>
      ) : null}

      <FlatList
        ref={listRef}
        data={posts}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.statsHeader}>
            <StatsBanner communityId={communityId} />
          </View>
        }
        ItemSeparatorComponent={FeedSeparator}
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
        refreshControl={
          <RefreshControl
            refreshing={feedQuery.isRefetching && !feedQuery.isFetchingNextPage}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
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
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  voteErrorBanner: {
    backgroundColor: colors.dangerTint,
    marginHorizontal: spacing.base,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  voteErrorText: {
    ...typography.variants.caption,
    color: colors.danger,
    textAlign: 'center',
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  statsHeader: {
    marginBottom: spacing.md,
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
    gap: spacing.md,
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
