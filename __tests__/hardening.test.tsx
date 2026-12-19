import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import { type ReactNode } from 'react';

import AppGroupLayout from '../app/(app)/_layout';
import AuthGroupLayout from '../app/(auth)/_layout';
import CreatePostScreen from '../app/(app)/(tabs)/create';
import FeedScreen from '../app/(app)/(tabs)/feed';

import { ErrorFallbackView } from '@/components/AppErrorBoundary';
import { OfflineHint } from '@/components/ui';
import { AdminPostActions } from '@/features/admin/components/AdminPostActions';
import { allowedNextStatuses, isFinal } from '@/features/admin/statusRules';
import { joinByCode } from '@/features/communities/api';
import { PostCard } from '@/features/posts/components/PostCard';
import { createPostSchema, type PostItem } from '@/features/posts/schemas';
import { AppError, toAppError } from '@/lib/errors';
import { shouldRetryQuery } from '@/lib/queryClient';
import { type PostStatus } from '@/theme';

const mockRpc = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterPush = jest.fn();
const mockRouterNavigate = jest.fn();
const mockUseSession = jest.fn();
const mockUseActiveCommunity = jest.fn();
const mockUseFeed = jest.fn();
const mockUseCreatePost = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    auth: {
      signOut: jest.fn(),
    },
    storage: {
      from: () => ({
        upload: jest.fn(),
        remove: jest.fn(),
        createSignedUrls: jest.fn(),
      }),
    },
  },
}));

jest.mock('expo-router', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    useRouter: () => ({
      replace: mockRouterReplace,
      push: mockRouterPush,
      navigate: mockRouterNavigate,
      back: jest.fn(),
    }),
    Redirect: ({ href }: { href: string }) => React.createElement(Text, null, `REDIRECT:${href}`),
    Stack: ({ children }: { children?: ReactNode }) => children ?? null,
  };
});

jest.mock('@/features/auth/SessionProvider', () => ({
  useSession: () => mockUseSession(),
}));

jest.mock('@/features/communities/ActiveCommunityProvider', () => ({
  ActiveCommunityProvider: ({ children }: { children: ReactNode }) => children,
  useActiveCommunity: () => mockUseActiveCommunity(),
}));

