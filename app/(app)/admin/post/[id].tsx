import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Chip, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { AdminPostActions } from '@/features/admin/components/AdminPostActions';
import { DeletePostButton } from '@/features/admin/components/DeletePostButton';
import { RealAuthorBanner } from '@/features/admin/components/RealAuthorBanner';
import { UpdateTimeline } from '@/features/admin/components/UpdateTimeline';
import {
  useAdminPost,
  useAdminUpdatePost,
  useDeletePost,
  usePostUpdates,
} from '@/features/admin/hooks';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { BeforeAfterCard } from '@/features/posts/components/BeforeAfterCard';
import { PostPhoto } from '@/features/posts/components/PostPhoto';
import { getCategoryLabel } from '@/features/posts/schemas';
import { AppError } from '@/lib/errors';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export default function AdminPostDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const postId = typeof id === 'string' && id.length > 0 ? id : null;
  const { activeCommunity, isAdmin, isLoading: communityLoading } = useActiveCommunity();
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const canAccess = !communityLoading && Boolean(activeCommunity) && isAdmin;
  const postQuery = useAdminPost(postId, canAccess);
  const updatesQuery = usePostUpdates(canAccess ? postId : null);
  const updateMutation = useAdminUpdatePost();
  const deleteMutation = useDeletePost(activeCommunity?.id ?? null);

  if (communityLoading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Card style={styles.skeletonCard}>
            <Skeleton width="50%" height={20} />
            <Skeleton width="95%" height={18} />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  if (!activeCommunity || !isAdmin) {
    return <Redirect href="/(app)/(tabs)/feed" />;
  }

  const renderContent = () => {
    if (!postId) {
      return (
        <Card>
          <EmptyState
            icon="alert-circle-outline"
            title="Report not found"
            message="This report could not be located."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </Card>
      );
    }

    if (postQuery.isLoading) {
      return (
        <Card style={styles.skeletonCard}>
          <Skeleton width="45%" height={18} />
          <Skeleton width="95%" height={18} />
          <Skeleton width="80%" height={18} />
          <Skeleton width="100%" height={180} />
        </Card>
      );
    }

    if (postQuery.isError) {
      return (
        <Card style={styles.errorCard}>
          <Text style={styles.errorTitle}>Could not load report</Text>
          <Text style={styles.errorMessage}>{postQuery.error.userMessage}</Text>
          <Button title="Retry" variant="secondary" onPress={() => void postQuery.refetch()} />
        </Card>
      );
    }

    const post = postQuery.data;
    if (!post) {
      return (
        <Card>
          <EmptyState
            icon="document-text-outline"
            title="Report not found"
            message="This report may have been removed or belongs to another community."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </Card>
      );
    }

    const updates = updatesQuery.data ?? [];
    const categoryLabel = getCategoryLabel(post.category, post.custom_category);
    const resolutionUpdate =
      post.status === 'resolved'
        ? [...updates].reverse().find((u) => Boolean(u.resolution_photo_path))
        : undefined;

    return (
      <View style={styles.stack}>
        {savedBanner ? (
          <View style={styles.savedBanner} accessibilityRole="text">
            <Text style={styles.savedBannerText}>{savedBanner}</Text>
          </View>
        ) : null}

        <RealAuthorBanner
          authorName={post.author_name}
          authorEmail={post.author_email}
          isAnonymous={post.is_anonymous}
        />

        <Card style={styles.postCard}>
          <View style={styles.topRow}>
            <View style={styles.scoreRow}>
              <Ionicons
                name="arrow-up"
                size={16}
                color={colors.primary}
                accessibilityElementsHidden
              />
              <Text style={styles.scoreText}>{post.score}</Text>
              <Text style={styles.timestamp}>{timeAgo(post.created_at)}</Text>
            </View>
            <StatusBadge status={post.status} />
          </View>

          <Text style={styles.body}>{post.body}</Text>

          {post.photo_path && !resolutionUpdate?.resolution_photo_path ? (
            <PostPhoto path={post.photo_path} aspectRatio={4 / 3} />
          ) : null}

          {resolutionUpdate?.resolution_photo_path ? (
            <BeforeAfterCard
              beforePhotoPath={post.photo_path}
              afterPhotoPath={resolutionUpdate.resolution_photo_path}
            />
          ) : null}

          <View style={styles.chipRow}>
            <Chip label={categoryLabel} category={post.category} />
          </View>
        </Card>

        <AdminPostActions
          key={`${post.id}-${post.status}-${post.urgency ?? 'none'}`}
          post={post}
          isSubmitting={updateMutation.isPending}
          onSubmit={async (payload) => {
            setSavedBanner(null);
            await updateMutation.mutateAsync({
              communityId: activeCommunity.id,
              postId: post.id,
              newStatus: payload.newStatus,
              note: payload.note,
              urgency: payload.urgency,
              clearUrgency: payload.clearUrgency,
              resolutionPhotoUri: payload.resolutionPhotoUri,
            });
            setSavedBanner('Update saved.');
          }}
        />

        <Card style={styles.timelineCard}>
          <Text style={styles.sectionTitle}>Update history</Text>
          {updatesQuery.isLoading ? (
            <Skeleton width="80%" height={16} />
          ) : (
            <UpdateTimeline updates={updates} />
          )}
        </Card>

        <DeletePostButton
          isDeleting={deleteMutation.isPending}
          onConfirmDelete={async () => {
            try {
              const result = await deleteMutation.mutateAsync({ postId: post.id });
              if (result.storageWarning) {
                Alert.alert(
                  'Post deleted',
                  'The post was deleted, but some photo files could not be removed from storage.',
                );
              }
              router.back();
            } catch (error) {
              Alert.alert(
                'Could not delete post',
                error instanceof AppError
                  ? error.userMessage
                  : 'Something went wrong. Please try again.',
              );
            }
          }}
        />
      </View>
    );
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
        <Text style={styles.headerTitle}>Admin report view</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {renderContent()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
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
    paddingBottom: spacing.xxl,
  },
  stack: {
    gap: spacing.base,
  },
  savedBanner: {
    backgroundColor: colors.status.resolved.tint,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  savedBannerText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.status.resolved.solid,
    textAlign: 'center',
  },
  postCard: {
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  scoreText: {
    ...typography.variants.body,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  body: {
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timelineCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  skeletonCard: {
    gap: spacing.md,
  },
  errorCard: {
    gap: spacing.md,
    alignItems: 'center',
  },
  errorTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorMessage: {
    ...typography.variants.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
