import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { Skeleton } from '@/components/ui';
import { usePhotoUrl } from '@/features/posts/hooks';
import { colors, radii, spacing, typography } from '@/theme';

export interface PostPhotoProps {
  path: string;
  aspectRatio?: number;
}

function SignedPhotoImage({ uri, aspectRatio }: { uri: string; aspectRatio: number }) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageOpacity] = useState(() => new Animated.Value(0));

  const handleLoad = () => {
    setImageLoaded(true);
    Animated.timing(imageOpacity, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  if (imageFailed) {
    return (
      <View style={[styles.frame, styles.fallback, { aspectRatio }]}>
        <Ionicons
          name="image-outline"
          size={20}
          color={colors.textTertiary}
          accessibilityElementsHidden
        />
        <Text style={styles.fallbackText}>Photo unavailable</Text>
      </View>
    );
  }

  return (
    <View style={[styles.frame, { aspectRatio }]}>
      {!imageLoaded ? (
        <Skeleton width="100%" height={220} borderRadius={radii.md} style={styles.placeholder} />
      ) : null}
      <Animated.Image
        source={{ uri }}
        resizeMode="cover"
        onLoad={handleLoad}
        onError={() => {
          setImageFailed(true);
          setImageLoaded(true);
        }}
        style={[styles.image, { opacity: imageOpacity }]}
        accessibilityLabel="Attached issue photo"
      />
    </View>
  );
}

export function PostPhoto({ path, aspectRatio = 16 / 10 }: PostPhotoProps) {
  const { data: signedUrl, isLoading, isError } = usePhotoUrl(path);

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
        <Ionicons
          name="image-outline"
          size={20}
          color={colors.textTertiary}
          accessibilityElementsHidden
        />
        <Text style={styles.fallbackText}>Photo unavailable</Text>
      </View>
    );
  }

  return <SignedPhotoImage key={signedUrl} uri={signedUrl} aspectRatio={aspectRatio} />;
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: radii.md + 2,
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
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fallbackText: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
});
