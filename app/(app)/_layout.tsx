import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/features/auth/SessionProvider';
import { ActiveCommunityProvider } from '@/features/communities/ActiveCommunityProvider';

export default function AppGroupLayout() {
  const { session, isLoading } = useSession();

  if (isLoading) {
    return null;
  }

  if (!session) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <ActiveCommunityProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </ActiveCommunityProvider>
  );
}
