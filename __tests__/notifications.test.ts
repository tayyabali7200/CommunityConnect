import { render } from '@testing-library/react-native';
import { createElement } from 'react';

import { NotificationItem } from '@/features/notifications/components/NotificationItem';
import {
  formatUnreadBadge,
  routeForNotification,
  type NotificationItem as NotificationRecord,
} from '@/features/notifications/routing';

describe('routeForNotification', () => {
  it('routes status_changed and admin_response with post_id to post detail', () => {
    expect(
      routeForNotification({
        type: 'status_changed',
        community_id: 'comm-1',
        post_id: 'post-42',
      }),
    ).toEqual({
      kind: 'post',
      communityId: 'comm-1',
      postId: 'post-42',
    });

    expect(
      routeForNotification({
        type: 'admin_response',
        community_id: 'comm-1',
        post_id: 'post-99',
      }),
    ).toEqual({
      kind: 'post',
      communityId: 'comm-1',
      postId: 'post-99',
    });
  });

  it('falls back to feed when status_changed has a missing post_id', () => {
    expect(
      routeForNotification({
        type: 'status_changed',
        community_id: 'comm-1',
        post_id: null,
      }),
    ).toEqual({
      kind: 'feed',
      communityId: 'comm-1',
    });
  });

  it('routes membership_approved to feed and membership_removed to switch_community', () => {
    expect(
      routeForNotification({
        type: 'membership_approved',
        community_id: 'comm-2',
        post_id: null,
      }),
    ).toEqual({
      kind: 'feed',
      communityId: 'comm-2',
    });

    expect(
      routeForNotification({
        type: 'membership_removed',
        community_id: 'comm-2',
        post_id: null,
      }),
    ).toEqual({
      kind: 'switch_community',
    });
  });
});

describe('formatUnreadBadge', () => {
  it('returns null at 0, exact string up to 9, and "9+" above 9', () => {
    expect(formatUnreadBadge(0)).toBeNull();
    expect(formatUnreadBadge(3)).toBe('3');
    expect(formatUnreadBadge(9)).toBe('9');
    expect(formatUnreadBadge(10)).toBe('9+');
  });
});

describe('NotificationItem', () => {
  const baseNotification: NotificationRecord = {
    id: 'n-1',
    community_id: 'comm-1',
    community_name: 'Oakwood Heights',
    post_id: 'post-1',
    type: 'status_changed',
    message: 'Update on "Broken light": now In Progress.',
    read_at: null,
    created_at: new Date().toISOString(),
  };

  it('shows unread dot only when read_at is null', async () => {
    const onPress = jest.fn();
    const { queryByTestId, rerender } = await render(
      createElement(NotificationItem, { notification: baseNotification, onPress }),
    );

    expect(queryByTestId('notification-unread-dot')).toBeTruthy();

    await rerender(
      createElement(NotificationItem, {
        notification: { ...baseNotification, read_at: new Date().toISOString() },
        onPress,
      }),
    );

    expect(queryByTestId('notification-unread-dot')).toBeNull();
  });
});
