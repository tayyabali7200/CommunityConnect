import { useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Avatar, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useProfile, useSignOut } from '@/features/auth/hooks';
import { colors, spacing, typography } from '@/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useSession();
  const profileQuery = useProfile();
  const signOut = useSignOut();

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
    <View style={styles.screen}>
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
          <Text style={styles.errorText}>{profileQuery.error.userMessage}</Text>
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

      <Card>
        <EmptyState
          icon="people-outline"
          title="Communities"
          message="Community switcher, memberships, and invite tools are coming in Phase 4."
        />
      </Card>

      {__DEV__ ? (
        <Button
          title="Open UI Style Guide (Dev)"
          variant="ghost"
          onPress={() => router.push('/dev/styleguide')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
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
});
