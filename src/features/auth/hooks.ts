import { useMutation, useQuery } from '@tanstack/react-query';

import {
  fetchProfile,
  requestPasswordReset,
  resendSignupOtp,
  signIn,
  signOut,
  signUp,
  updatePassword,
  verifyRecoveryOtp,
  verifySignupOtp,
  type UserProfile,
} from '@/features/auth/api';
import { useSession } from '@/features/auth/SessionProvider';
import { type AppError } from '@/lib/errors';

export function useSignUp() {
  return useMutation<void, AppError, { email: string; password: string; fullName: string }>({
    mutationFn: ({ email, password, fullName }) => signUp(email, password, fullName),
  });
}

export function useVerifyOtp() {
  return useMutation<void, AppError, { email: string; token: string }>({
    mutationFn: ({ email, token }) => verifySignupOtp(email, token),
  });
}

export function useResendOtp() {
  return useMutation<void, AppError, { email: string }>({
    mutationFn: ({ email }) => resendSignupOtp(email),
  });
}

export function useSignIn() {
  return useMutation<void, AppError, { email: string; password: string }>({
    mutationFn: ({ email, password }) => signIn(email, password),
  });
}

export function useSignOut() {
  return useMutation<void, AppError, void>({
    mutationFn: () => signOut(),
  });
}

export function useRequestReset() {
  return useMutation<void, AppError, { email: string }>({
    mutationFn: ({ email }) => requestPasswordReset(email),
  });
}

export function useVerifyRecovery() {
  return useMutation<void, AppError, { email: string; token: string }>({
    mutationFn: ({ email, token }) => verifyRecoveryOtp(email, token),
  });
}

export function useUpdatePassword() {
  return useMutation<void, AppError, { newPassword: string }>({
    mutationFn: ({ newPassword }) => updatePassword(newPassword),
  });
}

export function useProfile() {
  const { user } = useSession();

  return useQuery<UserProfile | null, AppError>({
    queryKey: ['profile', user?.id ?? null],
    queryFn: () => fetchProfile(user!.id),
    enabled: Boolean(user?.id),
  });
}
