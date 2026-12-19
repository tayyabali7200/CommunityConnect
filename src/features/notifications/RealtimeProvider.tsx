import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { useSession } from '@/features/auth/SessionProvider';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NotificationToast } from '@/features/notifications/components/NotificationToast';
import {
  NOTIFICATIONS_QUERY_KEY,
  UNREAD_COUNT_QUERY_KEY,
  useMarkRead,
} from '@/features/notifications/hooks';
import {
  routeForNotification,
  type NotificationItem,
  type NotificationType,
} from '@/features/notifications/routing';
import { supabase } from '@/lib/supabase';

interface RealtimeNotificationRow {
  id?: unknown;
  community_id?: unknown;
  post_id?: unknown;
  type?: unknown;
  message?: unknown;
  created_at?: unknown;
}

function isNotificationType(value: unknown): value is NotificationType {
  return (
    value === 'status_changed' ||
    value === 'admin_response' ||
    value === 'membership_approved' ||
    value === 'membership_removed'
  );
}

/**
 * Subscribes logged-in users to live notification INSERT events via Supabase Realtime,
 * keeps feeds/community state fresh, shows an in-app toast banner, and refetches unread count
 * when returning to the foreground.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const { user } = useSession();
  const { communities, setActiveCommunityId } = useActiveCommunity();
  const markRead = useMarkRead();
  const [toastItem, setToastItem] = useState<NotificationItem | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!user?.id) {
      return;
    }

    const userId = user.id;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as RealtimeNotificationRow;
          void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
          void queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_QUERY_KEY });

          const communityId = typeof row.community_id === 'string' ? row.community_id : null;
          const postId = typeof row.post_id === 'string' ? row.post_id : null;
          const type = isNotificationType(row.type) ? row.type : null;

          if (postId && communityId) {
            void Promise.all([
              queryClient.invalidateQueries({ queryKey: ['feed', communityId] }),
              queryClient.invalidateQueries({ queryKey: ['post', postId] }),
              queryClient.invalidateQueries({ queryKey: ['post-updates', postId] }),
              queryClient.invalidateQueries({ queryKey: ['community-updates', communityId] }),
              queryClient.invalidateQueries({ queryKey: ['community-stats', communityId] }),
              queryClient.invalidateQueries({ queryKey: ['admin-queue', communityId] }),
            ]);
          }

          if (type === 'membership_approved' || type === 'membership_removed') {
            void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
          }

          const isInboxFocused = pathnameRef.current?.includes('/notifications') ?? false;
          if (
            !isInboxFocused &&
            typeof row.id === 'string' &&
            communityId &&
            type &&
            typeof row.message === 'string'
          ) {
            setToastItem({
              id: row.id,
              community_id: communityId,
              community_name: null,
              post_id: postId,
              type,
              message: row.message,
              read_at: null,
              created_at:
                typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
            });
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, user?.id]);

  // Fallback for dropped Realtime connections when returning to the foreground.
  useEffect(() => {
    if (!user?.id) {
      return;
    }

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_QUERY_KEY });
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, [queryClient, user?.id]);

  const handleDismiss = useCallback(() => {
    setToastItem(null);
  }, []);

  const handlePressToast = useCallback(() => {
    if (!toastItem) return;
    const item = toastItem;
    setToastItem(null);

    markRead.mutate({ id: item.id });

    const target = routeForNotification(item);
    if (target.kind === 'switch_community') {
      router.push('/(app)/communities/switch');
      return;
    }

    const isStillActiveMember = communities.some(
      (c) => c.id === target.communityId && c.status === 'active',
    );
    if (isStillActiveMember) {
      setActiveCommunityId(target.communityId);
    }

    if (target.kind === 'post') {
      router.push({ pathname: '/(app)/post/[id]', params: { id: target.postId } });
      return;
    }

    router.push('/(app)/(tabs)/feed');
  }, [communities, markRead, router, setActiveCommunityId, toastItem]);

  return (
    <>
      {children}
      <NotificationToast
        message={toastItem?.message ?? null}
        onPress={handlePressToast}
        onDismiss={handleDismiss}
      />
    </>
  );
}
