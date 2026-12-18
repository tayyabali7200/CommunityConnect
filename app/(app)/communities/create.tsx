import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Skeleton } from '@/components/ui';
import { AuthField } from '@/features/auth/components/AuthField';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { useCreateCommunity, useInviteCode } from '@/features/communities/hooks';
import { createCommunitySchema } from '@/features/communities/schemas';
import { AppError } from '@/lib/errors';
import { colors, radii, spacing, typography } from '@/theme';

export default function CreateCommunityScreen() {
  const router = useRouter();
  const { setActiveCommunityId } = useActiveCommunity();
  const createMutation = useCreateCommunity();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; description?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [createdCommunity, setCreatedCommunity] = useState<{ id: string; name: string } | null>(
    null,
  );

  const inviteQuery = useInviteCode(createdCommunity?.id ?? null);

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = createCommunitySchema.safeParse({ name, description });

    if (!parsed.success) {
      const nextErrors: { name?: string; description?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'name' && !nextErrors.name) nextErrors.name = issue.message;
        if (key === 'description' && !nextErrors.description) {
          nextErrors.description = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});

    try {
      const communityId = await createMutation.mutateAsync({
        name: parsed.data.name,
        description: parsed.data.description,
      });
      setCreatedCommunity({ id: communityId, name: parsed.data.name });
    } catch (err) {
      setFormError(
        err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
      );
    }
  };

  const handleShareCode = async () => {
    const code = inviteQuery.data;
    if (!code || !createdCommunity) return;

    await Share.share({
      message: `Join ${createdCommunity.name} on CommunityConnect with invite code: ${code}`,
    });
  };

  const handleGoToCommunity = () => {
    if (!createdCommunity) return;
    setActiveCommunityId(createdCommunity.id);
    router.replace('/(app)/(tabs)/feed');
  };

  if (createdCommunity) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Card style={styles.confirmCard}>
            <View style={styles.successIcon}>
              <Ionicons
                name="checkmark-circle"
                size={36}
                color={colors.status.resolved.solid}
                accessibilityElementsHidden
              />
            </View>
            <Text style={styles.title}>{createdCommunity.name}</Text>
            <Text style={styles.adminNote}>You are the Admin of this community.</Text>

            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>Invite code</Text>
              {inviteQuery.isLoading ? (
                <Skeleton width={140} height={28} />
              ) : inviteQuery.data ? (
                <Text style={styles.codeValue} selectable>
                  {inviteQuery.data}
                </Text>
              ) : (
                <Text style={styles.helperText}>Invite code unavailable.</Text>
              )}
            </View>

            <Button
              title="Share code"
              variant="secondary"
              onPress={() => void handleShareCode()}
              disabled={!inviteQuery.data}
            />
            <Button title="Go to my community" onPress={handleGoToCommunity} />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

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
          <View style={styles.topRow}>
            <Text style={styles.title}>Create a community</Text>
            <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
          </View>
          <Text style={styles.subtitle}>
            Start a space for your apartment, street, campus, or local group.
          </Text>

          {formError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          <Card style={styles.formCard}>
            <AuthField
              label="Community name"
              value={name}
              onChangeText={setName}
              placeholder="Oakwood Apartments"
              maxLength={60}
              editable={!createMutation.isPending}
              error={fieldErrors.name}
            />

            <AuthField
              label="Description (optional)"
              value={description}
              onChangeText={setDescription}
              placeholder="Shared maintenance, utilities, and neighborhood updates"
              multiline
              numberOfLines={3}
              maxLength={280}
              editable={!createMutation.isPending}
              error={fieldErrors.description}
            />

            <Text style={styles.adminNote}>You will be the single Admin of this community.</Text>

            <Button
              title="Create community"
              onPress={() => void handleSubmit()}
              loading={createMutation.isPending}
              disabled={createMutation.isPending}
            />
          </Card>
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
    padding: spacing.base,
    gap: spacing.base,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  formCard: {
    gap: spacing.base,
  },
  confirmCard: {
    gap: spacing.md,
    alignItems: 'stretch',
    marginTop: spacing.xl,
  },
  successIcon: {
    alignItems: 'center',
  },
  adminNote: {
    ...typography.variants.caption,
    color: colors.primary,
    fontWeight: typography.weights.semibold,
  },
  codeBox: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.base,
    alignItems: 'center',
    gap: spacing.xs,
  },
  codeLabel: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  codeValue: {
    ...typography.variants.title,
    color: colors.textPrimary,
    letterSpacing: 2,
  },
  helperText: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  errorBannerText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.danger,
  },
});
