export type NotificationType =
  'status_changed' | 'admin_response' | 'membership_approved' | 'membership_removed';

export interface NotificationItem {
  id: string;
  community_id: string;
  community_name: string | null;
  post_id: string | null;
  type: NotificationType;
  message: string;
  read_at: string | null;
  created_at: string;
}

export type NotificationRoute =
  | {
      kind: 'post';
      communityId: string;
      postId: string;
    }
  | {
      kind: 'feed';
      communityId: string;
    }
  | {
      kind: 'switch_community';
    };

/**
 * Formats the unread notification badge count: hidden at 0, "1".."9" up to 9, "9+" above 9.
 */
export function formatUnreadBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) {
    return null;
  }
  if (count > 9) {
    return '9+';
  }
  return String(Math.floor(count));
}

/**
 * Pure routing helper mapping a notification row to its navigation destination.
 */
export function routeForNotification(
  notification: Pick<NotificationItem, 'type' | 'community_id' | 'post_id'>,
): NotificationRoute {
  switch (notification.type) {
    case 'status_changed':
    case 'admin_response':
      if (notification.post_id) {
        return {
          kind: 'post',
          communityId: notification.community_id,
          postId: notification.post_id,
        };
      }
      return {
        kind: 'feed',
        communityId: notification.community_id,
      };
    case 'membership_approved':
      return {
        kind: 'feed',
        communityId: notification.community_id,
      };
    case 'membership_removed':
      return {
        kind: 'switch_community',
      };
  }
}
