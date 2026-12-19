import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button, Card, Chip, Skeleton } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NoCommunityEmptyState } from '@/features/communities/components/NoCommunityEmptyState';
import { AnonymousToggle } from '@/features/posts/components/AnonymousToggle';
import { PhotoPicker } from '@/features/posts/components/PhotoPicker';
import { useCreatePost } from '@/features/posts/hooks';
import {
  createPostSchema,
  POST_BODY_MAX,
  POST_BODY_MIN,
  POST_CATEGORIES,
} from '@/features/posts/schemas';
import { AppError } from '@/lib/errors';
import { CATEGORY_META, colors, radii, spacing, typography, type CategoryKey } from '@/theme';

const DEFAULT_CATEGORY: CategoryKey = 'general';

export default function CreatePostScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCommunity, isLoading } = useActiveCommunity();
  const createPost = useCreatePost();
  const submittingRef = useRef(false);

  const [body, setBody] = useState('');
  const [bodyTouched, setBodyTouched] = useState(false);
  const [category, setCategory] = useState<CategoryKey>(DEFAULT_CATEGORY);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (isLoading) {
    return (
      <View style={styles.loadingScreen}>
        <Card style={styles.skeletonCard}>
          <Skeleton width="55%" height={20} />
          <Skeleton width="100%" height={110} />
          <Skeleton width="80%" height={32} />
        </Card>
      </View>
    );
  }

  if (!activeCommunity) {
    return <NoCommunityEmptyState />;
  }

  const trimmedLength = body.trim().length;
  const parsed = createPostSchema.safeParse({ body, category, isAnonymous });
  const bodyError =
    bodyTouched && !parsed.success
      ? parsed.error.issues.find((issue) => issue.path[0] === 'body')?.message
      : undefined;
  const isBusy = createPost.isPending;
  const canSubmit = parsed.success && !isBusy;

  const resetForm = () => {
    setBody('');
    setBodyTouched(false);
    setCategory(DEFAULT_CATEGORY);
    setPhotoUri(null);
    setIsAnonymous(false);
  };

  const handleSubmit = async () => {
    if (submittingRef.current || isBusy) return;
    setBodyTouched(true);
    setSubmitError(null);
    setSuccessMessage(null);

    if (!parsed.success) return;

    // Capture the community id before any async upload so switching communities mid-upload
    // cannot send the photo or post to a different community.
    const targetCommunityId = activeCommunity.id;
    submittingRef.current = true;
    try {
      await createPost.mutateAsync({
        communityId: targetCommunityId,
        body: parsed.data.body,
        category: parsed.data.category,
        isAnonymous: parsed.data.isAnonymous,
        photoUri,
      });

      resetForm();
      setSuccessMessage('Your report has been posted to the feed.');
      Alert.alert('Report posted', 'Your report is now live in the community feed.');
      router.navigate('/(app)/(tabs)/feed');
    } catch (error) {
      if (error instanceof AppError && error.code === 'ACCESS_REVOKED') {
        void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
        router.replace('/(app)/communities/switch');
        return;
      }
      setSubmitError(
        error instanceof AppError ? error.userMessage : 'Something went wrong. Please try again.',
      );
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Report an issue</Text>
          <Text style={styles.subtitle}>Sharing in {activeCommunity.name}</Text>
        </View>

        {successMessage ? (
          <View style={styles.successBanner} accessibilityRole="text">
            <Text style={styles.successText}>{successMessage}</Text>
          </View>
        ) : null}

        {submitError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{submitError}</Text>
          </View>
        ) : null}

        <Card style={styles.formCard}>
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>What is the issue?</Text>
              <Text
                style={[
                  styles.counter,
                  trimmedLength > 0 && trimmedLength < POST_BODY_MIN && styles.counterError,
                ]}
              >
                {trimmedLength}/{POST_BODY_MAX}
              </Text>
            </View>
            <TextInput
              value={body}
              onChangeText={(text) => {
                setBody(text);
                if (submitError) setSubmitError(null);
                if (successMessage) setSuccessMessage(null);
              }}
              onBlur={() => setBodyTouched(true)}
              placeholder="Describe the problem and where it is located..."
              placeholderTextColor={colors.textSecondary}
              multiline
              maxLength={POST_BODY_MAX}
              editable={!isBusy}
              textAlignVertical="top"
              accessibilityLabel="Issue description"
              style={[styles.textarea, bodyError ? styles.textareaError : undefined]}
            />
            {bodyError ? (
              <Text style={styles.fieldError} accessibilityRole="alert">
                {bodyError}
              </Text>
            ) : (
              <Text style={styles.helper}>
                Between {POST_BODY_MIN} and {POST_BODY_MAX} characters.
              </Text>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Category</Text>
            <View style={styles.chipGrid}>
              {POST_CATEGORIES.map((item) => (
                <Chip
                  key={item}
                  label={CATEGORY_META[item].label}
                  category={item}
                  selected={category === item}
                  onPress={isBusy ? undefined : () => setCategory(item)}
                />
              ))}
            </View>
          </View>

          <PhotoPicker uri={photoUri} disabled={isBusy} onChange={setPhotoUri} />

          <View style={styles.divider} />

          <AnonymousToggle value={isAnonymous} disabled={isBusy} onValueChange={setIsAnonymous} />
        </Card>

        <Button
          title="Submit report"
          onPress={() => void handleSubmit()}
          loading={isBusy}
          disabled={!canSubmit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.base,
  },
  skeletonCard: {
    gap: spacing.md,
  },
  content: {
    padding: spacing.base,
    gap: spacing.base,
    paddingBottom: spacing.xxl,
  },
  header: {
    gap: spacing.xs,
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
  field: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  counter: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  counterError: {
    color: colors.danger,
  },
  textarea: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  textareaError: {
    borderColor: colors.danger,
  },
  fieldError: {
    ...typography.variants.caption,
    color: colors.danger,
  },
  helper: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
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
  successBanner: {
    backgroundColor: colors.status.resolved.tint,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  successText: {
    ...typography.variants.caption,
    color: colors.status.resolved.solid,
  },
});
