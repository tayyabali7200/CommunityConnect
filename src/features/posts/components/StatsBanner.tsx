import { StyleSheet, Text, View } from 'react-native';

import { Card, Skeleton } from '@/components/ui';
import { useCommunityStats } from '@/features/admin/hooks';
import { type CommunityStats } from '@/features/admin/schemas';
import { colors, radii, spacing, typography } from '@/theme';
import { formatDuration } from '@/utils/formatDuration';

export interface StatsBannerViewProps {
  stats: CommunityStats;
}

export function StatsBannerView({ stats }: StatsBannerViewProps) {
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.tile}>
          <Text style={styles.value} accessibilityLabel={`Issues reported: ${stats.total_issues}`}>
            {stats.total_issues}
          </Text>
          <Text style={styles.label}>Issues reported</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.tile}>
          <Text
            style={[styles.value, styles.resolvedValue]}
            accessibilityLabel={`Resolved: ${stats.resolved_percent} percent`}
          >
            {stats.resolved_percent}%
          </Text>
          <Text style={styles.label}>Resolved</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.tile}>
          <Text
            style={styles.value}
            accessibilityLabel={`Average resolution time: ${formatDuration(stats.avg_resolution_hours)}`}
          >
            {formatDuration(stats.avg_resolution_hours)}
          </Text>
          <Text style={styles.label}>Avg. resolution time</Text>
        </View>
      </View>
    </Card>
  );
}

export interface StatsBannerProps {
  communityId: string;
}

export function StatsBanner({ communityId }: StatsBannerProps) {
  const statsQuery = useCommunityStats(communityId);

  if (statsQuery.isError) {
    return null;
  }

  if (statsQuery.isLoading || !statsQuery.data) {
    return (
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.tile}>
            <Skeleton width={40} height={22} />
            <Skeleton width={70} height={12} />
          </View>
          <View style={styles.divider} />
          <View style={styles.tile}>
            <Skeleton width={44} height={22} />
            <Skeleton width={56} height={12} />
          </View>
          <View style={styles.divider} />
          <View style={styles.tile}>
            <Skeleton width={40} height={22} />
            <Skeleton width={82} height={12} />
          </View>
        </View>
      </Card>
    );
  }

  return <StatsBannerView stats={statsQuery.data} />;
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs / 2,
    paddingHorizontal: spacing.xs,
  },
  divider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
  },
  value: {
    ...typography.variants.heading,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
  },
  resolvedValue: {
    color: colors.status.resolved.solid,
  },
  label: {
    ...typography.variants.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
