import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

export interface RealAuthorBannerProps {
  authorName: string | null;
  authorEmail: string | null;
  isAnonymous: boolean;
}

export function RealAuthorBanner({ authorName, authorEmail, isAnonymous }: RealAuthorBannerProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons
          name="shield-checkmark-outline"
          size={18}
          color={colors.status.underReview.solid}
          accessibilityElementsHidden
        />
        <Text style={styles.title}>Real Author (Admin view)</Text>
      </View>
      <Text style={styles.name}>{authorName?.trim() || 'Community Member'}</Text>
      <Text style={styles.email}>{authorEmail ?? 'No email available'}</Text>
      {isAnonymous ? (
        <Text style={styles.privacyNote}>
          Only you can see this. Members see &apos;Anonymous Member&apos;.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.status.underReview.tint,
    borderWidth: 1,
    borderColor: colors.primaryTint,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    ...typography.variants.caption,
    fontWeight: typography.weights.bold,
    color: colors.status.underReview.solid,
  },
  name: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  email: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  privacyNote: {
    ...typography.variants.caption,
    color: colors.status.underReview.solid,
    marginTop: spacing.xs / 2,
  },
});
