import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

export interface AnimatedSplashProps {
  onFinish: () => void;
  onReady?: () => void;
}

export function AnimatedSplash({ onFinish, onReady }: AnimatedSplashProps) {
  const [logoScale] = useState(() => new Animated.Value(0.8));
  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [titleOpacity] = useState(() => new Animated.Value(0));
  const [taglineOpacity] = useState(() => new Animated.Value(0));

  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  const hasSignaledReady = useRef(false);

  const handleLayout = () => {
    if (!hasSignaledReady.current) {
      hasSignaledReady.current = true;
      onReady?.();
    }
  };

  useEffect(() => {
    // Sequence total: 700ms + 400ms + 400ms + 1100ms = 2600ms (within 2.4s - 2.8s).
    const sequence = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(titleOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(taglineOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.delay(1100),
    ]);

    sequence.start(({ finished }) => {
      if (finished) {
        onFinishRef.current();
      }
    });

    return () => {
      sequence.stop();
    };
  }, [logoOpacity, logoScale, taglineOpacity, titleOpacity]);

  return (
    <View
      onLayout={handleLayout}
      style={[StyleSheet.absoluteFill, styles.container]}
      accessibilityLabel="CommunityConnect loading screen"
    >
      <Animated.View
        style={[
          styles.logoMark,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <Ionicons
          name="people"
          size={44}
          color={colors.splashBackground}
          accessibilityElementsHidden
        />
      </Animated.View>

      <Animated.Text style={[styles.title, { opacity: titleOpacity }]}>
        CommunityConnect
      </Animated.Text>

      <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
        Connect. Communicate. Create Change.
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 999,
    backgroundColor: colors.splashBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  logoMark: {
    width: 88,
    height: 88,
    borderRadius: radii.xl,
    backgroundColor: colors.splashForeground,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.variants.title,
    fontSize: 28,
    lineHeight: 34,
    color: colors.splashForeground,
    textAlign: 'center',
  },
  tagline: {
    ...typography.variants.body,
    color: colors.splashSubtle,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
