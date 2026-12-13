import { StyleSheet, View } from 'react-native';

import { Card, EmptyState } from '@/components/ui';
import { colors, spacing } from '@/theme';

export default function AdminActionsScreen() {
  return (
    <View style={styles.screen}>
      <Card>
        <EmptyState
          icon="shield-checkmark-outline"
          title="Admin Actions"
          message="Official admin responses, status updates, and resolution proof cards will appear here."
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
