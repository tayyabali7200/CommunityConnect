import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  getNotifications,
  getUnreadCount,
  markAllRead,
  markRead,
  NOTIFICATIONS_PAGE_SIZE,
} from '@/features/notifications/api';
import { type NotificationItem } from '@/features/notifications/routing';
import { type AppError } from '@/lib/errors';

export const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const;
export const UNREAD_COUNT_QUERY_KEY = ['unread-count'] as const;

export function useNotifications(enabled: boolean = true) {
  return useInfiniteQuery<NotificationItem[], AppError>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: ({ pageParam }) =>
      getNotifications(typeof pageParam === 'number' ? pageParam : 0, NOTIFICATIONS_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < NOTIFICATIONS_PAGE_SIZE) {
        return undefined;
      }
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
    enabled,
  });
}

export function useUnreadCount(enabled: boolean = true) {
  return useQuery<number, AppError>({
    queryKey: UNREAD_COUNT_QUERY_KEY,
    queryFn: getUnreadCount,
    enabled,
  });
}

interface MarkReadContext {
  previousList: InfiniteData<NotificationItem[]> | undefined;
  previousCount: number | undefined;
}

export function useMarkRead() {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, { id: string }, MarkReadContext>({
    mutationFn: ({ id }) => markRead(id),
    onMutate: async ({ id }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
        queryClient.cancelQueries({ queryKey: UNREAD_COUNT_QUERY_KEY }),
      ]);

      const previousList =
        queryClient.getQueryData<InfiniteData<NotificationItem[]>>(NOTIFICATIONS_QUERY_KEY);
      const previousCount = queryClient.getQueryData<number>(UNREAD_COUNT_QUERY_KEY);

      let wasUnread = false;
      const nowIso = new Date().toISOString();

      if (previousList) {
        const nextPages = previousList.pages.map((page) =>
          page.map((item) => {
            if (item.id === id && item.read_at === null) {
              wasUnread = true;
              return { ...item, read_at: nowIso };
            }
            return item;
          }),
        );
        if (wasUnread) {
          queryClient.setQueryData<InfiniteData<NotificationItem[]>>(NOTIFICATIONS_QUERY_KEY, {
            ...previousList,
            pages: nextPages,
          });
        }
      }

      if (wasUnread && typeof previousCount === 'number') {
        queryClient.setQueryData<number>(UNREAD_COUNT_QUERY_KEY, Math.max(0, previousCount - 1));
      }

      return { previousList, previousCount };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousList !== undefined) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previousList);
      }
      if (context?.previousCount !== undefined) {
        queryClient.setQueryData(UNREAD_COUNT_QUERY_KEY, context.previousCount);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_QUERY_KEY });
    },
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, void, MarkReadContext>({
    mutationFn: markAllRead,
    onMutate: async () => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
        queryClient.cancelQueries({ queryKey: UNREAD_COUNT_QUERY_KEY }),
      ]);

      const previousList =
        queryClient.getQueryData<InfiniteData<NotificationItem[]>>(NOTIFICATIONS_QUERY_KEY);
      const previousCount = queryClient.getQueryData<number>(UNREAD_COUNT_QUERY_KEY);

      const nowIso = new Date().toISOString();
      if (previousList) {
        queryClient.setQueryData<InfiniteData<NotificationItem[]>>(NOTIFICATIONS_QUERY_KEY, {
          ...previousList,
          pages: previousList.pages.map((page) =>
            page.map((item) => (item.read_at === null ? { ...item, read_at: nowIso } : item)),
          ),
        });
      }

      queryClient.setQueryData<number>(UNREAD_COUNT_QUERY_KEY, 0);

      return { previousList, previousCount };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousList !== undefined) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previousList);
      }
      if (context?.previousCount !== undefined) {
        queryClient.setQueryData(UNREAD_COUNT_QUERY_KEY, context.previousCount);
      }
    },
    onSettled: () => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: UNREAD_COUNT_QUERY_KEY }),
      ]);
    },
  });
}
