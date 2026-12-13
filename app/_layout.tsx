import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';

import { AnimatedSplash } from '@/components/AnimatedSplash';
import { queryClient } from '@/lib/queryClient';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const router = useRouter();
  const [splashFinished, setSplashFinished] = useState(false);

  const handleSplashReady = useCallback(() => {
    void SplashScreen.hideAsync();
  }, []);

  const handleSplashFinish = useCallback(() => {
    setSplashFinished(true);
    // TODO(Phase 3): replace this target with an auth gate
    router.replace('/(app)/(tabs)/feed');
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style={splashFinished ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false }} />
      {!splashFinished ? (
        <AnimatedSplash onReady={handleSplashReady} onFinish={handleSplashFinish} />
      ) : null}
    </QueryClientProvider>
  );
}
