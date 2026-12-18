import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/ui';
import { colors, radii, spacing, typography } from '@/theme';

export interface AuthScreenLayoutProps {
  title: string;
  subtitle: string;
  banner?: {
    text: string;
    tone: 'error' | 'info' | 'success';
  } | null;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthScreenLayout({
  title,
  subtitle,
  banner,
  children,
  footer,
}: AuthScreenLayoutProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.brand}>CommunityConnect</Text>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>

          {banner ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.banner,
                banner.tone === 'error'
                  ? styles.bannerError
                  : banner.tone === 'success'
                    ? styles.bannerSuccess
                    : styles.bannerInfo,
              ]}
            >
              <Text
                style={[
                  styles.bannerText,
                  banner.tone === 'error'
                    ? styles.bannerTextError
                    : banner.tone === 'success'
                      ? styles.bannerTextSuccess
                      : styles.bannerTextInfo,
                ]}
              >
                {banner.text}
              </Text>
            </View>
          ) : null}

          <Card style={styles.card}>{children}</Card>

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.base,
    gap: spacing.base,
  },
  header: {
    gap: spacing.xs,
  },
  brand: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  title: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  banner: {
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  bannerError: {
    backgroundColor: colors.dangerTint,
    borderColor: colors.danger,
  },
  bannerInfo: {
    backgroundColor: colors.primaryTint,
    borderColor: colors.primary,
  },
  bannerSuccess: {
    backgroundColor: colors.status.resolved.tint,
    borderColor: colors.status.resolved.solid,
  },
  bannerText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
  },
  bannerTextError: {
    color: colors.danger,
  },
  bannerTextInfo: {
    color: colors.primary,
  },
  bannerTextSuccess: {
    color: colors.status.resolved.solid,
  },
  card: {
    gap: spacing.base,
  },
  footer: {
    gap: spacing.xs,
    alignItems: 'center',
  },
});
