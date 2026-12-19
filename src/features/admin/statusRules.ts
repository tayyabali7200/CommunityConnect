import { type UrgencyLevel } from '@/features/posts/schemas';
import { type PostStatus } from '@/theme';

export const FINAL_STATUSES: readonly PostStatus[] = ['resolved', 'rejected'] as const;

const TRANSITION_MAP: Record<PostStatus, readonly PostStatus[]> = {
  pending: ['under_review', 'in_progress', 'resolved', 'rejected'],
  under_review: ['in_progress', 'resolved', 'rejected'],
  in_progress: ['resolved', 'rejected'],
  resolved: [],
  rejected: [],
};

export const URGENCY_OPTIONS: readonly { value: UrgencyLevel; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
] as const;

export function isFinal(status: PostStatus): boolean {
  return status === 'resolved' || status === 'rejected';
}

export function allowedNextStatuses(current: PostStatus): readonly PostStatus[] {
  return TRANSITION_MAP[current];
}
