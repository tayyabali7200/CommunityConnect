import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { colors, elevation, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export type FeedSort = 'top' | 'new';

export interface SortToggleProps {
  value: FeedSort;
  onChange: (next: FeedSort) => void;
}

const SORT_OPTIONS: readonly {
  value: FeedSort;
  label: string;
  icon: 'flame-outline' | 'time-outline';
}[] = [
  { value: 'top', label: 'Top Voted', icon: 'flame-outline' },
  { value: 'new', label: 'Newest', icon: 'time-outline' },
];

const TRACK_PADDING = 3;

export function SortToggle({ value, onChange }: SortToggleProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const activeIndex = value === 'top' ? 0 : 1;
  const [thumbIndex] = useState(() => new Animated.Value(activeIndex));

  useEffect(() => {
    Animated.spring(thumbIndex, {
      toValue: activeIndex,
      tension: 170,
      friction: 18,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, thumbIndex]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0 && width !== trackWidth) {
      setTrackWidth(width);
    }
  };

  const segmentWidth = Math.max(0, (trackWidth - TRACK_PADDING * 2) / SORT_OPTIONS.length);
  const translateX = thumbIndex.interpolate({
    inputRange: [0, 1],
    outputRange: [0, segmentWidth],
  });

  return (
    <View style={styles.track} onLayout={handleLayout} accessibilityRole="tablist">
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              width: segmentWidth,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}

      {SORT_OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segment,
              segmentWidth === 0 && selected && styles.segmentFallbackSelected,
              pressed && !selected && styles.segmentPressed,
            ]}
          >
            <Ionicons
              name={option.icon}
              size={15}
              color={selected ? colors.primary : colors.textSecondary}
              accessibilityElementsHidden
            />
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    padding: TRACK_PADDING,
    marginHorizontal: spacing.base,
    position: 'relative',
  },
  thumb: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.pill,
  },
  segment: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    borderRadius: radii.md,
    zIndex: 1,
  },
  segmentFallbackSelected: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentPressed: {
    opacity: 0.72,
  },
  label: {
    ...typography.variants.caption,
    fontSize: 13,
    fontWeight: typography.weights.semibold,
    color: colors.textSecondary,
  },
  labelSelected: {
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },
});
