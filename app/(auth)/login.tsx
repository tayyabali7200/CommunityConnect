import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui';
import { AuthField } from '@/features/auth/components/AuthField';
import { AuthScreenLayout } from '@/features/auth/components/AuthScreenLayout';
import { useResendOtp, useSignIn } from '@/features/auth/hooks';
import { loginSchema } from '@/features/auth/schemas';
import { AppError } from '@/lib/errors';
import { spacing } from '@/theme';

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reset?: string }>();
  const signIn = useSignIn();
  const resendOtp = useResendOtp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const isPending = signIn.isPending || resendOtp.isPending;

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });

    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'email' && !nextErrors.email) nextErrors.email = issue.message;
        if (key === 'password' && !nextErrors.password) nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});

    try {
      await signIn.mutateAsync({
        email: parsed.data.email,
        password: parsed.data.password,
      });
    } catch (err) {
      if (err instanceof AppError && err.code === 'EMAIL_NOT_CONFIRMED') {
        try {
          await resendOtp.mutateAsync({ email: parsed.data.email });
        } catch {
          // Proceed to OTP screen even if resend hits rate limit; cooldown handles retry.
        }
        router.push({
          pathname: '/(auth)/verify-otp',
          params: { email: parsed.data.email, resent: '1' },
        });
        return;
      }

      setFormError(
        err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
      );
    }
  };

  const banner = formError
    ? { text: formError, tone: 'error' as const }
    : params.reset === '1'
      ? { text: 'Password updated. Please log in.', tone: 'success' as const }
      : null;

  return (
    <AuthScreenLayout
      title="Welcome back"
      subtitle="Log in to report issues, vote, and follow updates in your community."
      banner={banner}
      footer={
        <View style={styles.footerRow}>
          <Button
            title="Create an account"
            variant="ghost"
            onPress={() => router.push('/(auth)/register')}
            disabled={isPending}
          />
        </View>
      }
    >
      <AuthField
        label="Email"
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
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Enter your password"
        isPassword
        autoCapitalize="none"
        autoComplete="password"
        textContentType="password"
        editable={!isPending}
        error={fieldErrors.password}
      />

      <View style={styles.forgotWrapper}>
        <Button
          title="Forgot password?"
          variant="ghost"
          onPress={() => router.push('/(auth)/forgot-password')}
          disabled={isPending}
        />
      </View>

      <Button
        title="Log in"
        onPress={() => void handleSubmit()}
        loading={isPending}
        disabled={isPending}
      />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  forgotWrapper: {
    alignItems: 'flex-end',
    marginTop: -spacing.xs,
  },
  footerRow: {
    alignItems: 'center',
  },
});
