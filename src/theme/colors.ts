export interface ColorVariant {
  readonly solid: string;
  readonly tint: string;
}

export type PostStatus = 'pending' | 'under_review' | 'in_progress' | 'resolved' | 'rejected';

export type CategoryKey = 'water_power' | 'security' | 'cleanliness' | 'infrastructure' | 'general';

export const colors = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F3F4F6',
  border: '#E5E7EB',
  textPrimary: '#111827',
  textSecondary: '#6B7280',
  primary: '#4F46E5',
  primaryTint: '#EEF2FF',
  onPrimary: '#FFFFFF',
  danger: '#DC2626',
  dangerTint: '#FEE2E2',
  skeleton: '#E5E7EB',
  splashBackground: '#4F46E5',
  splashForeground: '#FFFFFF',
  splashSubtle: '#E0E7FF',
  status: {
    pending: { solid: '#D97706', tint: '#FEF3C7' },
    underReview: { solid: '#4F46E5', tint: '#EEF2FF' },
    inProgress: { solid: '#2563EB', tint: '#DBEAFE' },
    resolved: { solid: '#16A34A', tint: '#DCFCE7' },
    rejected: { solid: '#DC2626', tint: '#FEE2E2' },
  },
  category: {
    water_power: { solid: '#0284C7', tint: '#E0F2FE' },
    security: { solid: '#7C3AED', tint: '#EDE9FE' },
    cleanliness: { solid: '#0D9488', tint: '#CCFBF1' },
    infrastructure: { solid: '#EA580C', tint: '#FFEDD5' },
    general: { solid: '#4B5563', tint: '#F3F4F6' },
  },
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
