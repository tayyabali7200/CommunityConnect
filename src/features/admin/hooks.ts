import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  ADMIN_QUEUE_PAGE_SIZE,
  COMMUNITY_UPDATES_PAGE_SIZE,
  getAdminPost,
  getAdminQueue,
  getCommunityUpdates,
  getPostUpdates,
  updatePost,
  type AdminUpdatePostParams,
} from '@/features/admin/api';
import {
  type AdminQueueItem,
  type CommunityUpdateItem,
  type PostUpdateItem,
  type QueueFilter,
} from '@/features/admin/schemas';
import { type AppError } from '@/lib/errors';

export function useAdminQueue(
  communityId: string | null,
  filter: QueueFilter,
  enabled: boolean = true,
) {
  return useInfiniteQuery<AdminQueueItem[], AppError>({
    queryKey: ['admin-queue', communityId, filter],
    queryFn: ({ pageParam }) =>
      getAdminQueue({
        communityId: communityId!,
        filter,
        limit: ADMIN_QUEUE_PAGE_SIZE,
        offset: typeof pageParam === 'number' ? pageParam : 0,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < ADMIN_QUEUE_PAGE_SIZE) {
        return undefined;
      }
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
    enabled: Boolean(communityId) && enabled,
  });
}

export function useAdminPost(postId: string | null, enabled: boolean = true) {
  return useQuery<AdminQueueItem | null, AppError>({
    queryKey: ['admin-post', postId],
    queryFn: () => getAdminPost(postId!),
    enabled: Boolean(postId) && enabled,
  });
}

export function usePostUpdates(postId: string | null) {
  return useQuery<PostUpdateItem[], AppError>({
    queryKey: ['post-updates', postId],
    queryFn: () => getPostUpdates(postId!),
    enabled: Boolean(postId),
  });
}

export function useCommunityUpdates(communityId: string | null, enabled: boolean = true) {
  return useInfiniteQuery<CommunityUpdateItem[], AppError>({
    queryKey: ['community-updates', communityId],
    queryFn: ({ pageParam }) =>
      getCommunityUpdates(
        communityId!,
        COMMUNITY_UPDATES_PAGE_SIZE,
        typeof pageParam === 'number' ? pageParam : 0,
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < COMMUNITY_UPDATES_PAGE_SIZE) {
        return undefined;
      }
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
    enabled: Boolean(communityId) && enabled,
  });
}

export function useAdminUpdatePost() {
  const queryClient = useQueryClient();

  return useMutation<string | null, AppError, AdminUpdatePostParams>({
    mutationFn: (params) => updatePost(params),
    onSuccess: (_updateId, variables) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-queue', variables.communityId] }),
        queryClient.invalidateQueries({ queryKey: ['admin-post', variables.postId] }),
        queryClient.invalidateQueries({ queryKey: ['post', variables.postId] }),
        queryClient.invalidateQueries({ queryKey: ['post-updates', variables.postId] }),
        queryClient.invalidateQueries({ queryKey: ['community-updates', variables.communityId] }),
        queryClient.invalidateQueries({ queryKey: ['feed', variables.communityId] }),
      ]);
    },
  });
}
