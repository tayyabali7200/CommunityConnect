import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, Skeleton } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { NoCommunityEmptyState } from '@/features/communities/components/NoCommunityEmptyState';
import { colors, spacing } from '@/theme';

export default function AdminActionsScreen() {
  const { activeCommunity, isLoading } = useActiveCommunity();

  if (isLoading) {
    return (
      <View style={styles.screen}>
        <Card style={styles.skeletonCard}>
          <Skeleton width="55%" height={20} />
          <Skeleton width="90%" height={14} />
        </Card>
      </View>
    );
  }

  if (!activeCommunity) {
    return <NoCommunityEmptyState />;
  }

  return (
    <View style={styles.screen}>
      <Card>
        <EmptyState
          icon="shield-checkmark-outline"
          title="Admin Actions"
          message={`Official updates and admin tools for ${activeCommunity.name} are coming in later phases.`}
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.base,
    justifyContent: 'center',
  },
  skeletonCard: {
    gap: spacing.sm,
  },
});
