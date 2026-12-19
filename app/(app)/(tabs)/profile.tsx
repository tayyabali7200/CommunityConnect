import { useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, Card, Skeleton } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useProfile, useSignOut } from '@/features/auth/hooks';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { MembershipBadges } from '@/features/communities/components/MembershipBadges';
import { colors, spacing, typography } from '@/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useSession();
  const profileQuery = useProfile();
  const signOut = useSignOut();
  const { communities, activeCommunity, isLoading: communitiesLoading } = useActiveCommunity();

  const fullName = profileQuery.data?.full_name ?? '';
  const email = user?.email ?? '';
  const displayName = fullName || email || 'Member';

  const handleConfirmLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => {
          signOut.mutate();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Card style={styles.accountCard}>
        <View style={styles.accountRow}>
          <Avatar name={displayName} imageUrl={profileQuery.data?.avatar_url} size="lg" />
          <View style={styles.accountInfo}>
            {profileQuery.isLoading ? (
              <>
                <Skeleton width="65%" height={20} />
                <Skeleton width="85%" height={14} />
              </>
            ) : (
              <>
                <Text style={styles.name}>{fullName || 'Community Member'}</Text>
                <Text style={styles.email}>{email}</Text>
              </>
            )}
          </View>
        </View>

        {profileQuery.isError ? (
          <View style={styles.errorRow}>
            <Text style={styles.errorText}>{profileQuery.error.userMessage}</Text>
            <Button title="Retry" variant="ghost" onPress={() => void profileQuery.refetch()} />
          </View>
        ) : null}

        {signOut.isError ? <Text style={styles.errorText}>{signOut.error.userMessage}</Text> : null}

        <Button
          title="Log out"
          variant="secondary"
          onPress={handleConfirmLogout}
          loading={signOut.isPending}
          disabled={signOut.isPending}
        />
      </Card>

      <Card style={styles.communitiesCard}>
        <Text style={styles.sectionTitle}>My Communities</Text>

        {communitiesLoading ? (
          <View style={styles.loadingRows}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="45%" height={14} />
          </View>
        ) : communities.length === 0 ? (
          <Text style={styles.emptyText}>
            You have not joined any communities yet. Create one or join with an invite code.
          </Text>
        ) : (
          <View style={styles.communityList}>
            {communities.map((community) => {
              const isCurrent = activeCommunity?.id === community.id;
              return (
                <View key={community.id} style={styles.communityRow}>
                  <View style={styles.communityHeader}>
                    <Text style={styles.communityName}>
                      {community.name}
                      {isCurrent ? ' (Active)' : ''}
                    </Text>
                    <MembershipBadges role={community.role} status={community.status} />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.communityActions}>
          <Button
            title="Create a community"
            onPress={() => router.push('/(app)/communities/create')}
          />
          <Button
            title="Join a community"
            variant="secondary"
            onPress={() => router.push('/(app)/communities/join')}
          />
        </View>
      </Card>

      {__DEV__ ? (
        <Button
          title="Open UI Style Guide (Dev)"
          variant="ghost"
          onPress={() => router.push('/dev/styleguide')}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.base,
    gap: spacing.base,
  },
  accountCard: {
    gap: spacing.base,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  accountInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  email: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.variants.caption,
    color: colors.danger,
  },
  errorRow: {
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  communitiesCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  loadingRows: {
    gap: spacing.xs,
  },
  emptyText: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  communityList: {
    gap: spacing.sm,
  },
  communityRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  communityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  communityName: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  communityActions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
