import { Ionicons } from '@expo/vector-icons';
import { Component, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { logger } from '@/lib/logger';
import { colors, radii, spacing, typography } from '@/theme';

export interface ErrorFallbackProps {
  error?: Error | null;
  onRetry: () => void;
}

export function ErrorFallbackView({ error, onRetry }: ErrorFallbackProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.iconCircle}>
          <Ionicons
            name="alert-circle-outline"
            size={36}
            color={colors.primary}
            accessibilityElementsHidden
          />
        </View>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.message}>An unexpected error occurred. Please try again.</Text>
        <Button title="Try again" onPress={onRetry} style={styles.button} />
        {__DEV__ && error?.stack ? (
          <ScrollView style={styles.stackBox} contentContainerStyle={styles.stackContent}>
            <Text style={styles.stackText}>{error.stack}</Text>
          </ScrollView>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(): void {
    logger.error('Uncaught render error captured by AppErrorBoundary');
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return <ErrorFallbackView error={this.state.error} onRetry={this.handleRetry} />;
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: radii.full,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.variants.title,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  message: {
    ...typography.variants.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  button: {
    minWidth: 160,
    marginTop: spacing.xs,
  },
  stackBox: {
    maxHeight: 180,
    width: '100%',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  stackContent: {
    padding: spacing.md,
  },
  stackText: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
});
