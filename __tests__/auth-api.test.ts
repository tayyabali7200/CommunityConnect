import { requestPasswordReset, signIn } from '@/features/auth/api';
import { AppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      resetPasswordForEmail: jest.fn(),
    },
  },
}));

const mockedSignInWithPassword = supabase.auth.signInWithPassword as jest.Mock;
const mockedResetPasswordForEmail = supabase.auth.resetPasswordForEmail as jest.Mock;

describe('auth api', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('maps "Invalid login credentials" to a friendly AppError', async () => {
    mockedSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials', status: 400 },
    });

    await expect(signIn('user@gmail.com', 'WrongPass1')).rejects.toMatchObject({
      name: 'AppError',
      code: 'INVALID_CREDENTIALS',
      userMessage: 'Incorrect email or password.',
    });
  });

  it('maps unconfirmed email errors to EMAIL_NOT_CONFIRMED', async () => {
    mockedSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Email not confirmed', code: 'email_not_confirmed', status: 400 },
    });

    let caught: unknown;
    try {
      await signIn('user@gmail.com', 'Password1');
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe('EMAIL_NOT_CONFIRMED');
  });

  it('resolves requestPasswordReset cleanly when the user is not found', async () => {
    mockedResetPasswordForEmail.mockResolvedValue({
      data: {},
      error: { message: 'User not found', code: 'user_not_found', status: 404 },
    });

    await expect(requestPasswordReset('missing@gmail.com')).resolves.toBeUndefined();
  });
});
