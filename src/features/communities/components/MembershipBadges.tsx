import { StyleSheet, Text, View } from 'react-native';

import { type MemberRole, type MemberStatus } from '@/features/communities/resolveActiveCommunity';
import { colors, radii, spacing, typography } from '@/theme';

export function MembershipBadges({ role, status }: { role: MemberRole; status: MemberStatus }) {
  const isAdmin = role === 'admin';
  const isPending = status === 'pending';

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.pill,
          { backgroundColor: isAdmin ? colors.primaryTint : colors.surfaceMuted },
        ]}
      >
        <Text style={[styles.label, { color: isAdmin ? colors.primary : colors.textSecondary }]}>
          {isAdmin ? 'Admin' : 'Member'}
        </Text>
      </View>

      {isPending ? (
        <View style={[styles.pill, { backgroundColor: colors.status.pending.tint }]}>
          <Text style={[styles.label, { color: colors.status.pending.solid }]}>Pending</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
  },
  label: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
  },
});
