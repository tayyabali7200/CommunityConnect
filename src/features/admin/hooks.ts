import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  ADMIN_QUEUE_PAGE_SIZE,
  approveMember,
  COMMUNITY_UPDATES_PAGE_SIZE,
  deletePost,
  getAdminPost,
  getAdminQueue,
  getCommunityStats,
  getCommunityUpdates,
  getMembers,
  getPostUpdates,
  regenerateInviteCode,
  removeMember,
  updatePost,
  type AdminUpdatePostParams,
} from '@/features/admin/api';
import {
  type AdminQueueItem,
  type CommunityStats,
  type CommunityUpdateItem,
  type DeletePostResult,
  type MemberItem,
  type PostUpdateItem,
  type QueueFilter,
} from '@/features/admin/schemas';
import { prefetchPhotoUrls } from '@/features/posts/hooks';
import { type AppError } from '@/lib/errors';

export function useAdminQueue(
  communityId: string | null,
  filter: QueueFilter,
  enabled: boolean = true,
) {
  const queryClient = useQueryClient();

  return useInfiniteQuery<AdminQueueItem[], AppError>({
    queryKey: ['admin-queue', communityId, filter],
    queryFn: async ({ pageParam }) => {
      const page = await getAdminQueue({
        communityId: communityId!,
        filter,
        limit: ADMIN_QUEUE_PAGE_SIZE,
        offset: typeof pageParam === 'number' ? pageParam : 0,
      });
      await prefetchPhotoUrls(
        queryClient,
        page.map((item) => item.photo_path),
      );
      return page;
    },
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
  const queryClient = useQueryClient();

  return useInfiniteQuery<CommunityUpdateItem[], AppError>({
    queryKey: ['community-updates', communityId],
    queryFn: async ({ pageParam }) => {
      const page = await getCommunityUpdates(
        communityId!,
        COMMUNITY_UPDATES_PAGE_SIZE,
        typeof pageParam === 'number' ? pageParam : 0,
      );
      await prefetchPhotoUrls(
        queryClient,
        page.flatMap((item) => [item.post_photo_path, item.resolution_photo_path]),
      );
      return page;
    },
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
        queryClient.invalidateQueries({ queryKey: ['community-stats', variables.communityId] }),
        queryClient.invalidateQueries({ queryKey: ['feed', variables.communityId] }),
      ]);
    },
  });
}

export function useMembers(communityId: string | null, enabled: boolean = true) {
  return useQuery<MemberItem[], AppError>({
    queryKey: ['members', communityId],
    queryFn: () => getMembers(communityId!),
    enabled: Boolean(communityId) && enabled,
  });
}

export function useApproveMember(communityId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, { userId: string }>({
    mutationFn: ({ userId }) => approveMember(communityId!, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members', communityId] });
    },
  });
}

export function useRemoveMember(communityId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, { userId: string }>({
    mutationFn: ({ userId }) => removeMember(communityId!, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members', communityId] });
    },
  });
}

export function useRegenerateInviteCode(communityId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<string, AppError, void>({
    mutationFn: () => regenerateInviteCode(communityId!),
    onSuccess: (newCode) => {
      queryClient.setQueryData(['invite-code', communityId], newCode);
      void queryClient.invalidateQueries({ queryKey: ['invite-code', communityId] });
    },
  });
}

export function useCommunityStats(communityId: string | null) {
  return useQuery<CommunityStats, AppError>({
    queryKey: ['community-stats', communityId],
    queryFn: () => getCommunityStats(communityId!),
    enabled: Boolean(communityId),
  });
}

export function useDeletePost(communityId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<DeletePostResult, AppError, { postId: string }>({
    mutationFn: ({ postId }) => deletePost(postId),
    onSuccess: (_result, { postId }) => {
      queryClient.removeQueries({ queryKey: ['admin-post', postId] });
      queryClient.removeQueries({ queryKey: ['post', postId] });
      queryClient.removeQueries({ queryKey: ['post-updates', postId] });
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-queue', communityId] }),
        queryClient.invalidateQueries({ queryKey: ['community-updates', communityId] }),
        queryClient.invalidateQueries({ queryKey: ['community-stats', communityId] }),
        queryClient.invalidateQueries({ queryKey: ['feed', communityId] }),
      ]);
    },
  });
}
