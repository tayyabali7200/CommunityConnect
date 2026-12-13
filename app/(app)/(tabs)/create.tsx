import { StyleSheet, View } from 'react-native';

import { Card, EmptyState } from '@/components/ui';
import { colors, spacing } from '@/theme';

export default function CreatePostScreen() {
  return (
    <View style={styles.screen}>
      <Card>
        <EmptyState
          icon="create-outline"
          title="Create Post"
          message="Issue reporting with photo upload, category selection, and anonymous posting will live here."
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
});
