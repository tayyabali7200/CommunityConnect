import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button, Card, EmptyState, OfflineHint, Skeleton } from '@/components/ui';
import { AdminQueueRow } from '@/features/admin/components/AdminQueueRow';
import { QueueFilterBar } from '@/features/admin/components/QueueFilterBar';
import { UpdateFeedCard } from '@/features/admin/components/UpdateFeedCard';
import { useAdminQueue, useCommunityUpdates, useMembers } from '@/features/admin/hooks';
import {
  type AdminQueueItem,
  type CommunityUpdateItem,
  type QueueFilter,
} from '@/features/admin/schemas';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NoCommunityEmptyState } from '@/features/communities/components/NoCommunityEmptyState';
import { StatsBanner } from '@/features/posts/components/StatsBanner';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

function ListSeparator() {
  return <View style={styles.separator} />;
}

function LoadingSkeleton() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2].map((idx) => (
        <Card key={idx} style={styles.skeletonCard}>
          <Skeleton width="40%" height={18} />
          <Skeleton width="92%" height={16} />
          <Skeleton width="65%" height={16} />
        </Card>
      ))}
    </View>
  );
}

function AdminDashboard({ communityId }: { communityId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<QueueFilter>('open');
  const queueQuery = useAdminQueue(communityId, filter);
  const membersQuery = useMembers(communityId);

  const isAccessRevoked = queueQuery.isError && queueQuery.error.code === 'ACCESS_REVOKED';
  const isNetworkError = queueQuery.isError && queueQuery.error.code === 'NETWORK_ERROR';

  useEffect(() => {
    if (!isAccessRevoked) return;
    void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    router.replace('/(app)/communities/switch');
  }, [isAccessRevoked, queryClient, router]);

  const pendingCount = useMemo(
    () => (membersQuery.data ?? []).filter((m) => m.status === 'pending').length,
    [membersQuery.data],
  );

  const items = useMemo(
    () => queueQuery.data?.pages.flatMap((page) => page) ?? [],
    [queueQuery.data],
  );

  const handleOpen = useCallback(
    (item: AdminQueueItem) => {
      router.push({ pathname: '/(app)/admin/post/[id]', params: { id: item.id } });
    },
    [router],
  );

  const keyExtractor = useCallback((item: AdminQueueItem) => item.id, []);

  const renderItem = useCallback(
    ({ item, index }: { item: AdminQueueItem; index: number }) => (
      <AdminQueueRow item={item} rank={index + 1} onPress={() => handleOpen(item)} />
    ),
    [handleOpen],
  );

  const handleRefresh = useCallback(() => {
    void queueQuery.refetch();
  }, [queueQuery]);

  const renderEmpty = () => {
    if (queueQuery.isLoading) {
      return <LoadingSkeleton />;
    }

    if (queueQuery.isError) {
      return (
        <View style={styles.errorWrap}>
          {isNetworkError ? <OfflineHint /> : null}
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>Could not load admin queue</Text>
            <Text style={styles.errorMessage}>{queueQuery.error.userMessage}</Text>
            <Button title="Retry" variant="secondary" onPress={() => void queueQuery.refetch()} />
          </Card>
        </View>
      );
    }

    return (
      <Card>
        <EmptyState
          icon="checkmark-done-outline"
          title="Queue is clear"
          message="No reports match this filter right now."
        />
      </Card>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.headerBlock}>
        <Text style={styles.headerTitle}>Admin Dashboard</Text>
        <Text style={styles.headerSubtitle}>Ranked by community votes</Text>
      </View>

      <View style={styles.quickActionsRow}>
        <Pressable
          onPress={() => router.push('/(app)/admin/members')}
          accessibilityRole="button"
          accessibilityLabel={
            pendingCount > 0 ? `Members, ${pendingCount} pending requests` : 'Members'
          }
          style={({ pressed }) => [styles.quickActionButton, pressed && styles.quickActionPressed]}
        >
          <Text style={styles.quickActionText}>Members</Text>
          {pendingCount > 0 ? (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>{pendingCount}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable
          onPress={() => router.push('/(app)/admin/invite')}
          accessibilityRole="button"
          accessibilityLabel="Invite members"
          style={({ pressed }) => [styles.quickActionButton, pressed && styles.quickActionPressed]}
        >
          <Text style={styles.quickActionText}>Invite</Text>
        </Pressable>
      </View>

      <View style={styles.statsWrap}>
        <StatsBanner communityId={communityId} />
      </View>

      <View style={styles.filterBarWrap}>
        <QueueFilterBar selected={filter} onSelect={setFilter} />
      </View>

      <FlatList
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={ListSeparator}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={
          queueQuery.isFetchingNextPage ? (
            <View style={styles.footerLoader}>
              <Card style={styles.skeletonCard}>
                <Skeleton width="45%" height={16} />
                <Skeleton width="80%" height={14} />
              </Card>
            </View>
          ) : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={queueQuery.isRefetching && !queueQuery.isFetchingNextPage}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        onEndReached={() => {
          if (queueQuery.hasNextPage && !queueQuery.isFetchingNextPage) {
            void queueQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

function MemberUpdatesFeed({ communityId }: { communityId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const updatesQuery = useCommunityUpdates(communityId);

  const isAccessRevoked = updatesQuery.isError && updatesQuery.error.code === 'ACCESS_REVOKED';
  const isNetworkError = updatesQuery.isError && updatesQuery.error.code === 'NETWORK_ERROR';

  useEffect(() => {
    if (!isAccessRevoked) return;
    void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    router.replace('/(app)/communities/switch');
  }, [isAccessRevoked, queryClient, router]);

  const items = useMemo(
    () => updatesQuery.data?.pages.flatMap((page) => page) ?? [],
    [updatesQuery.data],
  );

  const handleOpen = useCallback(
    (item: CommunityUpdateItem) => {
      router.push({ pathname: '/(app)/post/[id]', params: { id: item.post_id } });
    },
    [router],
  );

  const keyExtractor = useCallback((item: CommunityUpdateItem) => item.update_id, []);

  const renderItem = useCallback(
    ({ item }: { item: CommunityUpdateItem }) => (
      <UpdateFeedCard item={item} onPress={() => handleOpen(item)} />
    ),
    [handleOpen],
  );

  const handleRefresh = useCallback(() => {
    void updatesQuery.refetch();
  }, [updatesQuery]);

  const renderEmpty = () => {
    if (updatesQuery.isLoading) {
      return <LoadingSkeleton />;
    }

    if (updatesQuery.isError) {
      return (
        <View style={styles.errorWrap}>
          {isNetworkError ? <OfflineHint /> : null}
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>Could not load updates</Text>
            <Text style={styles.errorMessage}>{updatesQuery.error.userMessage}</Text>
            <Button title="Retry" variant="secondary" onPress={() => void updatesQuery.refetch()} />
          </Card>
        </View>
      );
    }

    return (
      <Card>
        <EmptyState
          icon="megaphone-outline"
          title="No updates yet"
          message="No official updates yet."
        />
      </Card>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.headerBlock}>
        <Text style={styles.headerTitle}>Admin Actions & Updates</Text>
        <Text style={styles.headerSubtitle}>Latest status changes and resolutions</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={ListSeparator}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={
          updatesQuery.isFetchingNextPage ? (
            <View style={styles.footerLoader}>
              <Card style={styles.skeletonCard}>
                <Skeleton width="45%" height={16} />
                <Skeleton width="80%" height={14} />
              </Card>
            </View>
          ) : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={updatesQuery.isRefetching && !updatesQuery.isFetchingNextPage}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        onEndReached={() => {
          if (updatesQuery.hasNextPage && !updatesQuery.isFetchingNextPage) {
            void updatesQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

export default function AdminActionsScreen() {
  const { activeCommunity, isAdmin, isLoading } = useActiveCommunity();

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <View style={styles.loadingWrap}>
          <LoadingSkeleton />
        </View>
      </View>
    );
  }

  if (!activeCommunity) {
    return <NoCommunityEmptyState />;
  }

  if (isAdmin) {
    return <AdminDashboard key={`admin-${activeCommunity.id}`} communityId={activeCommunity.id} />;
  }

  return (
    <MemberUpdatesFeed key={`member-${activeCommunity.id}`} communityId={activeCommunity.id} />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingWrap: {
    padding: spacing.base,
  },
  headerBlock: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.xs,
    gap: 2,
  },
  headerTitle: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  quickActionButton: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
  },
  quickActionPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  quickActionText: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.primary,
  },
  pendingBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: radii.full,
    backgroundColor: colors.status.pending.solid,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  pendingBadgeText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.onPrimary,
  },
  statsWrap: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  filterBarWrap: {
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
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
  errorWrap: {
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
