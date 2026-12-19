import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui';
import { AuthField } from '@/features/auth/components/AuthField';
import { AuthScreenLayout } from '@/features/auth/components/AuthScreenLayout';
import { useRequestReset } from '@/features/auth/hooks';
import { forgotPasswordSchema } from '@/features/auth/schemas';
import { AppError } from '@/lib/errors';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const requestReset = useRequestReset();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [banner, setBanner] = useState<{ text: string; tone: 'error' | 'info' } | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async () => {
    setBanner(null);
    const parsed = forgotPasswordSchema.safeParse({ email });

    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message);
      return;
    }

    setEmailError(undefined);

    try {
      await requestReset.mutateAsync({ email: parsed.data.email });
      setBanner({
        text: "If an account exists, we've sent a code.",
        tone: 'info',
      });
      redirectTimerRef.current = setTimeout(() => {
        router.replace({
          pathname: '/(auth)/reset-password',
          params: { email: parsed.data.email, sent: '1' },
        });
      }, 800);
    } catch (err) {
      setBanner({
        text: err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
        tone: 'error',
      });
    }
  };

  return (
    <AuthScreenLayout
      title="Forgot password"
      subtitle="Enter your Gmail address and we will send a 6-digit recovery code."
      banner={banner}
      footer={
        <Button
          title="Back to log in"
          variant="ghost"
          onPress={() => router.replace('/(auth)/login')}
          disabled={requestReset.isPending}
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
        editable={!requestReset.isPending}
        error={emailError}
      />

      <Button
        title="Send reset code"
        onPress={() => void handleSubmit()}
        loading={requestReset.isPending}
        disabled={requestReset.isPending}
      />
    </AuthScreenLayout>
  );
}
