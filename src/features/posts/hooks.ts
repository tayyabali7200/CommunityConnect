import {
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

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

/**
 * Fetches signed URLs for all uncached paths in a loaded page in ONE batch request
 * and seeds each `['post-photo-url', path]` cache entry so cards don't trigger N+1 calls.
 */
export async function prefetchPhotoUrls(
  queryClient: QueryClient,
  paths: (string | null | undefined)[],
): Promise<void> {
  const uniquePaths = Array.from(
    new Set(paths.filter((path): path is string => typeof path === 'string' && path.length > 0)),
  );
  if (uniquePaths.length === 0) return;

  const missingPaths = uniquePaths.filter((path) => {
    const state = queryClient.getQueryState<string | null>(['post-photo-url', path]);
    if (!state?.data) return true;
    return Date.now() - state.dataUpdatedAt >= PHOTO_URL_STALE_MS;
  });

  if (missingPaths.length === 0) return;

  try {
    const urlMap = await getPhotoUrls(missingPaths);
    for (const path of missingPaths) {
      if (urlMap[path]) {
        queryClient.setQueryData<string | null>(['post-photo-url', path], urlMap[path]);
      }
    }
  } catch {
    // Non-fatal: individual PostPhoto components fall back cleanly if signing fails.
  }
}

export function useFeed(
  communityId: string | null,
  category: CategoryKey | null = null,
  sort: 'new' | 'top' = 'new',
) {
  const queryClient = useQueryClient();

  return useInfiniteQuery<PostItem[], AppError>({
    queryKey: ['feed', communityId, category ?? 'all', sort],
    queryFn: async ({ pageParam }) => {
      const page = await getFeed({
        communityId: communityId!,
        category,
        sort,
        limit: FEED_PAGE_SIZE,
        offset: typeof pageParam === 'number' ? pageParam : 0,
      });
      await prefetchPhotoUrls(
        queryClient,
        page.map((post) => post.photo_path),
      );
      return page;
    },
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
