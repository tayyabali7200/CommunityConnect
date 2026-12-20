import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CommunitySwitcher } from '@/features/communities/components/CommunitySwitcher';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { colors, elevation, radii, typography } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

function TabIcon({
  focused,
  activeName,
  inactiveName,
  size,
}: {
  focused: boolean;
  activeName: IoniconName;
  inactiveName: IoniconName;
  size: number;
}) {
  return (
    <View style={[styles.iconPill, focused && styles.iconPillActive]}>
      <Ionicons
        name={focused ? activeName : inactiveName}
        size={size - 2}
        color={focused ? colors.primary : colors.textSecondary}
      />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 62 + bottomPadding,
          paddingTop: 6,
          paddingBottom: bottomPadding,
          ...elevation.header,
        },
        tabBarItemStyle: {
          gap: 2,
        },
        tabBarLabelStyle: {
          ...typography.variants.caption,
          fontSize: 11,
          fontWeight: typography.weights.semibold,
        },
        headerStyle: {
          backgroundColor: colors.surface,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
        headerShadowVisible: false,
        headerTitleStyle: {
          ...typography.variants.heading,
          color: colors.textPrimary,
        },
        headerRight: () => <NotificationBell />,
      }}
    >
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Feed',
          tabBarLabel: 'Feed',
          headerTitle: () => <CommunitySwitcher />,
          tabBarIcon: ({ size, focused }) => (
            <TabIcon
              focused={focused}
              activeName="newspaper"
              inactiveName="newspaper-outline"
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create Post',
          tabBarLabel: 'Report',
          headerTitle: () => <CommunitySwitcher />,
          tabBarIcon: ({ size, focused }) => (
            <TabIcon
              focused={focused}
              activeName="add-circle"
              inactiveName="add-circle-outline"
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="admin-actions"
        options={{
          title: 'Admin Actions',
          tabBarLabel: 'Actions',
          headerTitle: () => <CommunitySwitcher />,
          tabBarIcon: ({ size, focused }) => (
            <TabIcon
              focused={focused}
              activeName="shield-checkmark"
              inactiveName="shield-checkmark-outline"
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ size, focused }) => (
            <TabIcon
              focused={focused}
              activeName="person"
              inactiveName="person-outline"
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 52,
    height: 30,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: colors.primaryTint,
  },
});
