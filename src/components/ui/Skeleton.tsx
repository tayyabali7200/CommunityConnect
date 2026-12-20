import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type DimensionValue,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, radii } from '@/theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const SHIMMER_BAND_WIDTH = 120;

export function Skeleton({
  width = '100%',
  height = 16,
  borderRadius = radii.sm,
  style,
  testID,
}: SkeletonProps) {
  const [measuredWidth, setMeasuredWidth] = useState(260);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1250,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [progress]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - measuredWidth) > 8) {
      setMeasuredWidth(nextWidth);
    }
  };

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-SHIMMER_BAND_WIDTH, measuredWidth + SHIMMER_BAND_WIDTH],
  });

  return (
    <View
      testID={testID}
      onLayout={handleLayout}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading placeholder"
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius,
        },
        style,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shimmerBand,
          {
            transform: [{ translateX }, { skewX: '-18deg' }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.skeleton,
    overflow: 'hidden',
  },
  shimmerBand: {
    position: 'absolute',
    top: -12,
    bottom: -12,
    left: 0,
    width: SHIMMER_BAND_WIDTH,
    backgroundColor: colors.skeletonHighlight,
  },
});
