import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { AppError } from '@/lib/errors';

const STALE_TIME_MS = 30 * 1000;

let authExpiredHandler: (() => void) | null = null;
let authExpiredInFlight = false;

/**
 * Registers a callback invoked when any query or mutation fails with AUTH_EXPIRED.
 */
export function setAuthExpiredHandler(handler: (() => void) | null): void {
  authExpiredHandler = handler;
  authExpiredInFlight = false;
}

function handleGlobalError(error: unknown): void {
  if (error instanceof AppError && error.code === 'AUTH_EXPIRED' && authExpiredHandler) {
    if (authExpiredInFlight) return;
    authExpiredInFlight = true;
    try {
      authExpiredHandler();
    } finally {
      authExpiredInFlight = false;
    }
  }
}

/**
 * Retry once ONLY for transient network errors; never retry auth, permission, or validation errors.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) {
    return false;
  }
  return error instanceof AppError && error.code === 'NETWORK_ERROR';
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: handleGlobalError,
  }),
  mutationCache: new MutationCache({
    onError: handleGlobalError,
  }),
  defaultOptions: {
    queries: {
      staleTime: STALE_TIME_MS,
      retry: shouldRetryQuery,
    },
    mutations: {
      retry: false,
    },
  },
});
