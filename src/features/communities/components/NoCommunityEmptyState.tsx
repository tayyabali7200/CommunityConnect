import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState } from '@/components/ui';
import { colors, spacing } from '@/theme';

export function NoCommunityEmptyState() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Card style={styles.card}>
        <EmptyState
          icon="people-outline"
          title="No active community"
          message="Create a community for your group or join an existing one with an invite code."
        />
        <View style={styles.actions}>
          <Button
            title="Create a community"
            onPress={() => router.push('/(app)/communities/create')}
          />
          <Button
            title="Join with a code"
            variant="secondary"
            onPress={() => router.push('/(app)/communities/join')}
          />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.base,
    justifyContent: 'center',
  },
  card: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
