export interface ColorVariant {
  readonly solid: string;
  readonly tint: string;
}

export type PostStatus = 'pending' | 'under_review' | 'in_progress' | 'resolved' | 'rejected';

export type CategoryKey = 'water_power' | 'security' | 'cleanliness' | 'infrastructure' | 'general';

export const colors = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EFF2F7',
  border: '#E4E8F0',
  borderStrong: '#D2D8E3',
  divider: '#EEF1F6',
  shadow: '#0F172A',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#64748B',
  primary: '#4338CA',
  primaryPressed: '#3730A3',
  primaryTint: '#EEF2FF',
  primaryRing: '#C7D2FE',
  onPrimary: '#FFFFFF',
  danger: '#B91C1C',
  dangerTint: '#FEE2E2',
  skeleton: '#E6EAF2',
  skeletonHighlight: 'rgba(255, 255, 255, 0.72)',
  splashBackground: '#4338CA',
  splashRing: 'rgba(255, 255, 255, 0.14)',
  splashRingOuter: 'rgba(255, 255, 255, 0.08)',
  splashGlow: 'rgba(255, 255, 255, 0.18)',
  splashForeground: '#FFFFFF',
  splashSubtle: '#E0E7FF',
  splashTrack: 'rgba(255, 255, 255, 0.24)',
  status: {
    pending: { solid: '#92400E', tint: '#FEF3C7' },
    underReview: { solid: '#4338CA', tint: '#EEF2FF' },
    inProgress: { solid: '#1D4ED8', tint: '#DBEAFE' },
    resolved: { solid: '#166534', tint: '#DCFCE7' },
    rejected: { solid: '#B91C1C', tint: '#FEE2E2' },
  },
  category: {
    water_power: { solid: '#0369A1', tint: '#E0F2FE' },
    security: { solid: '#6D28D9', tint: '#EDE9FE' },
    cleanliness: { solid: '#115E59', tint: '#CCFBF1' },
    infrastructure: { solid: '#9A3412', tint: '#FFEDD5' },
    general: { solid: '#475569', tint: '#EFF2F7' },
  },
  avatarPalette: [
    { bg: '#EEF2FF', fg: '#3730A3' },
    { bg: '#E0F2FE', fg: '#0369A1' },
    { bg: '#CCFBF1', fg: '#115E59' },
    { bg: '#EDE9FE', fg: '#6D28D9' },
    { bg: '#FFEDD5', fg: '#9A3412' },
    { bg: '#FCE7F3', fg: '#9D174D' },
    { bg: '#DCFCE7', fg: '#166534' },
    { bg: '#FEF3C7', fg: '#92400E' },
  ],
} as const;

export const STATUS_META: Record<PostStatus, { label: string; color: ColorVariant }> = {
  pending: { label: 'Pending', color: colors.status.pending },
  under_review: { label: 'Under Review', color: colors.status.underReview },
  in_progress: { label: 'In Progress', color: colors.status.inProgress },
  resolved: { label: 'Resolved', color: colors.status.resolved },
  rejected: { label: 'Rejected', color: colors.status.rejected },
};

export const CATEGORY_META: Record<CategoryKey, { label: string; color: ColorVariant }> = {
  water_power: { label: 'Water & Power', color: colors.category.water_power },
  security: { label: 'Security', color: colors.category.security },
  cleanliness: { label: 'Cleanliness', color: colors.category.cleanliness },
  infrastructure: { label: 'Infrastructure', color: colors.category.infrastructure },
  general: { label: 'General', color: colors.category.general },
};
