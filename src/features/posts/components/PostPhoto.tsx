import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Skeleton } from '@/components/ui';
import { usePhotoUrl } from '@/features/posts/hooks';
import { colors, radii, typography } from '@/theme';

export interface PostPhotoProps {
  path: string;
  aspectRatio?: number;
}

export function PostPhoto({ path, aspectRatio = 16 / 10 }: PostPhotoProps) {
  const { data: signedUrl, isLoading, isError } = usePhotoUrl(path);
  const [imageLoaded, setImageLoaded] = useState(false);

  if (isLoading) {
    return (
      <View style={[styles.frame, { aspectRatio }]}>
        <Skeleton width="100%" height={220} borderRadius={radii.md} style={styles.fill} />
      </View>
    );
  }

  if (isError || !signedUrl) {
    return (
      <View style={[styles.frame, styles.fallback, { aspectRatio }]}>
        <Text style={styles.fallbackText}>Photo unavailable</Text>
      </View>
    );
  }

  return (
    <View style={[styles.frame, { aspectRatio }]}>
      {!imageLoaded ? (
        <Skeleton width="100%" height={220} borderRadius={radii.md} style={styles.placeholder} />
      ) : null}
      <Image
        source={{ uri: signedUrl }}
        resizeMode="cover"
        onLoadEnd={() => setImageLoaded(true)}
        style={styles.image}
        accessibilityLabel="Attached issue photo"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  fill: {
    height: '100%',
  },
  placeholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    height: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  fallbackText: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
});
