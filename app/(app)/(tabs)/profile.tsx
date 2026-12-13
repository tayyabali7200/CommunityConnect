import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, EmptyState } from '@/components/ui';
import { colors, spacing } from '@/theme';

export default function ProfileScreen() {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <Card>
        <EmptyState
          icon="person-outline"
          title="Profile"
          message="Your account details, community memberships, and notification preferences will appear here."
        />
      </Card>

      {__DEV__ ? (
        <Button
          title="Open UI Style Guide (Dev)"
          variant="secondary"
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
    justifyContent: 'center',
    gap: spacing.base,
  },
});
