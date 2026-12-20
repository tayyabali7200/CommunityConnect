import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  OfflineHint,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import { UpdateTimeline } from '@/features/admin/components/UpdateTimeline';
import { usePostUpdates } from '@/features/admin/hooks';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { BeforeAfterCard } from '@/features/posts/components/BeforeAfterCard';
import { PostPhoto } from '@/features/posts/components/PostPhoto';
import { usePost } from '@/features/posts/hooks';
import { getCategoryLabel, getDisplayAuthor } from '@/features/posts/schemas';
import { normalizeMyVote } from '@/features/votes/applyVote';
import { VoteButtons } from '@/features/votes/components/VoteButtons';
import { useVote } from '@/features/votes/hooks';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export default function PostDetailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const postId = typeof id === 'string' && id.length > 0 ? id : null;
  const { activeCommunity, isAdmin } = useActiveCommunity();
  const postQuery = usePost(postId);
  const updatesQuery = usePostUpdates(postId);
  const {
    vote,
    isVoting,
    errorMessage: voteError,
    clearError,
  } = useVote(postQuery.data?.community_id ?? null);

  const isAccessRevoked = postQuery.isError && postQuery.error.code === 'ACCESS_REVOKED';

  useEffect(() => {
    if (!isAccessRevoked) return;
    void queryClient.invalidateQueries({ queryKey: ['my-communities'] });
    router.replace('/(app)/communities/switch');
  }, [isAccessRevoked, queryClient, router]);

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
          <Skeleton width="50%" height={20} />
          <Skeleton width="100%" height={18} />
          <Skeleton width="90%" height={18} />
          <Skeleton width="100%" height={220} />
        </Card>
      );
    }

    if (postQuery.isError) {
      if (postQuery.error.code === 'POST_NOT_FOUND') {
        return (
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="Post unavailable"
              message="This post is no longer available."
              actionLabel="Go back"
              onAction={() => router.back()}
            />
          </Card>
        );
      }

      const isNetworkError = postQuery.error.code === 'NETWORK_ERROR';
      return (
        <View style={styles.detailStack}>
          {isNetworkError ? <OfflineHint /> : null}
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>Could not load report</Text>
            <Text style={styles.errorMessage}>{postQuery.error.userMessage}</Text>
            {isAccessRevoked ? (
              <Button
                title="Switch community"
                onPress={() => router.replace('/(app)/communities/switch')}
              />
            ) : (
              <Button title="Retry" variant="secondary" onPress={() => void postQuery.refetch()} />
            )}
          </Card>
        </View>
      );
    }

    const post = postQuery.data;
    if (!post) {
      return (
        <Card>
          <EmptyState
            icon="document-text-outline"
            title="Post unavailable"
            message="This post is no longer available."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </Card>
      );
    }

    const displayAuthor = getDisplayAuthor(post);
    const categoryLabel = getCategoryLabel(post.category, post.custom_category);
    const updates = updatesQuery.data ?? [];
    const resolutionUpdate =
      post.status === 'resolved'
        ? [...updates].reverse().find((u) => Boolean(u.resolution_photo_path))
        : undefined;
    const showAdminLink = isAdmin && activeCommunity?.id === post.community_id;

    return (
      <View style={styles.detailStack}>
        <Card style={styles.postCard}>
          <View style={styles.topRow}>
            <View style={styles.authorRow}>
              {post.is_anonymous ? (
                <View style={styles.anonIconCircle} accessibilityElementsHidden>
                  <Ionicons name="person-outline" size={18} color={colors.textSecondary} />
                </View>
              ) : (
                <Avatar name={displayAuthor} size="md" />
              )}
              <View style={styles.authorMeta}>
                <Text style={styles.authorName}>{displayAuthor}</Text>
                <Text style={styles.timestamp}>{timeAgo(post.created_at)}</Text>
              </View>
            </View>
            <StatusBadge status={post.status} />
          </View>

          <Text style={styles.body}>{post.body}</Text>

          {resolutionUpdate?.resolution_photo_path ? (
            <BeforeAfterCard
              beforePhotoPath={post.photo_path}
              afterPhotoPath={resolutionUpdate.resolution_photo_path}
            />
          ) : post.photo_path ? (
            <PostPhoto path={post.photo_path} aspectRatio={4 / 3} />
          ) : null}

          <View style={styles.footer}>
            <Chip label={categoryLabel} category={post.category} />
            <VoteButtons
              score={post.score}
              myVote={normalizeMyVote(post.my_vote)}
              disabled={isVoting(post.id)}
              onVote={(direction) =>
                vote(post.id, direction, {
                  score: post.score,
                  myVote: normalizeMyVote(post.my_vote),
                })
              }
            />
          </View>

          {voteError ? (
            <Pressable
              onPress={clearError}
              accessibilityRole="alert"
              accessibilityLabel={`${voteError}. Tap to dismiss.`}
              style={styles.voteErrorBanner}
            >
              <Text style={styles.voteErrorText}>{voteError}</Text>
            </Pressable>
          ) : null}
        </Card>

        {showAdminLink ? (
          <Button
            title="Open admin controls"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/(app)/admin/post/[id]', params: { id: post.id } })
            }
          />
        ) : null}

        <Card style={styles.updatesCard}>
          <View style={styles.updatesHeader}>
            <Ionicons
              name="megaphone-outline"
              size={18}
              color={colors.primary}
              accessibilityElementsHidden
            />
            <Text style={styles.updatesTitle}>Official updates</Text>
          </View>
          {updatesQuery.isLoading ? (
            <Skeleton width="85%" height={16} />
          ) : updatesQuery.isError ? (
            <Text style={styles.updatesSubtitle}>{updatesQuery.error.userMessage}</Text>
          ) : (
            <UpdateTimeline updates={updates} />
          )}
        </Card>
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
        <Text style={styles.headerTitle}>Report details</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderContent()}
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
    paddingBottom: spacing.xxl,
  },
  detailStack: {
    gap: spacing.base,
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
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  anonIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorMeta: {
    flexShrink: 1,
  },
  authorName: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  body: {
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  voteErrorBanner: {
    backgroundColor: colors.dangerTint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  voteErrorText: {
    ...typography.variants.caption,
    color: colors.danger,
    textAlign: 'center',
  },
  updatesCard: {
    gap: spacing.xs,
    backgroundColor: colors.surfaceMuted,
  },
  updatesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  updatesTitle: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  updatesSubtitle: {
    ...typography.variants.caption,
    color: colors.textSecondary,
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
