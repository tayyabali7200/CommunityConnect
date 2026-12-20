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

function getAvatarColors(name: string): { bg: string; fg: string } {
  const palette = colors.avatarPalette;
  const normalized = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % 2147483647;
  }
  return palette[hash % palette.length];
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

  const paletteColor = getAvatarColors(name);

  return (
    <View
      testID={testID}
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[
        styles.base,
        styles.fallback,
        {
          width: dimension,
          height: dimension,
          borderRadius: radii.full,
          backgroundColor: paletteColor.bg,
          borderColor: paletteColor.bg,
        },
        style,
      ]}
    >
      <Text style={[styles.initials, { fontSize, color: paletteColor.fg }]}>
        {getInitials(name)}
      </Text>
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
