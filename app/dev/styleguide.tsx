import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, Button, Card, Chip, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import {
  CATEGORY_META,
  colors,
  spacing,
  STATUS_META,
  typography,
  type CategoryKey,
  type PostStatus,
} from '@/theme';

const ALL_STATUSES: PostStatus[] = [
  'pending',
  'under_review',
  'in_progress',
  'resolved',
  'rejected',
];

const ALL_CATEGORIES: CategoryKey[] = [
  'water_power',
  'security',
  'cleanliness',
  'infrastructure',
  'general',
];

export default function StyleGuideScreen() {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('water_power');

  if (!__DEV__) {
    return <Redirect href="/(app)/(tabs)/feed" />;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Text style={styles.pageTitle}>UI Style Guide</Text>
          <Button title="Back" variant="ghost" onPress={() => router.back()} />
        </View>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Typography</Text>
          <Text style={styles.typeTitle}>Title — CommunityConnect</Text>
          <Text style={styles.typeHeading}>Heading — Section Header</Text>
          <Text style={styles.typeBody}>Body — Standard readable paragraph text.</Text>
          <Text style={styles.typeCaption}>Caption — Metadata and secondary labels</Text>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Buttons</Text>
          <Button title="Primary Button" variant="primary" onPress={() => {}} />
          <Button title="Secondary Button" variant="secondary" onPress={() => {}} />
          <Button title="Ghost Button" variant="ghost" onPress={() => {}} />
          <Button title="Disabled Button" variant="primary" disabled onPress={() => {}} />
          <Button title="Loading Button" variant="primary" loading onPress={() => {}} />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Status Badges</Text>
          <View style={styles.wrapRow}>
            {ALL_STATUSES.map((status) => (
              <StatusBadge key={status} status={status} />
            ))}
          </View>
          <Text style={styles.helperText}>
            States: {ALL_STATUSES.map((s) => STATUS_META[s].label).join(' • ')}
          </Text>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Chips & Categories</Text>
          <View style={styles.wrapRow}>
            <Chip label="Default" onPress={() => {}} />
            <Chip label="Selected" selected onPress={() => {}} />
          </View>
          <View style={styles.wrapRow}>
            {ALL_CATEGORIES.map((cat) => (
              <Chip
                key={cat}
                label={CATEGORY_META[cat].label}
                category={cat}
                selected={selectedCategory === cat}
                onPress={() => setSelectedCategory(cat)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Avatars</Text>
          <View style={styles.avatarRow}>
            <Avatar name="Maya Lin" size="sm" />
            <Avatar name="Jordan Patel" size="md" />
            <Avatar name="Community Admin" size="lg" />
            <Avatar name="?" size="md" />
          </View>
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Skeleton</Text>
          <Skeleton width="60%" height={20} />
          <Skeleton width="100%" height={14} />
          <Skeleton width="85%" height={14} />
        </Card>

        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Empty State</Text>
          <EmptyState
            icon="sparkles-outline"
            title="Nothing here yet"
            message="When issues are reported in your community, they will show up in this feed."
            actionLabel="Create Report"
            onAction={() => {}}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.base,
    gap: spacing.base,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTitle: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  sectionCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  typeTitle: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  typeHeading: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  typeBody: {
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  typeCaption: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  helperText: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
});
