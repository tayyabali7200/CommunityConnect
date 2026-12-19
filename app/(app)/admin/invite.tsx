import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { useRegenerateInviteCode } from '@/features/admin/hooks';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { useInviteCode } from '@/features/communities/hooks';
import { AppError } from '@/lib/errors';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export default function AdminInviteScreen() {
  const router = useRouter();
  const { activeCommunity, isAdmin, isLoading: communityLoading } = useActiveCommunity();
  const communityId = activeCommunity?.id ?? null;
  const inviteQuery = useInviteCode(isAdmin ? communityId : null);
  const regenerateMutation = useRegenerateInviteCode(communityId);

  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (communityLoading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Card style={styles.skeletonCard}>
            <Skeleton width="60%" height={24} />
            <Skeleton width="100%" height={180} />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  if (!activeCommunity || !isAdmin) {
    return <Redirect href="/(app)/(tabs)/feed" />;
  }

  const code = inviteQuery.data ?? null;

  const handleCopy = async () => {
    if (!code) return;
    setActionError(null);
    await Clipboard.setStringAsync(code);
    setCopied(true);
  };

  const handleShare = async () => {
    if (!code) return;
    setActionError(null);
    await Share.share({
      message: `Join ${activeCommunity.name} on CommunityConnect with code ${code}`,
    });
  };

  const executeRegenerate = async () => {
    setActionError(null);
    setCopied(false);
    try {
      await regenerateMutation.mutateAsync();
    } catch (error) {
      setActionError(
        error instanceof AppError ? error.userMessage : 'Something went wrong. Please try again.',
      );
    }
  };

  const handleConfirmRegenerate = () => {
    Alert.alert('Generate new code', 'The old code will stop working immediately', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Generate',
        style: 'destructive',
        onPress: () => void executeRegenerate(),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Invite members</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {actionError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{actionError}</Text>
          </View>
        ) : null}

        {inviteQuery.isLoading ? (
          <Card style={styles.skeletonCard}>
            <Skeleton width="55%" height={28} />
            <Skeleton width={200} height={200} />
          </Card>
        ) : inviteQuery.isError ? (
          <Card style={styles.errorCard}>
            <Text style={styles.sectionTitle}>Could not load invite code</Text>
            <Text style={styles.mutedText}>{inviteQuery.error.userMessage}</Text>
            <Button title="Retry" variant="secondary" onPress={() => void inviteQuery.refetch()} />
          </Card>
        ) : !code ? (
          <Card>
            <EmptyState
              icon="key-outline"
              title="No invite code available"
              message="Only the community Admin can view or regenerate the invite code."
            />
          </Card>
        ) : (
          <Card style={styles.card}>
            <Text style={styles.subtitle}>
              Share this code with members of {activeCommunity.name}
            </Text>

            <View style={styles.codeBox}>
              <Text style={styles.codeText} selectable accessibilityLabel={`Invite code ${code}`}>
                {code}
              </Text>
            </View>

            <View style={styles.qrWrap}>
              <QRCode
                value={code}
                size={200}
                color={colors.textPrimary}
                backgroundColor={colors.surface}
              />
            </View>

            {copied ? (
              <Text style={styles.copiedText} accessibilityRole="text">
                Copied
              </Text>
            ) : null}

            <View style={styles.actionRow}>
              <Button
                title={copied ? 'Copied' : 'Copy'}
                variant="secondary"
                onPress={() => void handleCopy()}
                style={styles.actionButton}
              />
              <Button
                title="Share"
                onPress={() => void handleShare()}
                style={styles.actionButton}
              />
            </View>

            <View style={styles.divider} />

            <Button
              title="Generate new code"
              variant="ghost"
              loading={regenerateMutation.isPending}
              disabled={regenerateMutation.isPending}
              onPress={handleConfirmRegenerate}
            />
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  backButtonPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  headerTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  headerSpacer: {
    width: TOUCH_TARGET_MIN,
  },
  content: {
    padding: spacing.base,
    gap: spacing.base,
    paddingBottom: spacing.xxl,
  },
  card: {
    gap: spacing.base,
    alignItems: 'center',
  },
  subtitle: {
    ...typography.variants.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  codeBox: {
    backgroundColor: colors.primaryTint,
    borderRadius: radii.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  codeText: {
    ...typography.variants.title,
    fontSize: 28,
    letterSpacing: 2,
    color: colors.primary,
  },
  qrWrap: {
    padding: spacing.base,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  copiedText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.status.resolved.solid,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  actionButton: {
    flex: 1,
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: colors.border,
  },
  sectionTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  mutedText: {
    ...typography.variants.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  skeletonCard: {
    gap: spacing.md,
    alignItems: 'center',
  },
  errorCard: {
    gap: spacing.md,
    alignItems: 'center',
  },
  errorBanner: {
    backgroundColor: colors.dangerTint,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorBannerText: {
    ...typography.variants.caption,
    color: colors.danger,
  },
});
