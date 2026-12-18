import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { MembershipBadges } from '@/features/communities/components/MembershipBadges';
import { colors, spacing, typography } from '@/theme';

export default function SwitchCommunityScreen() {
  const router = useRouter();
  const { communities, activeCommunity, setActiveCommunityId, isLoading } = useActiveCommunity();

  const handleSelect = (communityId: string) => {
    setActiveCommunityId(communityId);
    router.back();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Text style={styles.pageTitle}>Switch community</Text>
          <Button title="Close" variant="ghost" onPress={() => router.back()} />
        </View>

        {isLoading ? (
          <Card style={styles.skeletonCard}>
            <Skeleton width="60%" height={20} />
            <Skeleton width="85%" height={14} />
          </Card>
        ) : communities.length === 0 ? (
          <Card>
            <EmptyState
              icon="people-outline"
              title="No communities yet"
              message="Create a new community or join one with an invite code below."
            />
          </Card>
        ) : (
          <View style={styles.list}>
            {communities.map((community) => {
              const isActiveMembership = community.status === 'active';
              const isSelected = activeCommunity?.id === community.id;

              return (
                <Card
                  key={community.id}
                  onPress={isActiveMembership ? () => handleSelect(community.id) : undefined}
                  accessibilityLabel={
                    isActiveMembership
                      ? `Switch to ${community.name}`
                      : `${community.name} (pending approval)`
                  }
                  style={[
                    styles.itemCard,
                    isSelected && styles.itemSelected,
                    !isActiveMembership && styles.itemPending,
                  ]}
                >
                  <View style={styles.itemHeader}>
                    <Text style={styles.itemName}>{community.name}</Text>
                    {isSelected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={22}
                        color={colors.primary}
                        accessibilityLabel="Active community"
                      />
                    ) : null}
                  </View>

                  {community.description ? (
                    <Text style={styles.itemDescription} numberOfLines={2}>
                      {community.description}
                    </Text>
                  ) : null}

                  <MembershipBadges role={community.role} status={community.status} />

                  {!isActiveMembership ? (
                    <Text style={styles.pendingHint}>
                      Waiting for admin approval before you can view this community.
                    </Text>
                  ) : null}
                </Card>
              );
            })}
          </View>
        )}

        <View style={styles.actions}>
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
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
  pageTitle: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  skeletonCard: {
    gap: spacing.sm,
  },
  list: {
    gap: spacing.md,
  },
  itemCard: {
    gap: spacing.sm,
  },
  itemSelected: {
    borderColor: colors.primary,
  },
  itemPending: {
    opacity: 0.72,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemName: {
    ...typography.variants.heading,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  itemDescription: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  pendingHint: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
