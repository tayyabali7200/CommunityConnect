import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/ui';
import { colors, elevation, radii, spacing, typography } from '@/theme';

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
  const [contentOpacity] = useState(() => new Animated.Value(0));
  const [contentY] = useState(() => new Animated.Value(12));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentY, {
        toValue: 0,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [contentOpacity, contentY]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.bgAccentTop} accessibilityElementsHidden />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.inner,
              { opacity: contentOpacity, transform: [{ translateY: contentY }] },
            ]}
          >
            <View style={styles.header}>
              <View style={styles.brandRow}>
                <View style={styles.logoMark} accessibilityElementsHidden>
                  <Ionicons name="people" size={22} color={colors.onPrimary} />
                </View>
                <Text style={styles.brand}>CommunityConnect</Text>
              </View>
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
                <Ionicons
                  name={
                    banner.tone === 'error'
                      ? 'alert-circle'
                      : banner.tone === 'success'
                        ? 'checkmark-circle'
                        : 'information-circle'
                  }
                  size={18}
                  color={
                    banner.tone === 'error'
                      ? colors.danger
                      : banner.tone === 'success'
                        ? colors.status.resolved.solid
                        : colors.primary
                  }
                  accessibilityElementsHidden
                />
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
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  bgAccentTop: {
    position: 'absolute',
    top: -120,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: colors.primaryTint,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.base,
  },
  inner: {
    gap: spacing.base,
  },
  header: {
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: radii.md + 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.button,
  },
  brand: {
    ...typography.variants.overline,
    color: colors.primary,
    textTransform: 'uppercase',
  },
  title: {
    ...typography.variants.display,
    fontSize: 28,
    lineHeight: 34,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.md + 2,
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
    borderColor: colors.primaryRing,
  },
  bannerSuccess: {
    backgroundColor: colors.status.resolved.tint,
    borderColor: colors.status.resolved.solid,
  },
  bannerText: {
    flex: 1,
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
    padding: spacing.lg,
  },
  footer: {
    gap: spacing.xs,
    alignItems: 'center',
  },
});
