import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { useApproveMember, useMembers, useRemoveMember } from '@/features/admin/hooks';
import { type MemberItem } from '@/features/admin/schemas';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { AppError } from '@/lib/errors';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export default function AdminMembersScreen() {
  const router = useRouter();
  const { activeCommunity, isAdmin, isLoading: communityLoading } = useActiveCommunity();
  const communityId = activeCommunity?.id ?? null;
  const canAccess = !communityLoading && Boolean(communityId) && isAdmin;

  const membersQuery = useMembers(communityId, canAccess);
  const approveMutation = useApproveMember(communityId);
  const removeMutation = useRemoveMember(communityId);

  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (communityLoading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <Card style={styles.skeletonCard}>
            <Skeleton width="50%" height={20} />
            <Skeleton width="90%" height={16} />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  if (!activeCommunity || !isAdmin) {
    return <Redirect href="/(app)/(tabs)/feed" />;
  }

  const allMembers = membersQuery.data ?? [];
  const pendingMembers = allMembers.filter((m) => m.status === 'pending');
  const activeMembers = allMembers.filter((m) => m.status === 'active');

  const handleApprove = async (member: MemberItem) => {
    setActionError(null);
    setBusyUserId(member.user_id);
    try {
      await approveMutation.mutateAsync({ userId: member.user_id });
    } catch (error) {
      setActionError(
        error instanceof AppError ? error.userMessage : 'Something went wrong. Please try again.',
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const executeRemove = async (member: MemberItem) => {
    setActionError(null);
    setBusyUserId(member.user_id);
    try {
      await removeMutation.mutateAsync({ userId: member.user_id });
    } catch (error) {
      setActionError(
        error instanceof AppError ? error.userMessage : 'Something went wrong. Please try again.',
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleReject = (member: MemberItem) => {
    void executeRemove(member);
  };

  const handleConfirmRemove = (member: MemberItem) => {
    Alert.alert('Remove member', "They'll lose access to this community. Their posts stay.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => void executeRemove(member),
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
        <Text style={styles.headerTitle}>Members</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={membersQuery.isRefetching}
            onRefresh={() => void membersQuery.refetch()}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {actionError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{actionError}</Text>
          </View>
        ) : null}

        {membersQuery.isLoading ? (
          <Card style={styles.skeletonCard}>
            <Skeleton width="45%" height={18} />
            <Skeleton width="85%" height={14} />
            <Skeleton width="75%" height={14} />
          </Card>
        ) : membersQuery.isError ? (
          <Card style={styles.errorCard}>
            <Text style={styles.sectionTitle}>Could not load members</Text>
            <Text style={styles.mutedText}>{membersQuery.error.userMessage}</Text>
            <Button title="Retry" variant="secondary" onPress={() => void membersQuery.refetch()} />
          </Card>
        ) : (
          <>
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Join requests</Text>
                {pendingMembers.length > 0 ? (
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{pendingMembers.length}</Text>
                  </View>
                ) : null}
              </View>

              {pendingMembers.length === 0 ? (
                <Text style={styles.mutedText}>No pending join requests.</Text>
              ) : (
                pendingMembers.map((member) => {
                  const isBusy = busyUserId === member.user_id;
                  return (
                    <View key={member.user_id} style={styles.memberRow}>
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName}>
                          {member.full_name?.trim() || 'Community Member'}
                        </Text>
                        <Text style={styles.memberEmail}>{member.email ?? 'No email'}</Text>
                      </View>
                      <View style={styles.requestActions}>
                        <Button
                          title="Approve"
                          loading={isBusy && approveMutation.isPending}
                          disabled={isBusy}
                          onPress={() => void handleApprove(member)}
                          style={styles.actionButton}
                        />
                        <Button
                          title="Reject"
                          variant="secondary"
                          loading={isBusy && removeMutation.isPending}
                          disabled={isBusy}
                          onPress={() => handleReject(member)}
                          style={styles.actionButton}
                        />
                      </View>
                    </View>
                  );
                })
              )}
            </Card>

            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Members ({activeMembers.length})</Text>

              {activeMembers.length === 0 ? (
                <EmptyState
                  icon="people-outline"
                  title="No active members"
                  message="Share your invite code or QR to bring people into this community."
                />
              ) : (
                activeMembers.map((member) => {
                  const isBusy = busyUserId === member.user_id;
                  const isRowAdmin = member.role === 'admin';
                  return (
                    <View key={member.user_id} style={styles.memberRow}>
                      <View style={styles.memberRowTop}>
                        <View style={styles.memberInfo}>
                          <Text style={styles.memberName}>
                            {member.full_name?.trim() || 'Community Member'}
                          </Text>
                          <Text style={styles.memberEmail}>{member.email ?? 'No email'}</Text>
                        </View>
                        <View
                          style={[
                            styles.roleBadge,
                            isRowAdmin ? styles.adminRoleBadge : styles.memberRoleBadge,
                          ]}
                        >
                          <Text
                            style={[
                              styles.roleBadgeText,
                              isRowAdmin ? styles.adminRoleText : styles.memberRoleText,
                            ]}
                          >
                            {isRowAdmin ? 'Admin' : 'Member'}
                          </Text>
                        </View>
                      </View>
                      {!isRowAdmin ? (
                        <Button
                          title="Remove"
                          variant="secondary"
                          loading={isBusy && removeMutation.isPending}
                          disabled={isBusy}
                          onPress={() => handleConfirmRemove(member)}
                        />
                      ) : null}
                    </View>
                  );
                })
              )}
            </Card>
          </>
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
  sectionCard: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  countBadge: {
    backgroundColor: colors.status.pending.tint,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  countBadgeText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.status.pending.solid,
  },
  memberRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  memberRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  memberInfo: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  memberEmail: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  requestActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
  roleBadge: {
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  adminRoleBadge: {
    backgroundColor: colors.primaryTint,
  },
  memberRoleBadge: {
    backgroundColor: colors.surfaceMuted,
  },
  roleBadgeText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
  },
  adminRoleText: {
    color: colors.primary,
  },
  memberRoleText: {
    color: colors.textSecondary,
  },
  mutedText: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  skeletonCard: {
    gap: spacing.md,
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
