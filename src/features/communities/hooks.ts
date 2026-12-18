import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/SessionProvider';
import {
  createCommunity,
  getInviteCode,
  joinByCode,
  listMyCommunities,
  requestToJoin,
  searchCommunities,
  type CommunitySearchResult,
} from '@/features/communities/api';
import { type CommunityMembership } from '@/features/communities/resolveActiveCommunity';
import { type AppError } from '@/lib/errors';

const SEARCH_DEBOUNCE_MS = 300;

export function useMyCommunities() {
  const { user } = useSession();

  return useQuery<CommunityMembership[], AppError>({
    queryKey: ['my-communities', user?.id ?? null],
    queryFn: () => listMyCommunities(user!.id),
    enabled: Boolean(user?.id),
  });
}

export function useInviteCode(communityId: string | null) {
  return useQuery<string | null, AppError>({
    queryKey: ['community-invite', communityId],
    queryFn: () => getInviteCode(communityId!),
    enabled: Boolean(communityId),
  });
}

export function useCreateCommunity() {
  const queryClient = useQueryClient();

  return useMutation<string, AppError, { name: string; description?: string }>({
    mutationFn: ({ name, description }) => createCommunity(name, description),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    },
  });
}

export function useJoinByCode() {
  const queryClient = useQueryClient();

  return useMutation<string, AppError, { code: string }>({
    mutationFn: ({ code }) => joinByCode(code),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    },
  });
}

export function useRequestToJoin() {
  const queryClient = useQueryClient();

  return useMutation<void, AppError, { communityId: string }>({
    mutationFn: ({ communityId }) => requestToJoin(communityId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    },
  });
}

export function useSearchCommunities(query: string) {
  const [debouncedQuery, setDebouncedQuery] = useState(query);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  const trimmed = debouncedQuery.trim();

  return useQuery<CommunitySearchResult[], AppError>({
    queryKey: ['search-communities', trimmed],
    queryFn: () => searchCommunities(trimmed),
    enabled: trimmed.length >= 2,
  });
}
