import { z } from 'zod';

const FOUR_CHAR_CODE_REGEX = /^[A-HJ-NP-Z2-9]{4}$/;
export const INVITE_CODE_REGEX = /^COMM-[A-HJ-NP-Z2-9]{4}$/;

export const communityNameSchema = z
  .string()
  .trim()
  .min(3, 'Community name must be at least 3 characters.')
  .max(60, 'Community name must be 60 characters or fewer.');

export const communityDescriptionSchema = z
  .string()
  .trim()
  .max(280, 'Description must be 280 characters or fewer.')
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const createCommunitySchema = z.object({
  name: communityNameSchema,
  description: communityDescriptionSchema,
});

/**
 * Trims, uppercases, and strips spaces; prefixes "COMM-" only when the result
 * is 4 valid non-lookalike characters so partial/invalid inputs remain visibly invalid.
 */
export function normalizeInviteCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/\s+/g, '');
  if (FOUR_CHAR_CODE_REGEX.test(cleaned)) {
    return `COMM-${cleaned}`;
  }
  return cleaned;
}

export function isValidInviteCode(code: string): boolean {
  return INVITE_CODE_REGEX.test(code);
}

export const joinByCodeSchema = z.object({
  code: z.string().transform(normalizeInviteCode).refine(isValidInviteCode, {
    message: 'Enter a valid invite code (COMM-XXXX).',
  }),
});

export type CreateCommunityInput = z.infer<typeof createCommunitySchema>;
export type JoinByCodeInput = z.infer<typeof joinByCodeSchema>;
