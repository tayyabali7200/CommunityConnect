import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, OfflineHint, Skeleton } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NotificationItem } from '@/features/notifications/components/NotificationItem';
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from '@/features/notifications/hooks';
import {
  routeForNotification,
  type NotificationItem as NotificationRecord,
} from '@/features/notifications/routing';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

function NotificationSkeletonList() {
  return (
    <View style={styles.skeletonWrap}>
      {[0, 1, 2, 3].map((idx) => (
        <Card key={idx} style={styles.skeletonCard}>
          <Skeleton width="85%" height={16} />
          <Skeleton width="45%" height={12} />
        </Card>
      ))}
    </View>
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { activeCommunity, communities, setActiveCommunityId } = useActiveCommunity();
  const notificationsQuery = useNotifications();
  const unreadQuery = useUnreadCount();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const items = useMemo(
    () => notificationsQuery.data?.pages.flatMap((page) => page) ?? [],
    [notificationsQuery.data],
  );

  const unreadCount = unreadQuery.data ?? 0;

  const handleOpenNotification = useCallback(
    (item: NotificationRecord) => {
      if (item.read_at === null) {
        markRead.mutate({ id: item.id });
      }

      const target = routeForNotification(item);
      if (target.kind === 'switch_community') {
        router.push('/(app)/communities/switch');
        return;
      }

      const isStillActiveMember = communities.some(
        (c) => c.id === target.communityId && c.status === 'active',
      );
      if (isStillActiveMember && activeCommunity?.id !== target.communityId) {
        setActiveCommunityId(target.communityId);
      }

      if (target.kind === 'post') {
        router.push({ pathname: '/(app)/post/[id]', params: { id: target.postId } });
        return;
      }

      router.push('/(app)/(tabs)/feed');
    },
    [activeCommunity?.id, communities, markRead, router, setActiveCommunityId],
  );

  const keyExtractor = useCallback((item: NotificationRecord) => item.id, []);

  const renderItem = useCallback(
    ({ item }: { item: NotificationRecord }) => (
      <NotificationItem notification={item} onPress={() => handleOpenNotification(item)} />
    ),
    [handleOpenNotification],
  );

  const handleRefresh = useCallback(() => {
    void notificationsQuery.refetch();
    void unreadQuery.refetch();
  }, [notificationsQuery, unreadQuery]);

  const renderEmpty = () => {
    if (notificationsQuery.isLoading) {
      return <NotificationSkeletonList />;
    }

    if (notificationsQuery.isError) {
      const isNetworkError = notificationsQuery.error.code === 'NETWORK_ERROR';
      return (
        <View style={styles.stateWrap}>
          {isNetworkError ? <OfflineHint /> : null}
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>Could not load notifications</Text>
            <Text style={styles.errorMessage}>{notificationsQuery.error.userMessage}</Text>
            <Button
              title="Retry"
              variant="secondary"
              onPress={() => void notificationsQuery.refetch()}
            />
          </Card>
        </View>
      );
    }

    return (
      <View style={styles.stateWrap}>
        <Card>
          <EmptyState
            icon="notifications-off-outline"
            title="All caught up"
            message="You're all caught up."
          />
        </Card>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Notifications</Text>
        <Pressable
          onPress={() => markAllRead.mutate()}
          disabled={unreadCount === 0 || markAllRead.isPending}
          accessibilityRole="button"
          accessibilityLabel="Mark all as read"
          style={({ pressed }) => [
            styles.markAllButton,
            pressed && styles.markAllPressed,
            (unreadCount === 0 || markAllRead.isPending) && styles.markAllDisabled,
          ]}
        >
          <Text style={styles.markAllText}>Mark all as read</Text>
        </Pressable>
      </View>

      <FlatList
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={items.length === 0 ? styles.emptyContainer : styles.listContent}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={
          notificationsQuery.isFetchingNextPage ? (
            <View style={styles.footerLoader}>
              <Skeleton width="80%" height={16} />
              <Skeleton width="45%" height={12} />
            </View>
          ) : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={notificationsQuery.isRefetching && !notificationsQuery.isFetchingNextPage}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        onEndReached={() => {
          if (notificationsQuery.hasNextPage && !notificationsQuery.isFetchingNextPage) {
            void notificationsQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  backButtonPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  headerTitle: {
    flex: 1,
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  markAllButton: {
    minHeight: TOUCH_TARGET_MIN,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  markAllPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  markAllDisabled: {
    opacity: 0.45,
  },
  markAllText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.primary,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  emptyContainer: {
    flexGrow: 1,
  },
  stateWrap: {
    padding: spacing.base,
    gap: spacing.md,
  },
  skeletonWrap: {
    padding: spacing.base,
    gap: spacing.md,
  },
  skeletonCard: {
    gap: spacing.sm,
  },
  footerLoader: {
    padding: spacing.base,
    gap: spacing.xs,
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
