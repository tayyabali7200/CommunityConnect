import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, typography } from '@/theme';

export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  name: string;
  imageUrl?: string | null;
  size?: AvatarSize;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const SIZE_MAP: Record<AvatarSize, { dimension: number; fontSize: number }> = {
  sm: { dimension: 32, fontSize: 12 },
  md: { dimension: 40, fontSize: 15 },
  lg: { dimension: 56, fontSize: 20 },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({
  name,
  imageUrl,
  size = 'md',
  accessibilityLabel,
  style,
  testID,
}: AvatarProps) {
  const { dimension, fontSize } = SIZE_MAP[size];
  const label = accessibilityLabel ?? `${name.trim() || 'User'} avatar`;

  if (imageUrl) {
    return (
      <View
        testID={testID}
        accessibilityRole="image"
        accessibilityLabel={label}
        style={[
          styles.base,
          { width: dimension, height: dimension, borderRadius: radii.full },
          style,
        ]}
      >
        <Image source={{ uri: imageUrl }} contentFit="cover" style={styles.image} />
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[
        styles.base,
        styles.fallback,
        { width: dimension, height: dimension, borderRadius: radii.full },
        style,
      ]}
    >
      <Text style={[styles.initials, { fontSize }]}>{getInitials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },
});
