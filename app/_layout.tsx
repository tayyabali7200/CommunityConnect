import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';

import { AnimatedSplash } from '@/components/AnimatedSplash';
import { AppErrorBoundary, ErrorFallbackView } from '@/components/AppErrorBoundary';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
import { queryClient } from '@/lib/queryClient';

void SplashScreen.preventAutoHideAsync();

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return <ErrorFallbackView error={error} onRetry={retry} />;
}

function RootNavigator() {
  const router = useRouter();
  const { session, isLoading } = useSession();
  const [splashFinished, setSplashFinished] = useState(false);
  const hasInitialRouted = useRef(false);

  const handleSplashReady = useCallback(() => {
    void SplashScreen.hideAsync();
  }, []);

  const handleSplashFinish = useCallback(() => {
    setSplashFinished(true);
  }, []);

  useEffect(() => {
    if (!splashFinished || isLoading || hasInitialRouted.current) {
      return;
    }

    hasInitialRouted.current = true;
    router.replace(session ? '/(app)/(tabs)/feed' : '/(auth)/login');
  }, [isLoading, router, session, splashFinished]);

  const showSplash = !splashFinished || isLoading;

  return (
    <>
      <StatusBar style={showSplash ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
      {showSplash ? (
        <AnimatedSplash onReady={handleSplashReady} onFinish={handleSplashFinish} />
      ) : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <RootNavigator />
        </SessionProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