jest.mock('@/features/notifications/RealtimeProvider', () => ({
  RealtimeProvider: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('@/features/posts/hooks', () => ({
  useFeed: (...args: unknown[]) => mockUseFeed(...args),
  useCreatePost: () => mockUseCreatePost(),
  usePhotoUrl: () => ({ data: null, isLoading: false, isError: false }),
}));

jest.mock('@/features/admin/hooks', () => ({
  useCommunityStats: () => ({ data: undefined, isLoading: false, isError: false }),
}));

jest.mock('@/features/votes/hooks', () => ({
  useVote: () => ({
    vote: jest.fn(),
    isVoting: () => false,
    errorMessage: null,
    clearError: jest.fn(),
  }),
}));

jest.mock('@/features/posts/photo', () => ({
  POST_PHOTOS_BUCKET: 'post-photos',
  pickFromCamera: jest.fn(),
  pickFromGallery: jest.fn(),
  uploadPostPhoto: jest.fn(),
  removePostPhotoBestEffort: jest.fn(),
}));

function withQueryClient(children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUseActiveCommunity.mockReturnValue({
    activeCommunity: { id: 'comm-1', name: 'Oakwood Heights', description: null },
    role: 'member',
    isAdmin: false,
    isLoading: false,
  });
  mockUseCreatePost.mockReturnValue({
    mutateAsync: jest.fn(),
    isPending: false,
  });
});

describe('toAppError mappings', () => {
  it('maps rate limits, access revocation, deleted posts, auth expiry, and timeouts cleanly', () => {
    expect(toAppError({ message: 'Too many attempts. Please try again later.' })).toMatchObject({
      code: 'RATE_LIMITED',
      userMessage: 'Too many attempts. Please try again later.',
    });
    expect(toAppError({ message: 'Posting limit reached. Please try again later.' })).toMatchObject(
      {
        code: 'POST_RATE_LIMITED',
        userMessage: 'Posting limit reached. Please try again later.',
      },
    );
    expect(toAppError({ message: 'Active community membership required' })).toMatchObject({
      code: 'ACCESS_REVOKED',
      userMessage: 'You no longer have access to this community.',
    });
    expect(toAppError({ message: 'Not authorized to view this post' })).toMatchObject({
      code: 'POST_NOT_FOUND',
      userMessage: 'This post is no longer available.',
    });
    expect(toAppError({ message: 'JWT expired' })).toMatchObject({
      code: 'AUTH_EXPIRED',
    });
    expect(toAppError({ message: 'Request timed out' })).toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('never leaks raw unknown server messages', () => {
    const mapped = toAppError({ message: 'pg_internal detail for secret@gmail.com token=xyz' });
    expect(mapped.code).toBe('UNKNOWN_ERROR');
    expect(mapped.userMessage).toBe('Something went wrong. Please try again.');
    expect(mapped.userMessage).not.toContain('secret@gmail.com');
  });
});

describe('shouldRetryQuery', () => {
  it('retries once only for NETWORK_ERROR', () => {
    expect(shouldRetryQuery(0, new AppError('NETWORK_ERROR', 'offline'))).toBe(true);
    expect(shouldRetryQuery(1, new AppError('NETWORK_ERROR', 'offline'))).toBe(false);
    expect(shouldRetryQuery(0, new AppError('AUTH_EXPIRED', 'expired'))).toBe(false);
    expect(shouldRetryQuery(0, new AppError('NOT_ALLOWED', 'denied'))).toBe(false);
    expect(shouldRetryQuery(0, new AppError('UNKNOWN_ERROR', 'unknown'))).toBe(false);
    expect(shouldRetryQuery(0, new Error('generic'))).toBe(false);
  });
});

describe('joinByCode NULL response handling', () => {
  it('turns a NULL RPC result into INVALID_INVITE_CODE AppError', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: null });

    await expect(joinByCode('COMM-ABCD')).rejects.toMatchObject({
      code: 'INVALID_INVITE_CODE',
      userMessage: "That invite code doesn't exist. Check it and try again.",
    });
  });
});

describe('edge case schema inputs', () => {
  it('rejects whitespace-only, accepts 500-char and emoji bodies', () => {
    expect(
      createPostSchema.safeParse({
        body: '               ',
        category: 'general',
        isAnonymous: false,
      }).success,
    ).toBe(false);
    expect(
      createPostSchema.safeParse({
        body: 'a'.repeat(500),
        category: 'general',
        isAnonymous: false,
      }).success,
    ).toBe(true);
    expect(
      createPostSchema.safeParse({
        body: 'Streetlight broken near park gate 🚨💡',
        category: 'security',
        isAnonymous: true,
      }).success,
    ).toBe(true);
  });
});

describe('statusRules matrix (all 25 pairs)', () => {
  const allStatuses: PostStatus[] = [
    'pending',
    'under_review',
    'in_progress',
    'resolved',
    'rejected',
  ];
  const expected: Record<PostStatus, PostStatus[]> = {
    pending: ['under_review', 'in_progress', 'resolved', 'rejected'],
    under_review: ['in_progress', 'resolved', 'rejected'],
    in_progress: ['resolved', 'rejected'],
    resolved: [],
    rejected: [],
  };

  it('matches the exact transition table for every status pair', () => {
    for (const from of allStatuses) {
      const allowed = allowedNextStatuses(from);
      for (const to of allStatuses) {
        expect(allowed.includes(to)).toBe(expected[from].includes(to));
      }
      expect(isFinal(from)).toBe(expected[from].length === 0);
    }
  });
});

describe('PostCard anonymity', () => {
  it('never renders author_name when is_anonymous is true even if provided', async () => {
    const post: PostItem = {
      id: 'p-1',
      community_id: 'comm-1',
      body: 'Water pressure dropped sharply on floor three.',
      category: 'water_power',
      photo_path: null,
      is_anonymous: true,
      status: 'pending',
      urgency: null,
      score: 4,
      my_vote: null,
      created_at: new Date().toISOString(),
      author_name: 'LEAKED_NAME',
      is_mine: false,
    };

    const { getByText, queryByText } = await render(
      <PostCard post={post} onPress={jest.fn()} onVote={jest.fn()} />,
    );

    expect(getByText('Anonymous Member')).toBeTruthy();
    expect(queryByText('LEAKED_NAME')).toBeNull();
  });
});

describe('OfflineHint & ErrorFallbackView', () => {
  it('renders offline message verbatim', async () => {
    const { getByText } = await render(<OfflineHint />);
    expect(getByText('You appear to be offline. Pull down to retry.')).toBeTruthy();
  });

  it('renders calm fallback without stack trace in non-dev mode', async () => {
    const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;

    try {
      const err = new Error('boom');
      err.stack = 'SECRET_STACK_TRACE';
      const { getByText, queryByText } = await render(
        <ErrorFallbackView error={err} onRetry={jest.fn()} />,
      );

      expect(getByText('Something went wrong')).toBeTruthy();
      expect(getByText('Try again')).toBeTruthy();
      expect(queryByText('SECRET_STACK_TRACE')).toBeNull();
    } finally {
      (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
    }
  });
});

describe('FeedScreen states', () => {
  it('renders loading skeletons, empty state, offline error state, and post data', async () => {
    mockUseFeed.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      isRefetching: false,
      isFetchingNextPage: false,
      hasNextPage: false,
      refetch: jest.fn(),
      fetchNextPage: jest.fn(),
    });
    const loading = await render(withQueryClient(<FeedScreen />));
    expect(loading.queryByText('No reports yet. Be the first to report an issue.')).toBeNull();

    mockUseFeed.mockReturnValue({
      data: { pages: [[]] },
      isLoading: false,
      isError: false,
      isRefetching: false,
      isFetchingNextPage: false,
      hasNextPage: false,
      refetch: jest.fn(),
      fetchNextPage: jest.fn(),
    });
    const empty = await render(withQueryClient(<FeedScreen />));
    expect(empty.getByText('No reports yet. Be the first to report an issue.')).toBeTruthy();

    mockUseFeed.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new AppError('NETWORK_ERROR', "Can't reach the server. Check your connection."),
      isRefetching: false,
      isFetchingNextPage: false,
      hasNextPage: false,
      refetch: jest.fn(),
      fetchNextPage: jest.fn(),
    });
    const err = await render(withQueryClient(<FeedScreen />));
    expect(err.getByText('You appear to be offline. Pull down to retry.')).toBeTruthy();

    mockUseFeed.mockReturnValue({
      data: {
        pages: [
          [
            {
              id: 'p-10',
              community_id: 'comm-1',
              body: 'Broken railing near the east stairwell.',
              category: 'infrastructure',
              photo_path: null,
              is_anonymous: false,
              status: 'pending',
              urgency: null,
              score: 2,
              my_vote: null,
              created_at: new Date().toISOString(),
              author_name: 'Maya Lin',
              is_mine: false,
            },
          ],
        ],
      },
      isLoading: false,
      isError: false,
      isRefetching: false,
      isFetchingNextPage: false,
      hasNextPage: false,
      refetch: jest.fn(),
      fetchNextPage: jest.fn(),
    });
    const data = await render(withQueryClient(<FeedScreen />));
    expect(data.getByText('Broken railing near the east stairwell.')).toBeTruthy();
  });
});

