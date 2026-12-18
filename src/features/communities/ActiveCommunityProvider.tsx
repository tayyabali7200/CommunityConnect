import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useSession } from '@/features/auth/SessionProvider';
import { useMyCommunities } from '@/features/communities/hooks';
import {
  resolveActiveCommunity,
  type CommunityMembership,
  type MemberRole,
} from '@/features/communities/resolveActiveCommunity';
import { logger } from '@/lib/logger';

export interface ActiveCommunityContextValue {
  communities: CommunityMembership[];
  activeCommunity: CommunityMembership | null;
  role: MemberRole | null;
  isAdmin: boolean;
  setActiveCommunityId: (communityId: string) => void;
  isLoading: boolean;
}

const ActiveCommunityContext = createContext<ActiveCommunityContextValue | undefined>(undefined);

function getStorageKey(userId: string): string {
  return `activeCommunityId:${userId}`;
}

export function ActiveCommunityProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const communitiesQuery = useMyCommunities();

  const [storedSelection, setStoredSelection] = useState<{
    userId: string;
    id: string | null;
  } | null>(null);

  useEffect(() => {
    if (!userId) return;

    let isMounted = true;

    async function loadStoredId(uid: string) {
      let value: string | null = null;
      try {
        value = await AsyncStorage.getItem(getStorageKey(uid));
      } catch {
        logger.warn('Failed to read active community from storage');
      }
      if (isMounted) {
        setStoredSelection({ userId: uid, id: value });
      }
    }

    void loadStoredId(userId);

    return () => {
      isMounted = false;
    };
  }, [userId]);

  const communities = useMemo(
    () => (userId ? (communitiesQuery.data ?? []) : []),
    [communitiesQuery.data, userId],
  );
  const storageReady = Boolean(userId && storedSelection?.userId === userId);
  const effectiveStoredId = storageReady ? (storedSelection?.id ?? null) : null;
  const hasMembershipData = Boolean(userId && communitiesQuery.data !== undefined);

  const resolvedActiveId = useMemo(() => {
    if (!userId || !storageReady || !hasMembershipData) {
      return null;
    }
    return resolveActiveCommunity(communities, effectiveStoredId);
  }, [communities, effectiveStoredId, hasMembershipData, storageReady, userId]);

  useEffect(() => {
    if (!userId || !storageReady || !hasMembershipData) {
      return;
    }

    if (resolvedActiveId !== effectiveStoredId) {
      const key = getStorageKey(userId);
      if (resolvedActiveId) {
        void AsyncStorage.setItem(key, resolvedActiveId).catch(() => {
          logger.warn('Failed to persist resolved active community');
        });
      } else {
        void AsyncStorage.removeItem(key).catch(() => {
          logger.warn('Failed to clear active community from storage');
        });
      }
    }
  }, [effectiveStoredId, hasMembershipData, resolvedActiveId, storageReady, userId]);

  const setActiveCommunityId = useCallback(
    (communityId: string) => {
      if (!userId) return;
      setStoredSelection({ userId, id: communityId });
      void AsyncStorage.setItem(getStorageKey(userId), communityId).catch(() => {
        logger.warn('Failed to persist selected active community');
      });
    },
    [userId],
  );

  const activeCommunity = useMemo(() => {
    if (!resolvedActiveId) return null;
    return (
      communities.find((item) => item.id === resolvedActiveId && item.status === 'active') ?? null
    );
  }, [communities, resolvedActiveId]);

  const role: MemberRole | null = activeCommunity?.role ?? null;
  const isAdmin = role === 'admin';
  const isLoading = Boolean(userId) && (!storageReady || communitiesQuery.isLoading);

  return (
    <ActiveCommunityContext.Provider
      value={{
        communities,
        activeCommunity,
        role,
        isAdmin,
        setActiveCommunityId,
        isLoading,
      }}
    >
      {children}
    </ActiveCommunityContext.Provider>
  );
}

export function useActiveCommunity(): ActiveCommunityContextValue {
  const context = useContext(ActiveCommunityContext);
  if (!context) {
    throw new Error('useActiveCommunity must be used inside an ActiveCommunityProvider.');
  }
  return context;
}
