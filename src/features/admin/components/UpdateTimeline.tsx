import { StyleSheet, Text, View } from 'react-native';

import { StatusBadge } from '@/components/ui';
import { type PostUpdateItem } from '@/features/admin/schemas';
import { colors, radii, spacing, typography } from '@/theme';
import { timeAgo } from '@/utils/timeAgo';

export interface UpdateTimelineProps {
  updates: PostUpdateItem[];
}

export function UpdateTimeline({ updates }: UpdateTimelineProps) {
  if (updates.length === 0) {
    return (
      <Text style={styles.emptyText}>
        No official updates yet. Admin status changes and notes will appear here.
      </Text>
    );
  }

  return (
    <View style={styles.list}>
      {updates.map((update, index) => {
        const isLast = index === updates.length - 1;
        return (
          <View key={update.id} style={styles.row}>
            <View style={styles.rail}>
              <View style={styles.dot} />
              {!isLast ? <View style={styles.line} /> : null}
            </View>
            <View style={[styles.itemBody, !isLast && styles.itemBodySpaced]}>
              <View style={styles.itemHeader}>
                <StatusBadge status={update.new_status} />
                <Text style={styles.timestamp}>{timeAgo(update.created_at)}</Text>
              </View>
              {update.note ? <Text style={styles.note}>{update.note}</Text> : null}
              <Text style={styles.adminName}>
                By {update.admin_name?.trim() || 'Community Admin'}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rail: {
    width: 14,
    alignItems: 'center',
    paddingTop: spacing.xs + 2,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
  },
  line: {
    flex: 1,
    width: 2,
    marginTop: spacing.xs,
    backgroundColor: colors.border,
  },
  itemBody: {
    flex: 1,
    gap: spacing.xs,
  },
  itemBodySpaced: {
    paddingBottom: spacing.base,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  timestamp: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  note: {
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  adminName: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  emptyText: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
});
