import { StyleSheet, Text, View } from 'react-native';

import { PostPhoto } from '@/features/posts/components/PostPhoto';
import { colors, radii, spacing, typography } from '@/theme';

export interface BeforeAfterCardProps {
  beforePhotoPath: string | null;
  afterPhotoPath: string;
}

export function BeforeAfterCard({ beforePhotoPath, afterPhotoPath }: BeforeAfterCardProps) {
  if (!beforePhotoPath) {
    return (
      <View style={styles.container}>
        <View style={styles.singleColumn}>
          <View style={styles.labelBadgeAfter}>
            <Text style={styles.labelTextAfter}>After</Text>
          </View>
          <PostPhoto path={afterPhotoPath} aspectRatio={4 / 3} />
          <Text style={styles.caption}>Resolution photo (no Before photo was attached)</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.column}>
          <View style={styles.labelBadgeBefore}>
            <Text style={styles.labelTextBefore}>Before</Text>
          </View>
          <PostPhoto path={beforePhotoPath} aspectRatio={1} />
        </View>
        <View style={styles.column}>
          <View style={styles.labelBadgeAfter}>
            <Text style={styles.labelTextAfter}>After</Text>
          </View>
          <PostPhoto path={afterPhotoPath} aspectRatio={1} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  column: {
    flex: 1,
    gap: spacing.xs,
  },
  singleColumn: {
    gap: spacing.xs,
  },
  labelBadgeBefore: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  labelTextBefore: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.textSecondary,
  },
  labelBadgeAfter: {
    alignSelf: 'flex-start',
    backgroundColor: colors.status.resolved.tint,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  labelTextAfter: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.status.resolved.solid,
  },
  caption: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
});
