import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/ui';
import { AuthField } from '@/features/auth/components/AuthField';
import { AuthScreenLayout } from '@/features/auth/components/AuthScreenLayout';
import { useResendOtp, useVerifyOtp } from '@/features/auth/hooks';
import { verifyOtpSchema } from '@/features/auth/schemas';
import { AppError } from '@/lib/errors';
import { colors, typography } from '@/theme';

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyOtpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; resent?: string }>();
  const verifyOtp = useVerifyOtp();
  const resendOtp = useResendOtp();

  const [email] = useState(typeof params.email === 'string' ? params.email : '');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>(undefined);
  const [banner, setBanner] = useState<{ text: string; tone: 'error' | 'info' | 'success' } | null>(
    params.resent === '1'
      ? { text: 'Please confirm your email. A new 6-digit code was sent.', tone: 'info' }
      : null,
  );
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const lastAutoSubmittedRef = useRef<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [cooldown]);

  const submitCode = useCallback(
    async (codeToVerify: string) => {
      setBanner(null);
      const parsed = verifyOtpSchema.safeParse({ email, otp: codeToVerify });

      if (!parsed.success) {
        const otpIssue = parsed.error.issues.find((i) => i.path[0] === 'otp');
        const emailIssue = parsed.error.issues.find((i) => i.path[0] === 'email');
        setOtpError(otpIssue?.message);
        if (emailIssue) {
          setBanner({ text: emailIssue.message, tone: 'error' });
        }
        return;
      }

      setOtpError(undefined);

      try {
        await verifyOtp.mutateAsync({
          email: parsed.data.email,
          token: parsed.data.otp,
        });
      } catch (err) {
        setBanner({
          text:
            err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
          tone: 'error',
        });
      }
    },
    [email, verifyOtp],
  );

  const handleOtpChange = (text: string) => {
    const digitsOnly = text.replace(/\D/g, '').slice(0, 6);
    setOtp(digitsOnly);
    setOtpError(undefined);

    if (digitsOnly.length < 6) {
      lastAutoSubmittedRef.current = null;
      return;
    }

    if (
      digitsOnly.length === 6 &&
      !verifyOtp.isPending &&
      lastAutoSubmittedRef.current !== digitsOnly
    ) {
      lastAutoSubmittedRef.current = digitsOnly;
      void submitCode(digitsOnly);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resendOtp.isPending || !email) return;

    setBanner(null);
    try {
      await resendOtp.mutateAsync({ email });
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setBanner({ text: 'A new 6-digit code has been sent.', tone: 'info' });
    } catch (err) {
      setBanner({
        text: err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
        tone: 'error',
      });
    }
  };

  const resendTitle = cooldown > 0 ? `Resend code (${cooldown}s)` : 'Resend code';

  return (
    <AuthScreenLayout
      title="Verify your email"
      subtitle="Enter the 6-digit code sent to your Gmail inbox."
      banner={banner}
      footer={
        <Button
          title="Use a different email"
          variant="ghost"
          onPress={() => router.replace('/(auth)/register')}
          disabled={verifyOtp.isPending}
        />
      }
    >
      {email ? (
        <Text style={styles.emailNotice}>
          Code sent to <Text style={styles.emailHighlight}>{email}</Text>
        </Text>
      ) : null}

      <AuthField
        label="6-digit verification code"
        value={otp}
        onChangeText={handleOtpChange}
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        editable={!verifyOtp.isPending}
        error={otpError}
      />

      <Button
        title="Verify code"
        onPress={() => void submitCode(otp)}
        loading={verifyOtp.isPending}
        disabled={verifyOtp.isPending}
      />

      <Button
        title={resendTitle}
        variant="secondary"
        onPress={() => void handleResend()}
        loading={resendOtp.isPending}
        disabled={cooldown > 0 || resendOtp.isPending || verifyOtp.isPending || !email}
      />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  emailNotice: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  emailHighlight: {
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
});