describe('CreatePostScreen validation', () => {
  it('disables submit until valid and displays exact anonymous helper text', async () => {
    const { getByLabelText, getByText } = await render(withQueryClient(<CreatePostScreen />));

    expect(
      getByText(
        "Other members will see 'Anonymous Member'. The community Admin can still see who you are.",
      ),
    ).toBeTruthy();

    expect(getByLabelText('Submit report').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });
});

describe('AdminPostActions', () => {
  const basePost = {
    id: 'p-1',
    body: 'Water leak near gate',
    category: 'water_power' as const,
    photo_path: null,
    is_anonymous: false,
    status: 'under_review' as PostStatus,
    urgency: null,
    score: 5,
    created_at: new Date().toISOString(),
    author_id: 'u-1',
    author_name: 'Maya Lin',
    author_email: 'maya@example.invalid',
  };

  it('offers only allowed next statuses from under_review', async () => {
    const { getByText, queryByText } = await render(
      <AdminPostActions post={basePost} isSubmitting={false} onSubmit={jest.fn()} />,
    );

    expect(getByText('Under Review (current)')).toBeTruthy();
    expect(getByText('In Progress')).toBeTruthy();
    expect(getByText('Resolved')).toBeTruthy();
    expect(getByText('Rejected')).toBeTruthy();
    expect(queryByText('Pending')).toBeNull();
  });

  it('hides controls and shows closed notice for final posts', async () => {
    const { getByText, queryByText } = await render(
      <AdminPostActions
        post={{ ...basePost, status: 'resolved' }}
        isSubmitting={false}
        onSubmit={jest.fn()}
      />,
    );

    expect(getByText('This issue is closed')).toBeTruthy();
    expect(queryByText('Save update')).toBeNull();
  });
});

describe('route guards', () => {
  it('redirects logged-out user from (app) to /(auth)/login', async () => {
    mockUseSession.mockReturnValue({ session: null, isLoading: false, isRecovering: false });
    const { getByText } = await render(<AppGroupLayout />);
    expect(getByText('REDIRECT:/(auth)/login')).toBeTruthy();
  });

  it('redirects logged-in user from (auth) to /(app)/(tabs)/feed unless recovering', async () => {
    mockUseSession.mockReturnValue({
      session: { user: { id: 'u1' } },
      isLoading: false,
      isRecovering: false,
    });
    const signedIn = await render(<AuthGroupLayout />);
    expect(signedIn.getByText('REDIRECT:/(app)/(tabs)/feed')).toBeTruthy();

    mockUseSession.mockReturnValue({
      session: { user: { id: 'u1' } },
      isLoading: false,
      isRecovering: true,
    });
    const recovering = await render(<AuthGroupLayout />);
    expect(recovering.queryByText('REDIRECT:/(app)/(tabs)/feed')).toBeNull();
  });
});
