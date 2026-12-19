import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

export function OfflineHint() {
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Ionicons
        name="cloud-offline-outline"
        size={18}
        color={colors.status.pending.solid}
        accessibilityElementsHidden
      />
      <Text style={styles.text}>You appear to be offline. Pull down to retry.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.status.pending.tint,
    borderWidth: 1,
    borderColor: colors.status.pending.solid,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: {
    flex: 1,
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.status.pending.solid,
  },
});
