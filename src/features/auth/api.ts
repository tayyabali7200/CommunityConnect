import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export interface UserProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
}

function isUserNotFoundError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const record = error as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code.toLowerCase() : '';
  const message = typeof record.message === 'string' ? record.message.toLowerCase() : '';

  return (
    code === 'user_not_found' ||
    message.includes('user not found') ||
    message.includes('no user found') ||
    message.includes('unable to find user')
  );
}

export async function signUp(email: string, password: string, fullName: string): Promise<void> {
  try {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });
    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    throw toAppError(error);
  }
}

export async function verifySignupOtp(email: string, token: string): Promise<void> {
  try {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'signup',
    });
    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    throw toAppError(error);
  }
}

export async function resendSignupOtp(email: string): Promise<void> {
  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    });
    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    throw toAppError(error);
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    throw toAppError(error);
  }
}

export async function signOut(): Promise<void> {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    throw toAppError(error);
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      // Never disclose whether an account exists for the provided email.
      if (isUserNotFoundError(error)) {
        return;
      }
      throw toAppError(error);
    }
  } catch (error) {
    if (isUserNotFoundError(error)) {
      return;
    }
    throw toAppError(error);
  }
}

export async function verifyRecoveryOtp(email: string, token: string): Promise<void> {
  try {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'recovery',
    });
    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    throw toAppError(error);
  }
}

export async function updatePassword(newPassword: string): Promise<void> {
  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    throw toAppError(error);
  }
}

export async function fetchProfile(userId: string): Promise<UserProfile | null> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw toAppError(error);
    }
    return data;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw toAppError(error);
  }
}
