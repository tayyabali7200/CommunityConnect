import { Platform } from 'react-native';

const fontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'System',
});

export const typography = {
  fontFamily,
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
  variants: {
    title: {
      fontFamily,
      fontSize: 24,
      lineHeight: 32,
      fontWeight: '700',
      letterSpacing: -0.3,
    },
    heading: {
      fontFamily,
      fontSize: 18,
      lineHeight: 24,
      fontWeight: '600',
      letterSpacing: -0.2,
    },
    body: {
      fontFamily,
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '400',
    },
    caption: {
      fontFamily,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '500',
    },
  },
} as const;
