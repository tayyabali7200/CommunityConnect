import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui';
import { AuthField } from '@/features/auth/components/AuthField';
import { AuthScreenLayout } from '@/features/auth/components/AuthScreenLayout';
import { useSession } from '@/features/auth/SessionProvider';
import { useSignOut, useUpdatePassword, useVerifyRecovery } from '@/features/auth/hooks';
import { resetPasswordSchema } from '@/features/auth/schemas';
import { AppError } from '@/lib/errors';

type FieldErrors = {
  email?: string;
  otp?: string;
  password?: string;
  confirmPassword?: string;
};

export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; sent?: string }>();
  const { session, clearRecovering } = useSession();

  const verifyRecovery = useVerifyRecovery();
  const updatePassword = useUpdatePassword();
  const signOut = useSignOut();

  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const isPending = verifyRecovery.isPending || updatePassword.isPending || signOut.isPending;

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = resetPasswordSchema.safeParse({
      email,
      otp,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'email' && !nextErrors.email) nextErrors.email = issue.message;
        if (key === 'otp' && !nextErrors.otp) nextErrors.otp = issue.message;
        if (key === 'password' && !nextErrors.password) nextErrors.password = issue.message;
        if (key === 'confirmPassword' && !nextErrors.confirmPassword) {
          nextErrors.confirmPassword = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});

    try {
      await verifyRecovery.mutateAsync({
        email: parsed.data.email,
        token: parsed.data.otp,
      });
      await updatePassword.mutateAsync({
        newPassword: parsed.data.password,
      });
      await signOut.mutateAsync();
      clearRecovering();
      router.replace({
        pathname: '/(auth)/login',
        params: { reset: '1' },
      });
    } catch (err) {
      setFormError(
        err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
      );
    }
  };

  const handleBackToLogin = async () => {
    if (session) {
      try {
        await signOut.mutateAsync();
      } catch {
        // Ignore network errors when leaving recovery screen; clear recovery flag below.
      }
    }
    clearRecovering();
    router.replace('/(auth)/login');
  };

  const banner = formError
    ? { text: formError, tone: 'error' as const }
    : params.sent === '1'
      ? { text: "If an account exists, we've sent a code.", tone: 'info' as const }
      : null;

  return (
    <AuthScreenLayout
      title="Reset password"
      subtitle="Enter the 6-digit code from your email and choose a new password."
      banner={banner}
      footer={
        <Button
          title="Back to log in"
          variant="ghost"
          onPress={() => void handleBackToLogin()}
          disabled={isPending}
        />
      }
    >
      <AuthField
        label="Gmail address"
        value={email}
        onChangeText={setEmail}
        placeholder="you@gmail.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        editable={!isPending}
        error={fieldErrors.email}
      />

      <AuthField
        label="6-digit recovery code"
        value={otp}
        onChangeText={(text) => setOtp(text.replace(/\D/g, '').slice(0, 6))}
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        editable={!isPending}
        error={fieldErrors.otp}
      />

      <AuthField
        label="New password"
        value={password}
        onChangeText={setPassword}
        placeholder="At least 8 chars with letter & number"
        isPassword
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        editable={!isPending}
        error={fieldErrors.password}
      />

      <AuthField
        label="Confirm new password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Re-enter your new password"
        isPassword
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        editable={!isPending}
        error={fieldErrors.confirmPassword}
      />

      <Button
        title="Update password"
        onPress={() => void handleSubmit()}
        loading={isPending}
        disabled={isPending}
      />
    </AuthScreenLayout>
  );
}
