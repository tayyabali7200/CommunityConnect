import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { colors, elevation, spacing, typography } from '@/theme';

export interface AnimatedSplashProps {
  onFinish: () => void;
  onReady?: () => void;
  isExiting?: boolean;
  onExitComplete?: () => void;
}

const PROGRESS_WIDTH = 132;

export function AnimatedSplash({
  onFinish,
  onReady,
  isExiting = false,
  onExitComplete,
}: AnimatedSplashProps) {
  const [logoScale] = useState(() => new Animated.Value(0.68));
  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [logoY] = useState(() => new Animated.Value(14));
  const [titleOpacity] = useState(() => new Animated.Value(0));
  const [titleY] = useState(() => new Animated.Value(14));
  const [taglineOpacity] = useState(() => new Animated.Value(0));
  const [taglineY] = useState(() => new Animated.Value(10));
  const [ringOneScale] = useState(() => new Animated.Value(0.75));
  const [ringOneOpacity] = useState(() => new Animated.Value(0));
  const [ringTwoScale] = useState(() => new Animated.Value(0.75));
  const [ringTwoOpacity] = useState(() => new Animated.Value(0));
  const [progressScaleX] = useState(() => new Animated.Value(0));
  const [progressOpacity] = useState(() => new Animated.Value(0));
  const [exitOpacity] = useState(() => new Animated.Value(1));
  const [exitScale] = useState(() => new Animated.Value(1));

  const onFinishRef = useRef(onFinish);
  const onExitCompleteRef = useRef(onExitComplete);
  useEffect(() => {
    onFinishRef.current = onFinish;
    onExitCompleteRef.current = onExitComplete;
  }, [onExitComplete, onFinish]);

  const hasSignaledReady = useRef(false);
  const handleLayout = () => {
    if (!hasSignaledReady.current) {
      hasSignaledReady.current = true;
      onReady?.();
    }
  };

  useEffect(() => {
    // Ambient concentric pulse rings radiating gently behind the brand mark.
    const pulseOne = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(ringOneOpacity, {
            toValue: 1,
            duration: 450,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(ringOneScale, {
            toValue: 1.48,
            duration: 1650,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(ringOneOpacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.timing(ringOneScale, {
          toValue: 0.75,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    const pulseTwo = Animated.loop(
      Animated.sequence([
        Animated.delay(520),
        Animated.parallel([
          Animated.timing(ringTwoOpacity, {
            toValue: 1,
            duration: 450,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(ringTwoScale, {
            toValue: 1.9,
            duration: 1750,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(ringTwoOpacity, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.timing(ringTwoScale, {
          toValue: 0.75,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    // Core entrance sequence (~2.5s total, matching the 2.4s - 2.8s target).
    const sequence = Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          tension: 70,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoY, {
          toValue: 0,
          duration: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.stagger(130, [
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 420,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(titleY, {
            toValue: 0,
            duration: 420,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(taglineOpacity, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(taglineY, {
            toValue: 0,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(progressOpacity, {
            toValue: 1,
            duration: 240,
            useNativeDriver: true,
          }),
          Animated.timing(progressScaleX, {
            toValue: 1,
            duration: 1250,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.delay(320),
    ]);

    pulseOne.start();
    pulseTwo.start();
    sequence.start(({ finished }) => {
      if (finished) {
        onFinishRef.current();
      }
    });

    return () => {
      pulseOne.stop();
      pulseTwo.stop();
      sequence.stop();
    };
  }, [
    logoOpacity,
    logoScale,
    logoY,
    progressOpacity,
    progressScaleX,
    ringOneOpacity,
    ringOneScale,
    ringTwoOpacity,
    ringTwoScale,
    taglineOpacity,
    taglineY,
    titleOpacity,
    titleY,
  ]);

  useEffect(() => {
    if (!isExiting) {
      return;
    }

    const exitAnim = Animated.parallel([
      Animated.timing(exitOpacity, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(exitScale, {
        toValue: 1.045,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    exitAnim.start(({ finished }) => {
      if (finished) {
        onExitCompleteRef.current?.();
      }
    });

    return () => {
      exitAnim.stop();
    };
  }, [exitOpacity, exitScale, isExiting]);

  return (
    <Animated.View
      onLayout={handleLayout}
      pointerEvents={isExiting ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        {
          opacity: exitOpacity,
          transform: [{ scale: exitScale }],
        },
      ]}
      accessibilityLabel="CommunityConnect loading screen"
    >
      {/* Decorative soft corner glows for subtle depth */}
      <View style={styles.glowTopRight} accessibilityElementsHidden />
      <View style={styles.glowBottomLeft} accessibilityElementsHidden />

      <View style={styles.centerBlock}>
        <View style={styles.markStage}>
          <Animated.View
            accessibilityElementsHidden
            style={[
              styles.pulseRingOuter,
              {
                opacity: ringTwoOpacity,
                transform: [{ scale: ringTwoScale }],
              },
            ]}
          />
          <Animated.View
            accessibilityElementsHidden
            style={[
              styles.pulseRingInner,
              {
                opacity: ringOneOpacity,
                transform: [{ scale: ringOneScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.logoHalo,
              {
                opacity: logoOpacity,
                transform: [{ translateY: logoY }, { scale: logoScale }],
              },
            ]}
          >
            <View style={styles.logoMark}>
              <Ionicons
                name="people"
                size={46}
                color={colors.splashBackground}
                accessibilityElementsHidden
              />
            </View>
          </Animated.View>
        </View>

        <Animated.Text
          style={[
            styles.title,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleY }],
            },
          ]}
        >
          CommunityConnect
        </Animated.Text>

        <Animated.Text
          style={[
            styles.tagline,
            {
              opacity: taglineOpacity,
              transform: [{ translateY: taglineY }],
            },
          ]}
        >
          Stronger neighborhoods, together.
        </Animated.Text>
      </View>

      <Animated.View style={[styles.footer, { opacity: progressOpacity }]}>
        <View style={styles.progressTrack} accessibilityElementsHidden>
          <Animated.View
            style={[
              styles.progressFill,
              {
                transform: [
                  { translateX: -PROGRESS_WIDTH / 2 },
                  { scaleX: progressScaleX },
                  { translateX: PROGRESS_WIDTH / 2 },
                ],
              },
            ]}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 999,
    backgroundColor: colors.splashBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    overflow: 'hidden',
  },
  glowTopRight: {
    position: 'absolute',
    top: -110,
    right: -110,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: colors.splashRingOuter,
  },
  glowBottomLeft: {
    position: 'absolute',
    bottom: -140,
    left: -120,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: colors.splashRingOuter,
  },
  centerBlock: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  markStage: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  pulseRingInner: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: colors.splashRing,
  },
  pulseRingOuter: {
    position: 'absolute',
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: colors.splashRingOuter,
  },
  logoHalo: {
    width: 108,
    height: 108,
    borderRadius: 32,
    backgroundColor: colors.splashGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoMark: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: colors.splashForeground,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.floating,
  },
  title: {
    ...typography.variants.display,
    color: colors.splashForeground,
    textAlign: 'center',
  },
  tagline: {
    ...typography.variants.body,
    color: colors.splashSubtle,
    textAlign: 'center',
    marginTop: spacing.xs + 2,
  },
  footer: {
    position: 'absolute',
    bottom: 64,
    alignItems: 'center',
  },
  progressTrack: {
    width: PROGRESS_WIDTH,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.splashTrack,
    overflow: 'hidden',
  },
  progressFill: {
    width: PROGRESS_WIDTH,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.splashForeground,
  },
});
