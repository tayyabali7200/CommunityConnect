import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/SessionProvider';
import { colors } from '@/theme';

export default function IndexScreen() {
  const { session, isLoading } = useSession();

  if (isLoading) {
    return <View style={styles.container} />;
  }

  return <Redirect href={session ? '/(app)/(tabs)/feed' : '/(auth)/login'} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
