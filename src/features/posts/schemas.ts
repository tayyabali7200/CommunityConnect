import { z } from 'zod';

import { CATEGORY_META, type CategoryKey, type PostStatus } from '@/theme';

export const POST_BODY_MIN = 10;
export const POST_BODY_MAX = 500;
export const CUSTOM_CATEGORY_MIN = 2;
export const CUSTOM_CATEGORY_MAX = 30;

export const POST_CATEGORIES = [
  'water_power',
  'security',
  'cleanliness',
  'infrastructure',
  'general',
] as const;

export const postCategorySchema = z.enum(POST_CATEGORIES);

export const customCategorySchema = z
  .string()
  .trim()
  .min(CUSTOM_CATEGORY_MIN, `Custom category must be at least ${CUSTOM_CATEGORY_MIN} characters.`)
  .max(CUSTOM_CATEGORY_MAX, `Custom category must be ${CUSTOM_CATEGORY_MAX} characters or fewer.`);

export const postBodySchema = z
  .string()
  .trim()
  .min(POST_BODY_MIN, `Please write at least ${POST_BODY_MIN} characters.`)
  .max(POST_BODY_MAX, `Description must be ${POST_BODY_MAX} characters or fewer.`);

export const createPostSchema = z.object({
  body: postBodySchema,
  category: postCategorySchema,
  customCategory: customCategorySchema.optional(),
  isAnonymous: z.boolean(),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;

export type UrgencyLevel = 'low' | 'medium' | 'high';

export interface PostItem {
  id: string;
  community_id: string;
  body: string;
  category: CategoryKey;
  custom_category?: string | null;
  photo_path: string | null;
  is_anonymous: boolean;
  status: PostStatus;
  urgency: UrgencyLevel | null;
  score: number;
  my_vote: number | null;
  created_at: string;
  author_name: string | null;
  is_mine: boolean;
}

/**
 * Pure display helper returning the custom category text when provided,
 * otherwise falling back to the built-in category label.
 */
export function getCategoryLabel(category: CategoryKey, customCategory?: string | null): string {
  const trimmed = customCategory?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : CATEGORY_META[category].label;
}

/**
 * Pure display helper enforcing anonymity in the UI regardless of any author_name value.
 */
export function getDisplayAuthor(post: Pick<PostItem, 'is_anonymous' | 'author_name'>): string {
  if (post.is_anonymous) {
    return 'Anonymous Member';
  }
  const trimmed = post.author_name?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : 'Community Member';
}
