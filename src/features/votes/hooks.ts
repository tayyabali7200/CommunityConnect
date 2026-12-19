import { type InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { type PostItem } from '@/features/posts/schemas';
import { castVote, type CastVoteResult } from '@/features/votes/api';
import {
  applyVote,
  normalizeMyVote,
  voteValueToSend,
  type MyVote,
  type VoteState,
  type VoteValue,
} from '@/features/votes/applyVote';
import { type AppError } from '@/lib/errors';

interface VoteVariables {
  postId: string;
  tapped: VoteValue;
  current: VoteState;
}

interface VoteContext {
  previous: VoteState;
}

function patchPostInFeedCache(
  data: InfiniteData<PostItem[]> | undefined,
  postId: string,
  next: VoteState,
): InfiniteData<PostItem[]> | undefined {
  if (!data) return data;

  let changed = false;
  const pages = data.pages.map((page) => {
    let pageChanged = false;
    const nextPage = page.map((post) => {
      if (post.id !== postId) return post;
      if (post.score === next.score && normalizeMyVote(post.my_vote) === next.myVote) {
        return post;
      }
      pageChanged = true;
      changed = true;
      return {
        ...post,
        score: next.score,
        my_vote: next.myVote,
      };
    });
    return pageChanged ? nextPage : page;
  });

  return changed ? { ...data, pages } : data;
}

function patchPostCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  communityId: string,
  postId: string,
  next: VoteState,
) {
  queryClient.setQueriesData<InfiniteData<PostItem[]>>({ queryKey: ['feed', communityId] }, (old) =>
    patchPostInFeedCache(old, postId, next),
  );

  queryClient.setQueryData<PostItem | null>(['post', postId], (old) => {
    if (!old) return old;
    return {
      ...old,
      score: next.score,
      my_vote: next.myVote,
    };
  });
}

function findCurrentVoteState(
  queryClient: ReturnType<typeof useQueryClient>,
  communityId: string,
  postId: string,
  fallback: VoteState,
): VoteState {
  const detail = queryClient.getQueryData<PostItem | null>(['post', postId]);
  if (detail) {
    return { score: detail.score, myVote: normalizeMyVote(detail.my_vote) };
  }

  const feeds = queryClient.getQueriesData<InfiniteData<PostItem[]>>({
    queryKey: ['feed', communityId],
  });
  for (const [, feed] of feeds) {
    if (!feed) continue;
    for (const page of feed.pages) {
      const match = page.find((post) => post.id === postId);
      if (match) {
        return { score: match.score, myVote: normalizeMyVote(match.my_vote) };
      }
    }
  }

  return fallback;
}

/**
 * Optimistic vote mutation for a community.
 * Updates every cached feed variant (all sorts/categories) and the post detail cache,
 * rolls back only the affected post on error, and reconciles with server truth on success.
 */
export function useVote(communityId: string | null) {
  const queryClient = useQueryClient();
  const pendingRef = useRef<Set<string>>(new Set());
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mutation = useMutation<CastVoteResult, AppError, VoteVariables, VoteContext>({
    mutationFn: async ({ postId, tapped, current }) => {
      const optimistic = applyVote(current, tapped);
      return castVote(postId, voteValueToSend(optimistic.myVote));
    },
    onMutate: async ({ postId, tapped, current }) => {
      setErrorMessage(null);
      const targetCommunity = communityId ?? '';

      await Promise.all([
        queryClient.cancelQueries({ queryKey: ['feed', targetCommunity] }),
        queryClient.cancelQueries({ queryKey: ['post', postId] }),
      ]);

      const previous = findCurrentVoteState(queryClient, targetCommunity, postId, current);
      const optimistic = applyVote(previous, tapped);
      patchPostCaches(queryClient, targetCommunity, postId, optimistic);

      return { previous };
    },
    onError: (error, { postId }, context) => {
      if (context) {
        patchPostCaches(queryClient, communityId ?? '', postId, context.previous);
      }
      setErrorMessage(error.userMessage);
    },
    onSuccess: (result, { postId }) => {
      patchPostCaches(queryClient, communityId ?? '', postId, {
        score: result.score,
        myVote: result.myVote,
      });
    },
    onSettled: (_data, _error, { postId }) => {
      pendingRef.current.delete(postId);
      setPendingIds((prev) => {
        if (!prev.has(postId)) return prev;
        const next = new Set(prev);
        next.delete(postId);
        return next;
      });
    },
  });

  const vote = useCallback(
    (postId: string, tapped: VoteValue, current: { score: number; myVote: MyVote }) => {
      if (!communityId || pendingRef.current.has(postId)) {
        return;
      }

      pendingRef.current.add(postId);
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.add(postId);
        return next;
      });

      mutation.mutate({ postId, tapped, current });
    },
    [communityId, mutation],
  );

  const isVoting = useCallback((postId: string) => pendingIds.has(postId), [pendingIds]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  return {
    vote,
    isVoting,
    errorMessage,
    clearError,
  };
}
