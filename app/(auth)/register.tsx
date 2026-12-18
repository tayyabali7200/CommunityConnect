import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui';
import { AuthField } from '@/features/auth/components/AuthField';
import { AuthScreenLayout } from '@/features/auth/components/AuthScreenLayout';
import { useSignUp } from '@/features/auth/hooks';
import { registerSchema } from '@/features/auth/schemas';
import { AppError } from '@/lib/errors';

type FieldErrors = {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export default function RegisterScreen() {
  const router = useRouter();
  const signUp = useSignUp();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = registerSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'fullName' && !nextErrors.fullName) nextErrors.fullName = issue.message;
        if (key === 'email' && !nextErrors.email) nextErrors.email = issue.message;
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
      await signUp.mutateAsync({
        email: parsed.data.email,
        password: parsed.data.password,
        fullName: parsed.data.fullName,
      });
      router.push({
        pathname: '/(auth)/verify-otp',
        params: { email: parsed.data.email },
      });
    } catch (err) {
      setFormError(
        err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
      );
    }
  };

  return (
    <AuthScreenLayout
      title="Create account"
      subtitle="Use your Gmail address to join or create a local community."
      banner={formError ? { text: formError, tone: 'error' } : null}
      footer={
        <Button
          title="Already have an account? Log in"
          variant="ghost"
          onPress={() => router.replace('/(auth)/login')}
          disabled={signUp.isPending}
        />
      }
    >
      <AuthField
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        placeholder="Maya Lin"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        editable={!signUp.isPending}
        error={fieldErrors.fullName}
      />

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
        editable={!signUp.isPending}
        error={fieldErrors.email}
      />

      <AuthField
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="At least 8 chars with letter & number"
        isPassword
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        editable={!signUp.isPending}
        error={fieldErrors.password}
      />

      <AuthField
        label="Confirm password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Re-enter your password"
        isPassword
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        editable={!signUp.isPending}
        error={fieldErrors.confirmPassword}
      />

      <Button
        title="Create account"
        onPress={() => void handleSubmit()}
        loading={signUp.isPending}
        disabled={signUp.isPending}
      />
    </AuthScreenLayout>
  );
}
