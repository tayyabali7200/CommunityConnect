import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/features/auth/SessionProvider';

export default function AppGroupLayout() {
  const { session, isLoading } = useSession();

  if (isLoading) {
    return null;
  }

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
