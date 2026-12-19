import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createPost,
  FEED_PAGE_SIZE,
  getFeed,
  getPhotoUrls,
  getPost,
  type CreatePostParams,
} from '@/features/posts/api';
import { type PostItem } from '@/features/posts/schemas';
import { type AppError } from '@/lib/errors';
import { type CategoryKey } from '@/theme';

const PHOTO_URL_STALE_MS = 50 * 60 * 1000;

export function useFeed(
  communityId: string | null,
  category: CategoryKey | null = null,
  sort: 'new' | 'top' = 'new',
) {
  return useInfiniteQuery<PostItem[], AppError>({
    queryKey: ['feed', communityId, category ?? 'all', sort],
    queryFn: ({ pageParam }) =>
      getFeed({
        communityId: communityId!,
        category,
        sort,
        limit: FEED_PAGE_SIZE,
        offset: typeof pageParam === 'number' ? pageParam : 0,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < FEED_PAGE_SIZE) {
        return undefined;
      }
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
    enabled: Boolean(communityId),
  });
}

export function usePost(postId: string | null) {
  return useQuery<PostItem | null, AppError>({
    queryKey: ['post', postId],
    queryFn: () => getPost(postId!),
    enabled: Boolean(postId),
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation<string, AppError, CreatePostParams>({
    mutationFn: (params) => createPost(params),
    onSuccess: (_postId, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['feed', variables.communityId] });
    },
  });
}

export function usePhotoUrl(path: string | null) {
  return useQuery<string | null, AppError>({
    queryKey: ['post-photo-url', path],
    queryFn: async () => {
      const urls = await getPhotoUrls([path!]);
      return urls[path!] ?? null;
    },
    enabled: Boolean(path),
    staleTime: PHOTO_URL_STALE_MS,
    gcTime: PHOTO_URL_STALE_MS + 5 * 60 * 1000,
  });
}
