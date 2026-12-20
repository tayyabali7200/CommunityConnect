import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, Card, EmptyState, OfflineHint, Skeleton } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NoCommunityEmptyState } from '@/features/communities/components/NoCommunityEmptyState';
import {
  CategoryFilterBar,
  type CategoryFilter,
} from '@/features/posts/components/CategoryFilterBar';
import { PostCard } from '@/features/posts/components/PostCard';
import { StatsBanner } from '@/features/posts/components/StatsBanner';
import { useFeed } from '@/features/posts/hooks';
import { type PostItem } from '@/features/posts/schemas';
import { normalizeMyVote } from '@/features/votes/applyVote';
import { SortToggle, type FeedSort } from '@/features/votes/components/SortToggle';
import { useVote } from '@/features/votes/hooks';
import { colors, elevation, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

function FeedSeparator() {
  return <View style={styles.separator} />;
}

function FeedSkeletonList() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2].map((index) => (
        <Card key={index} style={styles.skeletonCard}>
          <View style={styles.skeletonHeader}>
            <Skeleton width={40} height={40} borderRadius={radii.full} />
            <View style={styles.skeletonHeaderLines}>
              <Skeleton width="42%" height={14} />
              <Skeleton width="24%" height={11} />
            </View>
            <Skeleton width={76} height={24} borderRadius={radii.full} />
          </View>
          <Skeleton width="96%" height={14} />
          <Skeleton width="78%" height={14} />
          {index === 0 ? <Skeleton width="100%" height={160} borderRadius={radii.md} /> : null}
          <View style={styles.skeletonFooter}>
            <Skeleton width={92} height={26} borderRadius={radii.full} />
            <Skeleton width={108} height={32} borderRadius={radii.full} />
          </View>
        </Card>
      ))}
    </View>
  );
}

function CommunityFeed({ communityId }: { communityId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const listRef = useRef<FlatList<PostItem>>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(null);
  const [sort, setSort] = useState<FeedSort>('new');
  const [fabScale] = useState(() => new Animated.Value(1));
  const queryCategory = selectedCategory === 'other' ? 'general' : selectedCategory;
  const feedQuery = useFeed(communityId, queryCategory, sort);

  const animateFab = (toValue: number) => {
    Animated.spring(fabScale, {
      toValue,
      speed: 45,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  };
  const { vote, isVoting, errorMessage: voteError, clearError } = useVote(communityId);

  const isAccessRevoked = feedQuery.isError && feedQuery.error.code === 'ACCESS_REVOKED';
  const isNetworkError = feedQuery.isError && feedQuery.error.code === 'NETWORK_ERROR';

  useEffect(() => {
    if (!isAccessRevoked) return;
    void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    router.replace('/(app)/communities/switch');
  }, [isAccessRevoked, queryClient, router]);

  const posts = useMemo(() => {
    const allPosts = feedQuery.data?.pages.flatMap((page) => page) ?? [];
    if (selectedCategory === 'other') {
      return allPosts.filter((post) => Boolean(post.custom_category?.trim()));
    }
    return allPosts;
  }, [feedQuery.data, selectedCategory]);

  useEffect(() => {
    if (
      selectedCategory === 'other' &&
      posts.length === 0 &&
      feedQuery.hasNextPage &&
      !feedQuery.isFetchingNextPage &&
      !feedQuery.isError
    ) {
      void feedQuery.fetchNextPage();
    }
  }, [feedQuery, posts.length, selectedCategory]);

  const handleCategoryChange = (next: CategoryFilter) => {
    setSelectedCategory(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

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
    if (feedQuery.isLoading || (selectedCategory === 'other' && feedQuery.isFetchingNextPage)) {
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
            message={
              selectedCategory === 'other'
                ? 'No custom-category reports yet. Choose "Other" when creating a report.'
                : 'No reports yet. Be the first to report an issue.'
            }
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
        <CategoryFilterBar selected={selectedCategory} onSelect={handleCategoryChange} />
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

      <Animated.View style={[styles.fabWrap, { transform: [{ scale: fabScale }] }]}>
        <Pressable
          onPress={() => router.push('/(app)/(tabs)/create')}
          onPressIn={() => animateFab(0.92)}
          onPressOut={() => animateFab(1)}
          accessibilityRole="button"
          accessibilityLabel="Create a new report"
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        >
          <Ionicons name="add" size={26} color={colors.onPrimary} accessibilityElementsHidden />
        </Pressable>
      </Animated.View>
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
    gap: spacing.xs + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
    ...elevation.header,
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
    paddingBottom: 96,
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
    gap: spacing.md,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  skeletonHeaderLines: {
    flex: 1,
    gap: spacing.xs + 2,
  },
  skeletonFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  fabWrap: {
    position: 'absolute',
    right: spacing.base,
    bottom: spacing.base,
  },
  fab: {
    width: Math.max(56, TOUCH_TARGET_MIN),
    height: Math.max(56, TOUCH_TARGET_MIN),
    borderRadius: radii.lg + 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.floating,
  },
  fabPressed: {
    backgroundColor: colors.primaryPressed,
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
