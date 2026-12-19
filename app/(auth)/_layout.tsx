import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/features/auth/SessionProvider';

export default function AuthGroupLayout() {
  const { session, isLoading, isRecovering } = useSession();

  if (isLoading) {
    return null;
  }

  if (session && !isRecovering) {
    return <Redirect href="/(app)/(tabs)/feed" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
