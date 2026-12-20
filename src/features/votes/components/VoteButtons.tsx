import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { type MyVote, type VoteValue } from '@/features/votes/applyVote';
import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export interface VoteButtonsProps {
  score: number;
  myVote: MyVote;
  disabled?: boolean;
  onVote: (direction: VoteValue) => void;
}

function runArrowPop(scale: Animated.Value) {
  scale.setValue(1);
  Animated.sequence([
    Animated.spring(scale, {
      toValue: 1.25,
      speed: 40,
      bounciness: 10,
      useNativeDriver: true,
    }),
    Animated.spring(scale, {
      toValue: 1,
      speed: 28,
      bounciness: 8,
      useNativeDriver: true,
    }),
  ]).start();
}

export function VoteButtons({ score, myVote, disabled = false, onVote }: VoteButtonsProps) {
  const [upScale] = useState(() => new Animated.Value(1));
  const [downScale] = useState(() => new Animated.Value(1));
  const [scoreOpacity] = useState(() => new Animated.Value(1));
  const [scoreTranslateY] = useState(() => new Animated.Value(0));
  const prevScoreRef = useRef(score);

  useEffect(() => {
    const prevScore = prevScoreRef.current;
    prevScoreRef.current = score;
    if (prevScore === score) return;

    const startOffset = score > prevScore ? 6 : -6;
    scoreOpacity.setValue(0.35);
    scoreTranslateY.setValue(startOffset);

    Animated.parallel([
      Animated.timing(scoreOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(scoreTranslateY, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [score, scoreOpacity, scoreTranslateY]);

  const handlePress = (direction: VoteValue) => {
    if (disabled) return;
    runArrowPop(direction === 1 ? upScale : downScale);
    onVote(direction);
  };

  const isUp = myVote === 1;
  const isDown = myVote === -1;

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => handlePress(1)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="Upvote"
        accessibilityState={{ selected: isUp, disabled }}
        hitSlop={2}
        style={({ pressed }) => [
          styles.button,
          isUp && styles.upActive,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <Animated.View style={{ transform: [{ scale: upScale }] }}>
          <Ionicons
            name="arrow-up"
            size={18}
            color={isUp ? colors.primary : colors.textSecondary}
            accessibilityElementsHidden
          />
        </Animated.View>
      </Pressable>

      <Animated.View
        style={[
          styles.scoreWrap,
          { opacity: scoreOpacity, transform: [{ translateY: scoreTranslateY }] },
        ]}
        accessibilityRole="text"
        accessibilityLabel={`Score: ${score}`}
      >
        <Text style={[styles.scoreText, isUp && styles.scoreUp, isDown && styles.scoreDown]}>
          {score}
        </Text>
      </Animated.View>

      <Pressable
        onPress={() => handlePress(-1)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="Downvote"
        accessibilityState={{ selected: isDown, disabled }}
        hitSlop={2}
        style={({ pressed }) => [
          styles.button,
          isDown && styles.downActive,
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <Animated.View style={{ transform: [{ scale: downScale }] }}>
          <Ionicons
            name="arrow-down"
            size={18}
            color={isDown ? colors.danger : colors.textSecondary}
            accessibilityElementsHidden
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  button: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upActive: {
    backgroundColor: colors.primaryTint,
  },
  downActive: {
    backgroundColor: colors.dangerTint,
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.55,
  },
  scoreWrap: {
    minWidth: 30,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    ...typography.variants.caption,
    fontSize: 13,
    fontWeight: typography.weights.bold,
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
  },
  scoreUp: {
    color: colors.primary,
  },
  scoreDown: {
    color: colors.danger,
  },
});
