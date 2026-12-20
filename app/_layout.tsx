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
  const [splashUnmounted, setSplashUnmounted] = useState(false);
  const hasInitialRouted = useRef(false);

  const handleSplashReady = useCallback(() => {
    void SplashScreen.hideAsync();
  }, []);

  const handleSplashFinish = useCallback(() => {
    setSplashFinished(true);
  }, []);

  const handleSplashExitComplete = useCallback(() => {
    setSplashUnmounted(true);
  }, []);

  useEffect(() => {
    if (!splashFinished || isLoading || hasInitialRouted.current) {
      return;
    }

    hasInitialRouted.current = true;
    router.replace(session ? '/(app)/(tabs)/feed' : '/(auth)/login');
  }, [isLoading, router, session, splashFinished]);

  const isExitingSplash = splashFinished && !isLoading;

  return (
    <>
      <StatusBar style={splashUnmounted ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false }} />
      {!splashUnmounted ? (
        <AnimatedSplash
          onReady={handleSplashReady}
          onFinish={handleSplashFinish}
          isExiting={isExitingSplash}
          onExitComplete={handleSplashExitComplete}
        />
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
