import { z } from 'zod';

import { type UrgencyLevel } from '@/features/posts/schemas';
import { type CategoryKey, type PostStatus } from '@/theme';

export const ADMIN_NOTE_MAX = 500;

export const postStatusSchema = z.enum([
  'pending',
  'under_review',
  'in_progress',
  'resolved',
  'rejected',
]);

export const urgencyLevelSchema = z.enum(['low', 'medium', 'high']);

export const adminUpdateSchema = z
  .object({
    status: postStatusSchema,
    note: z
      .string()
      .trim()
      .max(ADMIN_NOTE_MAX, `Note must be ${ADMIN_NOTE_MAX} characters or fewer.`),
    urgency: urgencyLevelSchema.nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'rejected' && data.note.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['note'],
        message: 'A note is required when rejecting a report.',
      });
    }
  });

export type AdminUpdateFormInput = z.infer<typeof adminUpdateSchema>;

export type QueueFilter = 'open' | 'all' | 'resolved' | 'rejected';

export interface AdminQueueItem {
  id: string;
  body: string;
  category: CategoryKey;
  custom_category?: string | null;
  photo_path: string | null;
  is_anonymous: boolean;
  status: PostStatus;
  urgency: UrgencyLevel | null;
  score: number;
  created_at: string;
  author_id: string;
  author_name: string | null;
  author_email: string | null;
}

export interface PostUpdateItem {
  id: string;
  new_status: PostStatus;
  note: string | null;
  resolution_photo_path: string | null;
  admin_name: string | null;
  created_at: string;
}

export interface CommunityUpdateItem {
  update_id: string;
  post_id: string;
  new_status: PostStatus;
  note: string | null;
  resolution_photo_path: string | null;
  created_at: string;
  post_snippet: string;
  post_category: CategoryKey;
  post_custom_category?: string | null;
  post_photo_path: string | null;
}

export interface MemberItem {
  user_id: string;
  full_name: string | null;
  email: string | null;
  role: 'admin' | 'member';
  status: 'pending' | 'active';
  created_at: string;
}

export interface CommunityStats {
  total_issues: number;
  resolved_count: number;
  resolved_percent: number;
  avg_resolution_hours: number | null;
}

export interface DeletePostResult {
  storageWarning: boolean;
}
