import {
  createPostSchema,
  CUSTOM_CATEGORY_MAX,
  CUSTOM_CATEGORY_MIN,
  customCategorySchema,
  getCategoryLabel,
  getDisplayAuthor,
  POST_BODY_MAX,
  POST_BODY_MIN,
  POST_CATEGORIES,
  postBodySchema,
  postCategorySchema,
} from '@/features/posts/schemas';
import { timeAgo } from '@/utils/timeAgo';

describe('post schemas', () => {
  it('accepts body text between 10 and 500 trimmed characters', () => {
    expect(postBodySchema.safeParse('a'.repeat(POST_BODY_MIN)).success).toBe(true);
    expect(postBodySchema.safeParse('b'.repeat(POST_BODY_MAX)).success).toBe(true);

    const padded = postBodySchema.safeParse('   Water leak near gate   ');
    expect(padded.success).toBe(true);
    if (padded.success) {
      expect(padded.data).toBe('Water leak near gate');
    }
  });

  it('rejects body text shorter than 10 or longer than 500 characters', () => {
    expect(postBodySchema.safeParse('123456789').success).toBe(false);
    expect(postBodySchema.safeParse('   12345   ').success).toBe(false);
    expect(postBodySchema.safeParse('x'.repeat(POST_BODY_MAX + 1)).success).toBe(false);
  });

  it('validates the category enum strictly', () => {
    for (const category of POST_CATEGORIES) {
      expect(postCategorySchema.safeParse(category).success).toBe(true);
    }
    expect(postCategorySchema.safeParse('noise').success).toBe(false);
    expect(postCategorySchema.safeParse('').success).toBe(false);
  });

  it('validates full createPostSchema payload', () => {
    const result = createPostSchema.safeParse({
      body: 'Streetlight near Block C is completely out.',
      category: 'security',
      isAnonymous: true,
    });
    expect(result.success).toBe(true);

    const withCustom = createPostSchema.safeParse({
      body: 'Elevator in Tower B has been stuck since morning.',
      category: 'general',
      customCategory: '  Elevator  ',
      isAnonymous: false,
    });
    expect(withCustom.success).toBe(true);
    if (withCustom.success) {
      expect(withCustom.data.customCategory).toBe('Elevator');
    }
  });

  it('validates customCategorySchema length and trimming', () => {
    expect(customCategorySchema.safeParse('a'.repeat(CUSTOM_CATEGORY_MIN)).success).toBe(true);
    expect(customCategorySchema.safeParse('b'.repeat(CUSTOM_CATEGORY_MAX)).success).toBe(true);
    expect(customCategorySchema.safeParse('  Wi-Fi  ').success).toBe(true);
    expect(customCategorySchema.safeParse('').success).toBe(false);
    expect(customCategorySchema.safeParse('   ').success).toBe(false);
    expect(customCategorySchema.safeParse('a').success).toBe(false);
    expect(customCategorySchema.safeParse('x'.repeat(CUSTOM_CATEGORY_MAX + 1)).success).toBe(false);
  });
});

describe('getCategoryLabel', () => {
  it('returns trimmed custom category when provided', () => {
    expect(getCategoryLabel('general', 'Parking')).toBe('Parking');
    expect(getCategoryLabel('general', '  Elevator  ')).toBe('Elevator');
  });

  it('falls back to built-in category label when custom category is absent or blank', () => {
    expect(getCategoryLabel('security', null)).toBe('Security');
    expect(getCategoryLabel('general', undefined)).toBe('General');
    expect(getCategoryLabel('cleanliness', '   ')).toBe('Cleanliness');
  });
});

describe('getDisplayAuthor', () => {
  it('returns Anonymous Member when is_anonymous is true even if author_name is set', () => {
    expect(getDisplayAuthor({ is_anonymous: true, author_name: 'Maya Lin' })).toBe(
      'Anonymous Member',
    );
    expect(getDisplayAuthor({ is_anonymous: true, author_name: null })).toBe('Anonymous Member');
  });

  it('returns trimmed author_name when is_anonymous is false', () => {
    expect(getDisplayAuthor({ is_anonymous: false, author_name: 'Maya Lin' })).toBe('Maya Lin');
    expect(getDisplayAuthor({ is_anonymous: false, author_name: '  Jordan Patel  ' })).toBe(
      'Jordan Patel',
    );
  });

  it('falls back to Community Member when non-anonymous author_name is missing or blank', () => {
    expect(getDisplayAuthor({ is_anonymous: false, author_name: null })).toBe('Community Member');
    expect(getDisplayAuthor({ is_anonymous: false, author_name: '   ' })).toBe('Community Member');
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-06-15T12:00:00.000Z');

  it('formats seconds and future timestamps as just now', () => {
    expect(timeAgo('2026-06-15T11:59:30.000Z', now)).toBe('just now');
    expect(timeAgo('2026-06-15T12:05:00.000Z', now)).toBe('just now');
  });

  it('formats minutes, hours, days, and weeks', () => {
    expect(timeAgo('2026-06-15T11:55:00.000Z', now)).toBe('5m ago');
    expect(timeAgo('2026-06-15T09:00:00.000Z', now)).toBe('3h ago');
    expect(timeAgo('2026-06-13T12:00:00.000Z', now)).toBe('2d ago');
    expect(timeAgo('2026-06-01T12:00:00.000Z', now)).toBe('2w ago');
  });

  it('formats older timestamps as a short month/day label', () => {
    expect(timeAgo('2026-04-01T12:00:00.000Z', now)).toBe('Apr 1');
  });

  it('returns empty string for invalid date input', () => {
    expect(timeAgo('not-a-date', now)).toBe('');
  });
});
